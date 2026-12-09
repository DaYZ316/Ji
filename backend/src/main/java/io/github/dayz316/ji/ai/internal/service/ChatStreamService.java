package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.config.AiSseLimits;
import io.github.dayz316.ji.shared.api.RequestIds;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.i18n.LocaleContext;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Single long-lived SSE stream per open conversation. Always sends an authoritative merged snapshot
 * upon connection (for instant refresh/reconnect recovery), then streams live ChatRunHub events and
 * periodic keepalive comments without a hard stream expiration timeout.
 */
@Service
public class ChatStreamService implements AutoCloseable {
    private static final Logger LOG = LoggerFactory.getLogger(ChatStreamService.class);
    private static final int MAX_STREAMS_PER_USER = 3;

    private final ChatRunHub hub;
    private final TaskService tasks;
    private final AgentRuntime agent;
    private final AiSseLimits limits;
    private final ExecutorService workers;
    private final long heartbeatMillis;
    private final Set<ActiveStream> active = ConcurrentHashMap.newKeySet();
    private final ConcurrentHashMap<UUID, ConcurrentLinkedDeque<ActiveStream>> userStreams = new ConcurrentHashMap<>();

    public ChatStreamService(ChatRunHub hub, TaskService tasks, AgentRuntime agent, AiSseLimits limits,
                             AiProperties properties, @Qualifier("aiSseExecutor") ExecutorService workers) {
        this.hub = hub;
        this.tasks = tasks;
        this.agent = agent;
        this.limits = limits;
        this.workers = workers;
        this.heartbeatMillis = properties.stream().heartbeatInterval().toMillis();
    }

    public Map<String, Object> snapshotPayload(UUID user, UUID taskId) {
        return buildSnapshot(user, taskId).payload();
    }

    public SseEmitter open(UUID user, UUID taskId) {
        tasks.get(user, taskId);
        var deque = userStreams.computeIfAbsent(user, ignored -> new ConcurrentLinkedDeque<>());
        List<ActiveStream> evicted = null;
        synchronized (deque) {
            while (deque.size() >= MAX_STREAMS_PER_USER) {
                var oldest = deque.pollFirst();
                if (oldest == null) {
                    break;
                }
                if (evicted == null) {
                    evicted = new ArrayList<>();
                }
                evicted.add(oldest);
            }
        }
        if (evicted != null) {
            for (var stale : evicted) {
                stale.evict();
            }
        }
        var lease = limits.acquire(user);
        var emitter = new SseEmitter(0L);
        var closed = new AtomicBoolean();
        var subscription = hub.subscribe(taskId);
        var streamRef = new ActiveStream[1];
        Runnable release = () -> {
            if (closed.compareAndSet(false, true)) {
                var stream = streamRef[0];
                if (stream != null) {
                    active.remove(stream);
                    synchronized (deque) {
                        deque.remove(stream);
                    }
                }
                subscription.close();
                lease.close();
            }
        };
        var stream = new ActiveStream(emitter, release);
        streamRef[0] = stream;
        active.add(stream);
        synchronized (deque) {
            deque.addLast(stream);
        }
        emitter.onCompletion(release);
        emitter.onTimeout(() -> {
            release.run();
            emitter.complete();
        });
        emitter.onError(failure -> release.run());
        LocaleContext requestLocale = LocaleContextHolder.getLocaleContext();
        try {
            workers.submit(RequestIds.wrap(() -> pump(user, taskId, emitter, subscription, closed, release, requestLocale)));
        } catch (RejectedExecutionException failure) {
            release.run();
            emitter.completeWithError(failure);
        }
        return emitter;
    }

    private void pump(UUID user, UUID taskId, SseEmitter emitter, ChatRunHub.Subscription subscription,
                      AtomicBoolean closed, Runnable release, LocaleContext requestLocale) {
        LocaleContext previousLocale = LocaleContextHolder.getLocaleContext();
        if (requestLocale == null) {
            LocaleContextHolder.resetLocaleContext();
        } else {
            LocaleContextHolder.setLocaleContext(requestLocale);
        }
        try {
            var initial = buildSnapshot(user, taskId);
            long snapshotSeq = initial.seq();
            boolean remoteProcessing = initial.task().processing() && !initial.liveActive();
            send(emitter, "snapshot", initial.payload());
            long lastActivity = System.nanoTime();
            long lastRemotePoll = System.nanoTime();
            while (!closed.get() && !subscription.closed()) {
                long waitMillis = remoteProcessing ? Math.min(1_000L, heartbeatMillis) : heartbeatMillis;
                var event = subscription.poll(waitMillis);
                if (event != null) {
                    if (event.seq() > snapshotSeq) {
                        if ("resync".equals(event.type())) {
                            var refreshed = buildSnapshot(user, taskId);
                            snapshotSeq = Math.max(Math.max(snapshotSeq, refreshed.seq()), event.seq());
                            remoteProcessing = refreshed.task().processing() && !refreshed.liveActive();
                            send(emitter, "snapshot", refreshed.payload());
                        } else {
                            send(emitter, event.type(), event.data());
                            if ("turn_done".equals(event.type()) || "turn_stopped".equals(event.type()) || "turn_error".equals(event.type())) {
                                remoteProcessing = false;
                            }
                        }
                        lastActivity = System.nanoTime();
                    }
                    continue;
                }
                if (remoteProcessing && System.nanoTime() - lastRemotePoll >= 1_000_000_000L) {
                    var polled = buildSnapshot(user, taskId);
                    snapshotSeq = Math.max(snapshotSeq, polled.seq());
                    remoteProcessing = polled.task().processing() && !polled.liveActive();
                    send(emitter, "snapshot", polled.payload());
                    lastActivity = System.nanoTime();
                    lastRemotePoll = System.nanoTime();
                } else if (System.nanoTime() - lastActivity >= heartbeatMillis * 1_000_000L) {
                    emitter.send(SseEmitter.event().comment("keepalive"));
                    lastActivity = System.nanoTime();
                }
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (IOException | IllegalStateException ex) {
            // Client disconnected or proxy closed the stream.
        } catch (RuntimeException ex) {
            LOG.warn("AI conversation stream stopped for {}: {}", taskId, ex.getClass().getSimpleName());
        } finally {
            if (previousLocale == null) {
                LocaleContextHolder.resetLocaleContext();
            } else {
                LocaleContextHolder.setLocaleContext(previousLocale);
            }
            release.run();
            try {
                emitter.complete();
            } catch (RuntimeException ignored) { /* already completed */ }
        }
    }

    SnapshotResult buildSnapshot(UUID user, UUID taskId) {
        var live = hub.snapshot(taskId);
        var task = tasks.get(user, taskId);
        var entrySlice = tasks.entries(user, taskId, 0);
        var tools = new ArrayList<>(agent.list(user, taskId));
        var entries = new ArrayList<>(entrySlice.items());

        if (live.active() && live.entryId() != null && Objects.equals(live.operationId(), task.operationId())) {
            var liveContent = new LinkedHashMap<String, Object>();
            liveContent.put("rationale", live.text());
            liveContent.put("questions", List.of());
            liveContent.put("memories", List.of());
            liveContent.put("streamState", live.state());
            if (live.reasoning() != null) {
                liveContent.put("reasoning", live.reasoning());
            }
            var liveEntry = new TaskModels.Entry(live.entryId(), "ASSISTANT", liveContent,
                live.createdAt() == null ? task.updatedAt() : live.createdAt(), live.operationId(), TaskModels.Feedback.NONE);
            int idx = -1;
            for (int i = 0; i < entries.size(); i++) {
                if (live.entryId().equals(entries.get(i).id())) {
                    idx = i;
                    break;
                }
            }
            if (idx >= 0) {
                entries.set(idx, new TaskModels.Entry(liveEntry.id(), liveEntry.kind(), liveEntry.content(),
                    entries.get(idx).createdAt(), liveEntry.operationId(), entries.get(idx).feedback()));
            } else {
                entries.addFirst(liveEntry);
            }
        }

        if (live.active() && !live.tools().isEmpty() && Objects.equals(live.operationId(), task.operationId())) {
            var byId = new LinkedHashMap<UUID, AgentModels.ToolView>();
            for (var existing : tools) {
                byId.put(existing.id(), existing);
            }
            for (var activeTool : live.tools()) {
                byId.put(activeTool.id(), activeTool);
            }
            tools = new ArrayList<>(byId.values());
            tools.sort(Comparator.comparing(AgentModels.ToolView::createdAt).reversed());
        }

        var payload = new LinkedHashMap<String, Object>();
        payload.put("task", task);
        payload.put("entries", entries);
        payload.put("totalPages", entrySlice.totalPages());
        payload.put("tools", tools);
        return new SnapshotResult(task, live.active(), live.seq(), payload);
    }

    private static void send(SseEmitter emitter, String name, Object data) throws IOException {
        emitter.send(SseEmitter.event().name(name).data(data));
    }

    @Override
    public void close() {
        for (var stream : List.copyOf(active)) {
            stream.evict();
        }
        active.clear();
        userStreams.clear();
    }

    private record ActiveStream(SseEmitter emitter, Runnable release) {
        void evict() {
            release.run();
            try {
                emitter.complete();
            } catch (RuntimeException ignored) { /* already completed */ }
        }
    }

    record SnapshotResult(TaskModels.Task task, boolean liveActive, long seq, Map<String, Object> payload) {
    }
}
