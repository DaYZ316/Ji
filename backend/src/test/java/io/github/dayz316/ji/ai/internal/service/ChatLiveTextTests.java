package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class ChatLiveTextTests {
    private static final Instant CREATED = Instant.parse("2026-11-12T00:00:00Z");

    @Test
    void appendsAreVisibleToSubscribersAndCompleteReplacesTheBody() {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        var entry = UUID.randomUUID();
        live.open(UUID.randomUUID(), UUID.randomUUID(), operation, entry, CREATED);
        live.append(operation, "逐");
        var first = live.current(operation);
        assertNotNull(first);
        assertEquals("逐", first.text());
        assertEquals("STREAMING", first.state());
        live.append(operation, "字");
        assertEquals("逐字", live.current(operation).text());
        live.complete(operation, "逐字抵达");
        var done = live.current(operation);
        assertEquals("逐字抵达", done.text());
        assertEquals("COMPLETE", done.state());
        assertEquals(entry, done.entry());
    }

    @Test
    void lateAndForeignAppendsDoNotChangeTheSlot() {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        live.open(UUID.randomUUID(), UUID.randomUUID(), operation, UUID.randomUUID(), CREATED);
        live.append(operation, "保留");
        live.complete(operation, "保留");
        live.append(operation, "迟到");
        assertEquals("保留", live.current(operation).text());
        live.append(UUID.randomUUID(), "别的轮次");
        assertEquals("保留", live.current(operation).text());
    }

    @Test
    void closeOnlyDowngradesStreamingAndIsIdempotent() {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        live.open(UUID.randomUUID(), UUID.randomUUID(), operation, UUID.randomUUID(), CREATED);
        live.close(operation);
        assertEquals("INTERRUPTED", live.current(operation).state());
        live.close(operation);
        live.complete(operation, "完整");
        live.close(operation);
        assertEquals("COMPLETE", live.current(operation).state());
    }

    @Test
    void awaitWakesOnAppendAndReturnsTheNewSnapshot() throws Exception {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        live.open(UUID.randomUUID(), UUID.randomUUID(), operation, UUID.randomUUID(), CREATED);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var pending = executor.submit(() -> live.await(operation, live.current(operation).revision(), 2_000));
            Thread.sleep(100);
            live.append(operation, "到达");
            var snapshot = pending.get(2, TimeUnit.SECONDS);
            assertNotNull(snapshot);
            assertEquals("到达", snapshot.text());
        }
    }

    @Test
    void cleanupRemovesSlotsThatNoSubscriberIsReading() {
        var live = new ChatLiveText();
        var operation = UUID.randomUUID();
        live.open(UUID.randomUUID(), UUID.randomUUID(), operation, UUID.randomUUID(), CREATED);
        live.cleanup(System.nanoTime() + ChatLiveText.IDLE_NANOS + 1_000_000_000L);
        assertEquals(0, live.size());
    }
}
