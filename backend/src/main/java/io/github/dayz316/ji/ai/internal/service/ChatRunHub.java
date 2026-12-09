package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.entity.AiTaskEntry;
import io.github.dayz316.ji.ai.internal.mapper.AiTaskEntryMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;

/**
 * In-memory live execution hub per task. Pushes SSE events immediately to active subscribers and
 * checkpoints partial text to PostgreSQL without acquiring per-user transaction locks.
 */
@Service
public class ChatRunHub implements AutoCloseable {
    private static final Logger LOG = LoggerFactory.getLogger(ChatRunHub.class);
    private static final int MAX_TEXT_CHARS = 2_097_152;
    private static final long FINISHED_RETENTION_NANOS = 120_000_000_000L;
    private static final int SUBSCRIBER_QUEUE_CAPACITY = 8192;
    private static final HubEvent CLOSED = new HubEvent(-1L, "", Map.of());

    private final AiTaskEntryMapper entries;
    private final JsonMapper json;
    private final ConcurrentHashMap<UUID, ActiveRun> runs = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, Set<Subscription>> subscribers = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, AtomicLong> taskSequences = new ConcurrentHashMap<>();

    public ChatRunHub(AiTaskEntryMapper entries, JsonMapper json) {
        this.entries = entries;
        this.json = json;
    }

    public void startRun(UUID userId, UUID taskId, UUID operationId) {
        long baseSeq = currentSeq(taskId);
        runs.compute(taskId, (ignored, existing) -> {
            var run = new ActiveRun(userId, taskId, operationId);
            run.lastSeq = baseSeq;
            run.touchedNanos = System.nanoTime();
            return run;
        });
    }

    public void openEntry(UUID userId, UUID taskId, UUID operationId, UUID entryId, Instant createdAt) {
        var run = runs.computeIfAbsent(taskId, ignored -> new ActiveRun(userId, taskId, operationId));
        Instant effectiveCreated = createdAt == null ? Instant.now() : createdAt;
        long seq = -1;
        synchronized (run.lock) {
            if (!operationId.equals(run.operationId)) {
                return;
            }
            run.entryId = entryId;
            run.createdAt = effectiveCreated;
            run.text.setLength(0);
            run.reasoning.setLength(0);
            run.reasoningKind = "THINKING";
            run.reasoningState = "STREAMING";
            run.entryState = "STREAMING";
            run.revision = 0;
            run.lastPersistedRevision = 0;
            run.dirty = false;
            run.persisted = false;
            run.touchedNanos = System.nanoTime();
            seq = nextSeq(taskId);
            run.lastSeq = seq;
        }
        emitWithSeq(taskId, seq, "message_start", Map.of(
            "entryId", entryId.toString(),
            "operationId", operationId.toString(),
            "createdAt", effectiveCreated.toString()));
    }

    public void appendText(UUID taskId, UUID operationId, UUID entryId, String delta) {
        if (delta == null || delta.isEmpty()) {
            return;
        }
        var run = runs.get(taskId);
        if (run == null) {
            return;
        }
        long seq;
        synchronized (run.lock) {
            if (!operationId.equals(run.operationId) || !entryId.equals(run.entryId) || !"STREAMING".equals(run.entryState)) {
                return;
            }
            if (run.text.length() + delta.length() > MAX_TEXT_CHARS) {
                return;
            }
            run.text.append(delta);
            run.revision++;
            run.dirty = true;
            run.touchedNanos = System.nanoTime();
            seq = nextSeq(taskId);
            run.lastSeq = seq;
        }
        emitWithSeq(taskId, seq, "text_delta", Map.of("entryId", entryId.toString(), "delta", delta));
    }

    public void appendReasoning(UUID taskId, UUID operationId, UUID entryId, String delta, String kind) {
        if (delta == null || delta.isEmpty()) {
            return;
        }
        var run = runs.get(taskId);
        if (run == null) {
            return;
        }
        long seq;
        synchronized (run.lock) {
            if (!operationId.equals(run.operationId) || !entryId.equals(run.entryId) || !"STREAMING".equals(run.entryState)) {
                return;
            }
            if (run.reasoning.length() + delta.length() > MAX_TEXT_CHARS) {
                return;
            }
            run.reasoning.append(delta);
            if (kind != null && !kind.isBlank()) {
                run.reasoningKind = kind;
            }
            run.reasoningState = "STREAMING";
            run.revision++;
            run.dirty = true;
            run.touchedNanos = System.nanoTime();
            seq = nextSeq(taskId);
            run.lastSeq = seq;
        }
        var payload = new LinkedHashMap<String, Object>();
        payload.put("entryId", entryId.toString());
        payload.put("delta", delta);
        payload.put("kind", kind == null || kind.isBlank() ? "THINKING" : kind);
        emitWithSeq(taskId, seq, "reasoning_delta", payload);
    }

    public void finishReasoning(UUID taskId, UUID operationId, UUID entryId) {
        var run = runs.get(taskId);
        if (run == null) {
            return;
        }
        long seq = -1;
        synchronized (run.lock) {
            if (operationId.equals(run.operationId) && entryId.equals(run.entryId)
                && !run.reasoning.isEmpty() && "STREAMING".equals(run.reasoningState)) {
                run.reasoningState = "COMPLETE";
                run.revision++;
                run.dirty = true;
                run.touchedNanos = System.nanoTime();
                seq = nextSeq(taskId);
                run.lastSeq = seq;
            }
        }
        if (seq > 0) {
            emitWithSeq(taskId, seq, "reasoning_done", Map.of("entryId", entryId.toString()));
        }
    }

    public void completeEntry(UUID taskId, UUID operationId, UUID entryId, String finalText, AiUpstream.Reasoning finalReasoning) {
        var run = runs.get(taskId);
        String textValue = finalText == null ? "" : (finalText.length() > MAX_TEXT_CHARS ? finalText.substring(0, MAX_TEXT_CHARS) : finalText);
        AiUpstream.Reasoning reasoningValue = finalReasoning;
        UUID userId = null;
        Instant createdAt = Instant.now();
        long rev = 1;
        long seq;
        if (run != null) {
            synchronized (run.lock) {
                if (operationId.equals(run.operationId) && entryId.equals(run.entryId)) {
                    userId = run.userId;
                    createdAt = run.createdAt != null ? run.createdAt : createdAt;
                    run.text.setLength(0);
                    run.text.append(textValue);
                    if (finalReasoning != null) {
                        run.reasoning.setLength(0);
                        run.reasoning.append(finalReasoning.text());
                        run.reasoningKind = finalReasoning.kind();
                        run.reasoningState = "COMPLETE";
                    } else if (!run.reasoning.isEmpty()) {
                        run.reasoningState = "COMPLETE";
                        reasoningValue = new AiUpstream.Reasoning(run.reasoning.toString(), run.reasoningKind, "COMPLETE");
                    }
                    run.entryState = "COMPLETE";
                    run.revision++;
                    run.dirty = false;
                    run.persisted = true;
                    run.touchedNanos = System.nanoTime();
                    rev = run.revision;
                    seq = nextSeq(taskId);
                    run.lastSeq = seq;
                } else {
                    seq = nextSeq(taskId);
                }
            }
        } else {
            seq = nextSeq(taskId);
        }
        if (userId != null) {
            synchronized (run.persistLock) {
                upsertEntryAuthoritative(userId, taskId, operationId, entryId, createdAt, textValue, "COMPLETE", rev, reasoningValue);
                synchronized (run.lock) {
                    run.lastPersistedRevision = Math.max(run.lastPersistedRevision, rev);
                }
            }
        }
        var payload = new LinkedHashMap<String, Object>();
        payload.put("entryId", entryId.toString());
        payload.put("text", textValue);
        payload.put("state", "COMPLETE");
        if (reasoningValue != null) {
            payload.put("reasoning", reasoningValue);
        }
        emitWithSeq(taskId, seq, "message_done", payload);
    }

    public void interruptActiveEntry(UUID taskId, UUID operationId) {
        var run = runs.get(taskId);
        if (run == null) {
            return;
        }
        UUID userId;
        UUID entryId;
        Instant createdAt;
        String textValue;
        AiUpstream.Reasoning reasoningValue;
        long rev;
        boolean wasPersisted;
        long seq;
        synchronized (run.lock) {
            if (!operationId.equals(run.operationId) || run.entryId == null || !"STREAMING".equals(run.entryState)) {
                return;
            }
            userId = run.userId;
            entryId = run.entryId;
            createdAt = run.createdAt != null ? run.createdAt : Instant.now();
            textValue = run.text.toString();
            wasPersisted = run.persisted;
            if (!run.reasoning.isEmpty()) {
                run.reasoningState = "INTERRUPTED";
                reasoningValue = new AiUpstream.Reasoning(run.reasoning.toString(), run.reasoningKind, "INTERRUPTED");
            } else {
                reasoningValue = null;
            }
            boolean hasContent = !textValue.isEmpty() || reasoningValue != null;
            run.entryState = hasContent ? "INTERRUPTED" : "DISCARDED";
            run.revision++;
            run.dirty = false;
            run.touchedNanos = System.nanoTime();
            rev = run.revision;
            seq = nextSeq(taskId);
            run.lastSeq = seq;
        }
        if (!textValue.isEmpty() || reasoningValue != null) {
            synchronized (run.persistLock) {
                upsertEntryAuthoritative(userId, taskId, operationId, entryId, createdAt, textValue, "INTERRUPTED", rev, reasoningValue);
                synchronized (run.lock) {
                    run.lastPersistedRevision = Math.max(run.lastPersistedRevision, rev);
                }
            }
            var payload = new LinkedHashMap<String, Object>();
            payload.put("entryId", entryId.toString());
            payload.put("text", textValue);
            payload.put("state", "INTERRUPTED");
            if (reasoningValue != null) {
                payload.put("reasoning", reasoningValue);
            }
            emitWithSeq(taskId, seq, "message_done", payload);
            return;
        }
        if (wasPersisted) {
            synchronized (run.persistLock) {
                boolean interrupted = Thread.interrupted();
                try {
                    entries.deleteById(entryId);
                } catch (RuntimeException ex) {
                    LOG.warn("Failed to remove empty streaming entry {}: {}", entryId, ex.getClass().getSimpleName());
                } finally {
                    if (interrupted) {
                        Thread.currentThread().interrupt();
                    }
                }
            }
        }
        emitWithSeq(taskId, seq, "message_done", Map.of(
            "entryId", entryId.toString(),
            "text", "",
            "state", "DISCARDED"));
    }

    public void publishToolStart(UUID taskId, UUID operationId, AgentModels.ToolView tool) {
        publishToolStart(taskId, operationId, tool, null, null);
    }

    public void publishToolStart(UUID taskId, UUID operationId, AgentModels.ToolView tool, Long version, Instant updatedAt) {
        var run = runs.get(taskId);
        long seq;
        if (run != null) {
            synchronized (run.lock) {
                if (operationId.equals(run.operationId)) {
                    run.tools.put(tool.id(), tool);
                    run.touchedNanos = System.nanoTime();
                    seq = nextSeq(taskId);
                    run.lastSeq = seq;
                } else {
                    seq = nextSeq(taskId);
                }
            }
        } else {
            seq = nextSeq(taskId);
        }
        var payload = new LinkedHashMap<String, Object>();
        payload.put("tool", tool);
        if (version != null) {
            payload.put("version", version);
        }
        if (updatedAt != null) {
            payload.put("updatedAt", updatedAt.toString());
        }
        emitWithSeq(taskId, seq, "tool_start", payload);
    }

    public void publishToolDone(UUID taskId, UUID operationId, AgentModels.ToolView tool) {
        publishToolDone(taskId, operationId, tool, null, null);
    }

    public void publishToolDone(UUID taskId, UUID operationId, AgentModels.ToolView tool, Long version, Instant updatedAt) {
        var run = runs.get(taskId);
        long seq;
        if (run != null) {
            synchronized (run.lock) {
                if (operationId.equals(run.operationId)) {
                    run.tools.put(tool.id(), tool);
                    run.touchedNanos = System.nanoTime();
                    seq = nextSeq(taskId);
                    run.lastSeq = seq;
                } else {
                    seq = nextSeq(taskId);
                }
            }
        } else {
            seq = nextSeq(taskId);
        }
        var payload = new LinkedHashMap<String, Object>();
        payload.put("tool", tool);
        if (version != null) {
            payload.put("version", version);
        }
        if (updatedAt != null) {
            payload.put("updatedAt", updatedAt.toString());
        }
        emitWithSeq(taskId, seq, "tool_done", payload);
    }

    public void publishTitle(UUID taskId, String title, boolean titlePending) {
        publishTitle(taskId, title, titlePending, null);
    }

    public void publishTitle(UUID taskId, String title, boolean titlePending, Long version) {
        var payload = new LinkedHashMap<String, Object>();
        payload.put("taskId", taskId.toString());
        payload.put("title", title == null ? "" : title);
        payload.put("titlePending", titlePending);
        if (version != null) {
            payload.put("version", version);
        }
        emit(taskId, "title_updated", payload);
    }

    public void requestResync(UUID taskId) {
        emit(taskId, "resync", Map.of());
    }

    public void ensureFinished(UUID taskId, UUID operationId) {
        var run = runs.get(taskId);
        if (run == null) {
            return;
        }
        synchronized (run.lock) {
            if (operationId.equals(run.operationId) && !run.finished) {
                run.finished = true;
                run.touchedNanos = System.nanoTime();
            }
        }
    }

    public void finishRun(UUID taskId, UUID operationId, String terminalEvent, Map<String, Object> payload) {
        var run = runs.get(taskId);
        long seq;
        if (run != null) {
            synchronized (run.lock) {
                if (operationId.equals(run.operationId)) {
                    run.finished = true;
                    run.touchedNanos = System.nanoTime();
                    seq = nextSeq(taskId);
                    run.lastSeq = seq;
                } else {
                    seq = nextSeq(taskId);
                }
            }
        } else {
            seq = nextSeq(taskId);
        }
        emitWithSeq(taskId, seq, terminalEvent, payload);
    }

    public LiveSnapshot snapshot(UUID taskId) {
        var run = runs.get(taskId);
        if (run == null) {
            return new LiveSnapshot(null, null, null, "", null, "IDLE", false, List.of(), currentSeq(taskId));
        }
        synchronized (run.lock) {
            AiUpstream.Reasoning reasoningValue = run.reasoning.isEmpty()
                ? null
                : new AiUpstream.Reasoning(run.reasoning.toString(), run.reasoningKind, run.reasoningState);
            return new LiveSnapshot(
                run.operationId,
                run.entryId,
                run.createdAt,
                run.text.toString(),
                reasoningValue,
                run.entryState,
                !run.finished,
                List.copyOf(run.tools.values()),
                run.lastSeq);
        }
    }

    public long currentSeq(UUID taskId) {
        var counter = taskSequences.get(taskId);
        return counter == null ? 0L : counter.get();
    }

    public Subscription subscribe(UUID taskId) {
        var subscription = new Subscription(taskId);
        subscribers.computeIfAbsent(taskId, ignored -> ConcurrentHashMap.newKeySet()).add(subscription);
        return subscription;
    }

    @Scheduled(initialDelay = 1500, fixedDelay = 1500)
    public void checkpointAll() {
        for (var run : runs.values()) {
            UUID userId, taskId, operationId, entryId;
            Instant createdAt;
            String textValue, state;
            AiUpstream.Reasoning reasoningValue;
            long rev;
            synchronized (run.lock) {
                if (!run.dirty || run.entryId == null || !"STREAMING".equals(run.entryState)) {
                    continue;
                }
                userId = run.userId;
                taskId = run.taskId;
                operationId = run.operationId;
                entryId = run.entryId;
                createdAt = run.createdAt;
                textValue = run.text.toString();
                state = run.entryState;
                reasoningValue = run.reasoning.isEmpty() ? null : new AiUpstream.Reasoning(run.reasoning.toString(), run.reasoningKind, run.reasoningState);
                rev = run.revision;
                run.dirty = false;
                run.persisted = true;
            }
            synchronized (run.persistLock) {
                synchronized (run.lock) {
                    if (!operationId.equals(run.operationId) || !entryId.equals(run.entryId)
                        || !"STREAMING".equals(run.entryState) || rev < run.lastPersistedRevision) {
                        continue;
                    }
                }
                if (upsertEntrySafe(userId, taskId, operationId, entryId, createdAt, textValue, state, rev, reasoningValue)) {
                    synchronized (run.lock) {
                        run.lastPersistedRevision = Math.max(run.lastPersistedRevision, rev);
                    }
                }
            }
        }
    }

    @Scheduled(initialDelay = 60_000, fixedDelay = 60_000)
    public void cleanup() {
        long now = System.nanoTime();
        runs.forEach((taskId, run) -> {
            synchronized (run.lock) {
                if (run.finished && now - run.touchedNanos > FINISHED_RETENTION_NANOS) {
                    runs.remove(taskId, run);
                }
            }
        });
    }

    @Override
    public void close() {
        subscribers.values().forEach(set -> set.forEach(Subscription::close));
        subscribers.clear();
    }

    private long nextSeq(UUID taskId) {
        return taskSequences.computeIfAbsent(taskId, ignored -> new AtomicLong()).incrementAndGet();
    }

    private void emit(UUID taskId, String type, Object data) {
        emitWithSeq(taskId, nextSeq(taskId), type, data);
    }

    private void emitWithSeq(UUID taskId, long seq, String type, Object data) {
        var set = subscribers.get(taskId);
        if (set == null || set.isEmpty()) {
            return;
        }
        var event = new HubEvent(seq, type, data);
        for (var subscription : set) {
            subscription.offer(event);
        }
    }

    private void upsertEntryAuthoritative(UUID userId, UUID taskId, UUID operationId, UUID entryId, Instant createdAt,
                                          String text, String state, long revision, AiUpstream.Reasoning reasoning) {
        boolean interrupted = Thread.interrupted();
        try {
            try {
                upsertEntry(userId, taskId, operationId, entryId, createdAt, text, state, revision, reasoning);
            } catch (RuntimeException ex) {
                try {
                    Thread.sleep(50);
                } catch (InterruptedException sleepEx) {
                    interrupted = true;
                    return;
                }
                upsertEntrySafe(userId, taskId, operationId, entryId, createdAt, text, state, revision, reasoning);
            }
        } finally {
            if (interrupted) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private boolean upsertEntrySafe(UUID userId, UUID taskId, UUID operationId, UUID entryId, Instant createdAt,
                                    String text, String state, long revision, AiUpstream.Reasoning reasoning) {
        try {
            upsertEntry(userId, taskId, operationId, entryId, createdAt, text, state, revision, reasoning);
            return true;
        } catch (RuntimeException ex) {
            LOG.warn("Skipped transient assistant entry checkpoint for {}: {}", entryId, ex.getClass().getSimpleName());
            return false;
        }
    }

    private void upsertEntry(UUID userId, UUID taskId, UUID operationId, UUID entryId, Instant createdAt,
                             String text, String state, long revision, AiUpstream.Reasoning reasoning) {
        var content = new LinkedHashMap<String, Object>();
        content.put("rationale", text);
        content.put("questions", List.of());
        content.put("memories", List.of());
        content.put("streamState", state);
        content.put("revision", revision);
        if (reasoning != null) {
            content.put("reasoning", reasoning);
        }
        String encoded = json.writeValueAsString(content);
        var existing = entries.selectById(entryId);
        if (existing == null) {
            var row = new AiTaskEntry();
            row.id = entryId;
            row.userId = userId;
            row.taskId = taskId;
            row.operationId = operationId;
            row.kind = "ASSISTANT";
            row.createdAt = createdAt == null ? Instant.now() : createdAt;
            row.content = encoded;
            entries.insert(row);
        } else {
            existing.content = encoded;
            entries.updateById(existing);
        }
    }

    public record HubEvent(long seq, String type, Object data) {
    }

    public record LiveSnapshot(UUID operationId, UUID entryId, Instant createdAt, String text,
                               AiUpstream.Reasoning reasoning, String state, boolean active,
                               List<AgentModels.ToolView> tools, long seq) {
    }

    private static final class ActiveRun {
        private final UUID userId, taskId, operationId;
        private final Object lock = new Object();
        private final Object persistLock = new Object();
        private final StringBuilder text = new StringBuilder();
        private final StringBuilder reasoning = new StringBuilder();
        private final Map<UUID, AgentModels.ToolView> tools = new LinkedHashMap<>();
        private UUID entryId;
        private Instant createdAt;
        private String reasoningKind = "THINKING";
        private String reasoningState = "STREAMING";
        private String entryState = "IDLE";
        private long revision;
        private long lastPersistedRevision;
        private boolean dirty;
        private boolean persisted;
        private boolean finished;
        private long lastSeq;
        private long touchedNanos = System.nanoTime();

        private ActiveRun(UUID userId, UUID taskId, UUID operationId) {
            this.userId = userId;
            this.taskId = taskId;
            this.operationId = operationId;
        }
    }

    public final class Subscription implements AutoCloseable {
        private final UUID taskId;
        private final BlockingQueue<HubEvent> queue = new LinkedBlockingQueue<>(SUBSCRIBER_QUEUE_CAPACITY);
        private volatile boolean closed;

        private Subscription(UUID taskId) {
            this.taskId = taskId;
        }

        private void offer(HubEvent event) {
            if (closed) {
                return;
            }
            if (!queue.offer(event)) {
                // Slow consumer: drop connection so client reconnects cleanly with a fresh snapshot.
                close();
            }
        }

        public HubEvent poll(long timeoutMillis) throws InterruptedException {
            if (closed) {
                return null;
            }
            HubEvent event = queue.poll(timeoutMillis, TimeUnit.MILLISECONDS);
            return event == CLOSED || closed ? null : event;
        }

        public boolean closed() {
            return closed;
        }

        @Override
        public void close() {
            if (closed) {
                return;
            }
            closed = true;
            subscribers.computeIfPresent(taskId, (ignored, set) -> {
                set.remove(this);
                return set.isEmpty() ? null : set;
            });
            queue.clear();
            queue.offer(CLOSED);
        }
    }
}
