package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.entity.AiTaskEntry;
import io.github.dayz316.ji.ai.internal.mapper.AiTaskEntryMapper;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ChatRunHubTests {
    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void streamsOrderedDeltasMaintainsSnapshotSeqMonotonicityAndCheckpointsDirtyEntries() throws Exception {
        var mapper = mock(AiTaskEntryMapper.class);
        var stored = new HashMap<UUID, AiTaskEntry>();
        when(mapper.selectById(any(UUID.class))).thenAnswer(inv -> stored.get(inv.<UUID>getArgument(0)));
        when(mapper.insert(any(AiTaskEntry.class))).thenAnswer(inv -> {
            var row = inv.<AiTaskEntry>getArgument(0);
            stored.put(row.id, row);
            return 1;
        });
        when(mapper.updateById(any(AiTaskEntry.class))).thenAnswer(inv -> {
            var row = inv.<AiTaskEntry>getArgument(0);
            stored.put(row.id, row);
            return 1;
        });

        try (var hub = new ChatRunHub(mapper, json)) {
            UUID user = UUID.randomUUID();
            UUID task = UUID.randomUUID();
            UUID op = UUID.randomUUID();
            UUID entry = UUID.randomUUID();

            try (var sub = hub.subscribe(task)) {
                hub.startRun(user, task, op);
                hub.openEntry(user, task, op, entry, Instant.now());
                // Opening an entry must not insert an empty row before any content arrives.
                assertTrue(stored.isEmpty());

                hub.appendReasoning(task, op, entry, "先检查资料", "THINKING");
                hub.finishReasoning(task, op, entry);
                hub.appendText(task, op, entry, "你好");

                var snap = hub.snapshot(task);
                assertTrue(snap.active());
                assertEquals(entry, snap.entryId());
                assertEquals("你好", snap.text());
                assertEquals("先检查资料", snap.reasoning().text());
                assertEquals("COMPLETE", snap.reasoning().state());

                hub.appendText(task, op, entry, "，世界");

                // Drain queued events and verify strict seq boundary around snapshot.seq().
                var seenAfterSnapshot = new ArrayList<ChatRunHub.HubEvent>();
                ChatRunHub.HubEvent ev;
                while ((ev = sub.poll(10)) != null) {
                    if (ev.seq() > snap.seq()) {
                        seenAfterSnapshot.add(ev);
                    }
                }
                assertEquals(1, seenAfterSnapshot.size());
                assertEquals("text_delta", seenAfterSnapshot.getFirst().type());

                // Periodic checkpoint persists partial text + reasoning without waiting for turn end.
                hub.checkpointAll();
                assertNotNull(stored.get(entry));
                var checkpointed = json.readTree(stored.get(entry).content);
                assertEquals("你好，世界", checkpointed.path("rationale").asString());
                assertEquals("STREAMING", checkpointed.path("streamState").asString());

                hub.publishTitle(task, "深蹲规划", false);
                var titleEv = sub.poll(50);
                assertNotNull(titleEv);
                assertEquals("title_updated", titleEv.type());

                hub.completeEntry(task, op, entry, "你好，世界", null);
                hub.finishRun(task, op, "turn_done", Map.of("operationId", op.toString()));

                var afterDoneSnap = hub.snapshot(task);
                assertFalse(afterDoneSnap.active());
                assertEquals("COMPLETE", afterDoneSnap.state());
            }
        }
    }

    @Test
    void interruptActiveEntryDiscardsEmptyEntryAndPersistsPartialEntry() throws Exception {
        var mapper = mock(AiTaskEntryMapper.class);
        var stored = new HashMap<UUID, AiTaskEntry>();
        when(mapper.selectById(any(UUID.class))).thenAnswer(inv -> stored.get(inv.<UUID>getArgument(0)));
        when(mapper.insert(any(AiTaskEntry.class))).thenAnswer(inv -> {
            var row = inv.<AiTaskEntry>getArgument(0);
            stored.put(row.id, row);
            return 1;
        });

        try (var hub = new ChatRunHub(mapper, json)) {
            UUID user = UUID.randomUUID();
            UUID task = UUID.randomUUID();
            UUID op1 = UUID.randomUUID();
            UUID entry1 = UUID.randomUUID();

            try (var sub = hub.subscribe(task)) {
                hub.startRun(user, task, op1);
                hub.openEntry(user, task, op1, entry1, Instant.now());
                hub.interruptActiveEntry(task, op1);

                assertTrue(stored.isEmpty());
                var e1 = sub.poll(50);
                var e2 = sub.poll(50);
                assertEquals("message_start", e1.type());
                assertEquals("message_done", e2.type());
                assertEquals("DISCARDED", ((Map<?, ?>) e2.data()).get("state"));

                UUID op2 = UUID.randomUUID();
                UUID entry2 = UUID.randomUUID();
                hub.startRun(user, task, op2);
                hub.openEntry(user, task, op2, entry2, Instant.now());
                hub.appendText(task, op2, entry2, "部分内容");
                hub.interruptActiveEntry(task, op2);

                assertNotNull(stored.get(entry2));
                assertEquals("INTERRUPTED", json.readTree(stored.get(entry2).content).path("streamState").asString());
                assertEquals("部分内容", json.readTree(stored.get(entry2).content).path("rationale").asString());

                hub.requestResync(task);
                ChatRunHub.HubEvent last = null;
                ChatRunHub.HubEvent next;
                while ((next = sub.poll(10)) != null) {
                    last = next;
                }
                assertNotNull(last);
                assertEquals("resync", last.type());
            }
        }
    }

    @Test
    void publishesVersionedEventsPreservesFinalStatesFromStaleCheckpointsAndUnblocksPollOnClose() throws Exception {
        var mapper = mock(AiTaskEntryMapper.class);
        var stored = new HashMap<UUID, AiTaskEntry>();
        when(mapper.selectById(any(UUID.class))).thenAnswer(inv -> stored.get(inv.<UUID>getArgument(0)));
        when(mapper.insert(any(AiTaskEntry.class))).thenAnswer(inv -> {
            var row = inv.<AiTaskEntry>getArgument(0);
            stored.put(row.id, row);
            return 1;
        });
        when(mapper.updateById(any(AiTaskEntry.class))).thenAnswer(inv -> {
            var row = inv.<AiTaskEntry>getArgument(0);
            stored.put(row.id, row);
            return 1;
        });

        try (var hub = new ChatRunHub(mapper, json);
             var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            UUID user = UUID.randomUUID();
            UUID task = UUID.randomUUID();
            UUID op = UUID.randomUUID();
            UUID entry = UUID.randomUUID();
            UUID toolId = UUID.randomUUID();
            Instant now = Instant.now();

            var sub = hub.subscribe(task);
            hub.startRun(user, task, op);
            hub.openEntry(user, task, op, entry, now);
            hub.appendText(task, op, entry, "局部内容");
            hub.checkpointAll();
            hub.interruptActiveEntry(task, op);
            hub.checkpointAll();
            assertEquals("INTERRUPTED", json.readTree(stored.get(entry).content).path("streamState").asString());

            hub.publishTitle(task, "深蹲建议", false, 7L);
            hub.publishToolStart(task, op, new AgentModels.ToolView(
                toolId, op, "profile_get", Map.of(), Map.of(), Map.of(), "NEW", 0L, now, entry), 8L, now);
            hub.publishToolDone(task, op, new AgentModels.ToolView(
                toolId, op, "profile_get", Map.of(), Map.of(), Map.of(), "SUCCEEDED", 1L, now, entry), 9L, now);

            var events = new ArrayList<ChatRunHub.HubEvent>();
            ChatRunHub.HubEvent ev;
            while ((ev = sub.poll(10)) != null) {
                events.add(ev);
            }
            var titleEvent = events.stream().filter(e -> "title_updated".equals(e.type())).findFirst().orElseThrow();
            assertEquals(7L, ((Map<?, ?>) titleEvent.data()).get("version"));
            var toolStartEvent = events.stream().filter(e -> "tool_start".equals(e.type())).findFirst().orElseThrow();
            assertEquals(8L, ((Map<?, ?>) toolStartEvent.data()).get("version"));
            assertEquals(now.toString(), ((Map<?, ?>) toolStartEvent.data()).get("updatedAt"));
            var toolDoneEvent = events.stream().filter(e -> "tool_done".equals(e.type())).findFirst().orElseThrow();
            assertEquals(9L, ((Map<?, ?>) toolDoneEvent.data()).get("version"));

            var started = new java.util.concurrent.CountDownLatch(1);
            var unblocked = workers.submit(() -> {
                started.countDown();
                return sub.poll(10_000);
            });
            assertTrue(started.await(1, java.util.concurrent.TimeUnit.SECONDS));
            Thread.sleep(30);
            sub.close();
            assertNull(unblocked.get(1, java.util.concurrent.TimeUnit.SECONDS));
        }
    }
}
