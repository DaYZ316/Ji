package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;

import static org.junit.jupiter.api.Assertions.*;

class ChatLiveStreamTests {
    private static void await(BooleanSupplier condition) throws InterruptedException {
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(2);
        while (System.nanoTime() < end) {
            if (condition.getAsBoolean()) return;
            Thread.sleep(10);
        }
        fail("timed out waiting for live frames");
    }

    @Test
    void pumpReportsIdleThenAStartedEntrySnapshotAndAppend() throws Exception {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        var sink = new FakeSink();
        var running = new AtomicBoolean(true);
        var stream = new ChatLiveStream(live, Executors.newVirtualThreadPerTaskExecutor());
        try (var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var pending = workers.submit(() -> stream.pump(operation, sink, running::get, 20));
            try {
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("idle")));
                live.open(UUID.randomUUID(), UUID.randomUUID(), operation, UUID.randomUUID(), Instant.now());
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("entry")));
                live.reasoning(operation, new AiUpstream.Reasoning("先核对资料", "SUMMARY", "STREAMING"));
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("reasoning")
                    && ((Map<?, ?>) frame.data()).get("reasoning") instanceof AiUpstream.Reasoning value
                    && value.text().equals("先核对资料")));
                live.append(operation, "你");
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("append")
                    && "你".equals(((Map<?, ?>) frame.data()).get("text"))));
                live.append(operation, "好");
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("append")
                    && "好".equals(((Map<?, ?>) frame.data()).get("text"))));
            } finally {
                running.set(false);
                pending.get(2, TimeUnit.SECONDS);
            }
        }
        assertTrue(sink.completed);
    }

    @Test
    void pumpResetsWhenAToolRoundOpensAnotherEntryAndEndsWithDone() throws Exception {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        var sink = new FakeSink();
        var running = new AtomicBoolean(true);
        var stream = new ChatLiveStream(live, Executors.newVirtualThreadPerTaskExecutor());
        var first = UUID.randomUUID();
        var second = UUID.randomUUID();
        live.open(UUID.randomUUID(), UUID.randomUUID(), operation, first, Instant.now());
        live.append(operation, "第一轮");
        try (var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var pending = workers.submit(() -> stream.pump(operation, sink, running::get, 20));
            try {
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("snapshot")
                    && "第一轮".equals(((Map<?, ?>) frame.data()).get("text"))));
                live.open(UUID.randomUUID(), UUID.randomUUID(), operation, second, Instant.now());
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("entry")
                    && second.toString().equals(((Map<?, ?>) frame.data()).get("entryId"))));
                live.append(operation, "第二轮");
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("append")
                    && "第二轮".equals(((Map<?, ?>) frame.data()).get("text"))));
                live.complete(operation, "第二轮完成");
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("done")));
                var done = (Map<?, ?>) sink.frames.getLast().data();
                assertEquals("第二轮完成", done.get("text"));
                assertEquals("COMPLETE", done.get("state"));
            } finally {
                running.set(false);
                pending.get(2, TimeUnit.SECONDS);
            }
        }
    }

    @Test
    void pumpStaysOpenAcrossCompleteCallsClosesOnFinishAndResumesAfterReopen() throws Exception {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        var sink = new FakeSink();
        var running = new AtomicBoolean(true);
        var stream = new ChatLiveStream(live, Executors.newVirtualThreadPerTaskExecutor());
        var first = UUID.randomUUID();
        var second = UUID.randomUUID();
        try (var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var pending = workers.submit(() -> stream.pump(operation, sink, running::get, 20));
            try {
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("idle")));
                live.open(UUID.randomUUID(), UUID.randomUUID(), operation, first, Instant.now());
                live.complete(operation, "第一轮完成");
                await(() -> sink.frames.stream().anyMatch(frame -> frame.type().equals("done")
                    && "第一轮完成".equals(((Map<?, ?>) frame.data()).get("text"))));
                // Multi-round tool calls complete one reply without finishing the operation.
                assertFalse(sink.completed);
                live.finish(operation);
                pending.get(2, TimeUnit.SECONDS);
                assertTrue(sink.completed);
            } finally {
                running.set(false);
            }
        }

        // Resuming the same operation after WAITING/CLIENT reopens the slot for a new /live stream.
        live.reopen(operation);
        var resumedSink = new FakeSink();
        var resumedRunning = new AtomicBoolean(true);
        try (var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var pending = workers.submit(() -> stream.pump(operation, resumedSink, resumedRunning::get, 20));
            try {
                await(() -> resumedSink.frames.stream().anyMatch(frame -> frame.type().equals("snapshot")));
                assertFalse(resumedSink.completed);
                live.open(UUID.randomUUID(), UUID.randomUUID(), operation, second, Instant.now());
                await(() -> resumedSink.frames.stream().anyMatch(frame -> frame.type().equals("entry")
                    && second.toString().equals(((Map<?, ?>) frame.data()).get("entryId"))));
                live.append(operation, "恢复继续");
                await(() -> resumedSink.frames.stream().anyMatch(frame -> frame.type().equals("append")
                    && "恢复继续".equals(((Map<?, ?>) frame.data()).get("text"))));
                live.complete(operation, "恢复完成");
                live.finish(operation);
                pending.get(2, TimeUnit.SECONDS);
                assertTrue(resumedSink.completed);
            } finally {
                resumedRunning.set(false);
            }
        }
    }

    private record Frame(String type, Object data) {
    }

    private static final class FakeSink implements ChatLiveStream.Sink {
        private final List<Frame> frames = new CopyOnWriteArrayList<>();
        private volatile boolean completed;

        @Override
        public void send(String type, Object data) {
            frames.add(new Frame(type, data));
        }

        @Override
        public void comment(String text) {
        }

        @Override
        public void complete() {
            completed = true;
        }
    }
}
