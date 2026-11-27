package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.config.AiSseLimits;
import io.github.dayz316.ji.shared.api.RequestIds;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;

/**
 * One live connection per running operation; it never owns the model run or a database connection.
 */
@Service
public class ChatLiveStream implements AutoCloseable {
    static final long WAIT_MILLIS = 1_000, MAX_MILLIS = 600_000;
    private static final Logger LOG = LoggerFactory.getLogger(ChatLiveStream.class);
    private final ChatLiveText live;
    private final PlanningService planning;
    private final Clock clock;
    private final ExecutorService workers;
    private final AiSseLimits limits;
    private final long heartbeatMillis;
    private final Set<SseEmitter> active = ConcurrentHashMap.newKeySet();

    @org.springframework.beans.factory.annotation.Autowired
    public ChatLiveStream(ChatLiveText live, PlanningService planning, Clock clock, AiProperties properties,
                          @Qualifier("aiSseExecutor") ExecutorService workers, AiSseLimits limits) {
        this.live = live;
        this.planning = planning;
        this.clock = clock;
        this.workers = workers;
        this.limits = limits;
        this.heartbeatMillis = properties.stream().heartbeatInterval().toMillis();
    }

    ChatLiveStream(ChatLiveText live, ExecutorService workers) {
        this.live = live;
        this.planning = null;
        this.clock = Clock.systemUTC();
        this.workers = workers;
        this.limits = null;
        this.heartbeatMillis = Duration.ofSeconds(10).toMillis();
    }

    private static Map<String, Object> entry(ChatLiveText.Snapshot snapshot) {
        return Map.of("entryId", snapshot.entry().toString(), "operationId", snapshot.operation().toString(),
            "createdAt", snapshot.createdAt() == null ? "" : snapshot.createdAt().toString());
    }

    private static Map<String, Object> snapshot(ChatLiveText.Snapshot snapshot) {
        var value = reasoning(snapshot);
        value.put("text", snapshot.text());
        value.put("state", snapshot.state());
        return value;
    }

    private static Map<String, Object> reasoning(ChatLiveText.Snapshot snapshot) {
        var value = new LinkedHashMap<String, Object>();
        value.put("entryId", snapshot.entry().toString());
        value.put("revision", snapshot.revision());
        if (snapshot.reasoning() != null) {
            value.put("reasoning", snapshot.reasoning());
        }
        return value;
    }

    public SseEmitter open(UUID user, UUID task) {
        var row = planning.owned(user, task);
        var lease = limits.acquire(user);
        var emitter = new SseEmitter(0L);
        active.add(emitter);
        var closed = new AtomicBoolean();
        Runnable release = () -> {
            if (closed.compareAndSet(false, true)) {
                active.remove(emitter);
                lease.close();
            }
        };
        emitter.onCompletion(release);
        emitter.onTimeout(() -> {
            release.run();
            emitter.complete();
        });
        emitter.onError(failure -> release.run());
        UUID operation = row.processingOperationId;
        if (operation == null || row.processingUntil == null || !clock.instant().isBefore(row.processingUntil)) {
            try {
                emitter.send(SseEmitter.event().data(Map.of("type", "idle", "data", Map.of())));
            } catch (IOException | IllegalStateException ignored) { /* The client already disconnected. */ }
            emitter.complete();
            release.run();
            return emitter;
        }
        try {
            workers.submit(RequestIds.wrap(() -> pump(operation, new EmitterSink(emitter, closed), () -> !closed.get(), WAIT_MILLIS)));
        } catch (RejectedExecutionException failure) {
            release.run();
            emitter.completeWithError(failure);
        }
        return emitter;
    }

    // Package-private so the event sequence can be exercised without a servlet container.
    void pump(UUID operation, Sink sink, BooleanSupplier running, long waitMillis) {
        UUID entry = null;
        int offset = 0;
        long revision = 0, started = System.nanoTime(), heartbeat = started;
        try {
            var initial = live.current(operation);
            if (initial == null || initial.entry() == null) {
                sink.send("idle", Map.of());
                if (initial != null) {
                    revision = initial.revision();
                    if (initial.finished()) {
                        sink.complete();
                        return;
                    }
                }
            } else {
                sink.send("entry", entry(initial));
                sink.send("snapshot", snapshot(initial));
                entry = initial.entry();
                offset = initial.text().length();
                revision = initial.revision();
                if (!"STREAMING".equals(initial.state())) {
                    sink.send("done", snapshot(initial));
                }
                if (initial.finished()) {
                    sink.complete();
                    return;
                }
            }
            while (running.getAsBoolean() && System.nanoTime() - started < MAX_MILLIS * 1_000_000L) {
                var next = live.await(operation, revision, waitMillis);
                if (next != null && next.revision() != revision) {
                    if (next.entry() != null) {
                        if (!Objects.equals(next.entry(), entry)) {
                            sink.send("entry", entry(next));
                            sink.send("snapshot", snapshot(next));
                            entry = next.entry();
                            offset = next.text().length();
                        } else if (next.text().length() < offset) {
                            sink.send("snapshot", snapshot(next));
                            offset = next.text().length();
                        } else if (next.text().length() > offset) {
                            sink.send("append", Map.of("entryId", next.entry().toString(), "text", next.text().substring(offset)));
                            offset = next.text().length();
                        }
                        sink.send("reasoning", reasoning(next));
                        if (!"STREAMING".equals(next.state())) {
                            sink.send("done", snapshot(next));
                        }
                    }
                    revision = next.revision();
                    if (next.finished()) {
                        break;
                    }
                } else if (next != null && next.finished()) {
                    break;
                }
                if (System.nanoTime() - heartbeat > heartbeatMillis * 1_000_000L) {
                    sink.comment("keepalive");
                    heartbeat = System.nanoTime();
                }
            }
            sink.complete();
        } catch (InterruptedException failure) {
            Thread.currentThread().interrupt();
            sink.complete();
        } catch (IOException failure) {
            // The browser closed the tab or the proxy dropped the connection.
            sink.complete();
        } catch (RuntimeException failure) {
            LOG.warn("AI live stream stopped: {}", failure.getClass().getSimpleName());
            sink.complete();
        }
    }

    @Override
    public void close() {
        for (var emitter : active) {
            try {
                emitter.complete();
            } catch (RuntimeException ignored) { /* already disconnected */ }
        }
        active.clear();
    }

    interface Sink {
        void send(String type, Object data) throws IOException;

        void comment(String text) throws IOException;

        void complete();
    }

    private record EmitterSink(SseEmitter emitter, AtomicBoolean closed) implements Sink {
        @Override
        public void send(String type, Object data) throws IOException {
            try {
                emitter.send(SseEmitter.event().data(Map.of("type", type, "data", data)));
            } catch (IOException failure) {
                closed.set(true);
                throw failure;
            } catch (IllegalStateException failure) {
                closed.set(true);
                throw new IOException(failure);
            }
        }

        @Override
        public void comment(String text) throws IOException {
            try {
                emitter.send(SseEmitter.event().comment(text));
            } catch (IOException failure) {
                closed.set(true);
                throw failure;
            } catch (IllegalStateException failure) {
                closed.set(true);
                throw new IOException(failure);
            }
        }

        @Override
        public void complete() {
            emitter.complete();
        }
    }
}
