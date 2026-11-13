package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.config.AiSseLimits;
import io.github.dayz316.ji.ai.internal.entity.*;
import io.github.dayz316.ji.ai.internal.mapper.*;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.RequestIds;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Durable snapshots and a short event journal; subscriptions never own a model run or DB connection.
 */
@Service
public class ChatUpdates implements AutoCloseable {
    private final AiChatEventMapper events;
    private final AiNotificationMapper notifications;
    private final AiTaskEntryMapper entries;
    private final AiPlanSessionMapper tasks;
    private final AiToolCallMapper calls;
    private final AgentTools tools;
    private final UserDirectory users;
    private final JsonMapper json;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final ChatSignals signals;
    private final AiSseLimits limits;
    private final ExecutorService subscribers;
    private final long heartbeatMillis;
    private final Set<SseEmitter> active = ConcurrentHashMap.newKeySet();

    public ChatUpdates(AiChatEventMapper events, AiNotificationMapper notifications, AiTaskEntryMapper entries, AiPlanSessionMapper tasks,
                       AiToolCallMapper calls, AgentTools tools, UserDirectory users, JsonMapper json, Clock clock, PlatformTransactionManager manager,
                       ChatSignals signals, AiProperties properties, AiSseLimits limits,
                       @Qualifier("aiSseExecutor") ExecutorService subscribers) {
        this.events = events;
        this.notifications = notifications;
        this.entries = entries;
        this.tasks = tasks;
        this.calls = calls;
        this.tools = tools;
        this.users = users;
        this.json = json;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
        this.signals = signals;
        this.limits = limits;
        this.subscribers = subscribers;
        this.heartbeatMillis = properties.stream().heartbeatInterval().toMillis();
    }

    // Callers hold the per-user transaction lock, making cursor allocation follow commit order for that user.
    public void event(UUID user, UUID task, UUID operation, String kind, Object data) {
        var row = new AiChatEvent();
        row.userId = user;
        row.taskId = task;
        row.operationId = operation;
        row.kind = kind;
        row.payload = json.writeValueAsString(data);
        row.createdAt = clock.instant();
        events.insert(row);
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        signals.committed(user, row.id.toString());
                    }
                });
            }
        } else {
            signals.committed(user, row.id.toString());
        }
    }

    public void changed(AiPlanSession task, UUID operation) {
        event(task.userId, task.id, operation, "STATE", Map.of());
    }

    public void text(UUID user, UUID task, UUID operation, UUID entryId, Instant createdAt, String text, String state) {
        text(user, task, operation, entryId, createdAt, text, state, 0, null);
    }

    public void text(UUID user, UUID task, UUID operation, UUID entryId, Instant createdAt, String text, String state, long revision, AiUpstream.Reasoning reasoning) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            var current = tasks.selectById(task);
            if (current == null || !user.equals(current.userId) || !operation.equals(current.processingOperationId)
                || current.processingUntil == null || !clock.instant().isBefore(current.processingUntil)) {
                throw problem(409, "AI_PLANNING_CONFLICT");
            }
            var row = entries.selectById(entryId);
            var content = new LinkedHashMap<String, Object>();
            content.put("rationale", text);
            content.put("questions", List.of());
            content.put("memories", List.of());
            content.put("streamState", state);
            content.put("revision", revision);
            if (reasoning != null) {
                content.put("reasoning", reasoning);
            }
            if (row == null) {
                row = new AiTaskEntry();
                row.id = entryId;
                row.userId = user;
                row.taskId = task;
                row.operationId = operation;
                row.kind = "ASSISTANT";
                row.createdAt = createdAt == null ? clock.instant() : createdAt;
                row.content = json.writeValueAsString(content);
                entries.insert(row);
            } else {
                if (!user.equals(row.userId) || !task.equals(row.taskId) || !operation.equals(row.operationId)) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                row.content = json.writeValueAsString(content);
                entries.updateById(row);
            }
        });
    }

    public void interrupt(AiPlanSession task, UUID operation) {
        for (var row : entries.selectList(new QueryWrapper<AiTaskEntry>().eq("operation_id", operation).eq("kind", "ASSISTANT"))) {
            var content = json.readTree(row.content);
            if (!"STREAMING".equals(content.path("streamState").asString())) {
                continue;
            }
            var object = (tools.jackson.databind.node.ObjectNode) content;
            object.put("streamState", "INTERRUPTED");
            long revision = content.path("revision").asLong(0) + 1;
            object.put("revision", revision);
            if (content.path("reasoning") instanceof tools.jackson.databind.node.ObjectNode reasoning && "STREAMING".equals(reasoning.path("state").asString())) {
                reasoning.put("state", "INTERRUPTED");
            }
            row.content = json.writeValueAsString(object);
            entries.updateById(row);
        }
    }

    public void terminal(AiPlanSession task, UUID operation, boolean interrupted) {
        var writes = calls.selectList(new QueryWrapper<AiToolCall>().eq("operation_id", operation).orderByAsc("sequence"))
            .stream().filter(c -> tools.knownWrite(c.name)).toList();
        if (writes.isEmpty()) {
            return;
        }
        var completed = writes.stream().filter(c -> c.state == AgentModels.SUCCEEDED).map(c -> c.name).toList();
        var remaining = writes.stream().filter(c -> c.state != AgentModels.SUCCEEDED).map(c -> c.name).toList();
        if (completed.isEmpty() && writes.stream().allMatch(c -> Set.of(AgentModels.DENIED, AgentModels.SUGGESTED, AgentModels.INVALIDATED).contains(c.state))) {
            return;
        }
        int outcome = interrupted || !remaining.isEmpty() ? (completed.isEmpty() ? 1 : 2) : 0;
        var content = Map.of("title", outcome == 0 ? "小迹已完成操作" : outcome == 2 ? "小迹已完成部分操作" : "小迹的操作未完成",
            "completed", completed, "remaining", remaining, "summary", outcome == 0 ? "已保存，可查看执行结果" : completed.isEmpty() ? "尚未完成业务修改，请回到对话查看" : remaining.isEmpty() ? "业务修改已保存，本轮回复未完成" : "已完成的修改已保留，其余操作未完成");
        String encoded = json.writeValueAsString(content);
        var row = notifications.selectOne(new QueryWrapper<AiNotification>().eq("operation_id", operation).eq("user_id", task.userId));
        if (row != null && row.outcome == outcome && row.content.equals(encoded)) {
            return;
        }
        if (row == null) {
            row = new AiNotification();
            row.id = UUID.randomUUID();
            row.userId = task.userId;
            row.taskId = task.id;
            row.operationId = operation;
            row.outcome = outcome;
            row.content = encoded;
            row.createdAt = clock.instant();
            row.updatedAt = row.createdAt;
            notifications.insert(row);
        } else {
            notifications.update(null, new UpdateWrapper<AiNotification>().eq("id", row.id).eq("user_id", task.userId)
                .set("outcome", outcome).set("content", encoded).set("read_at", null).set("updated_at", clock.instant()));
        }
        event(task.userId, task.id, operation, "NOTIFICATION", Map.of("id", row.id, "unread", unread(task.userId)));
    }

    public Notices notices(UUID user, int page) {
        var found = notifications.selectPage(new Page<>(page + 1, 20), new QueryWrapper<AiNotification>().eq("user_id", user).orderByDesc("created_at", "id"));
        return new Notices(found.getRecords().stream().map(n -> new Notice(n.id, n.taskId, n.operationId, List.of("COMPLETED", "FAILED", "PARTIAL").get(n.outcome), json.readTree(n.content), n.readAt, n.createdAt, n.updatedAt)).toList(),
            page, (int) found.getPages(), found.getTotal(), unread(user));
    }

    public long unread(UUID user) {
        return notifications.selectCount(new QueryWrapper<AiNotification>().eq("user_id", user).isNull("read_at"));
    }

    public void read(UUID user, UUID id) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            var row = notifications.selectOne(new QueryWrapper<AiNotification>().eq("id", id).eq("user_id", user));
            if (row == null) {
                throw problem(404, "AI_PLANNING_NOT_FOUND");
            }
            if (row.readAt != null) {
                return;
            }
            notifications.update(null, new UpdateWrapper<AiNotification>().eq("id", id).eq("user_id", user).isNull("read_at").set("read_at", clock.instant()));
            event(user, row.taskId, row.operationId, "NOTIFICATION", Map.of("id", id, "read", true, "unread", unread(user)));
        });
    }

    public List<Event> after(UUID user, long cursor) {
        return events.selectList(new QueryWrapper<AiChatEvent>().eq("user_id", user).gt("id", cursor).ge("created_at", clock.instant().minus(Duration.ofDays(1))).orderByAsc("id").last("LIMIT 100"))
            .stream().map(e -> new Event(e.id.toString(), e.kind, e.taskId, e.operationId, json.readTree(e.payload))).toList();
    }

    public SseEmitter subscribe(UUID user, Long after) {
        var lease = limits.acquire(user);
        var emitter = new SseEmitter(30_000L);
        active.add(emitter);
        var closed = new java.util.concurrent.atomic.AtomicBoolean();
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
        emitter.onError(e -> release.run());
        var subscription = signals.subscribe(user);
        try {
            subscribers.submit(RequestIds.wrap(() -> {
                try {
                    var newest = events.selectOne(new QueryWrapper<AiChatEvent>().eq("user_id", user).ge("created_at", clock.instant().minus(Duration.ofDays(1))).orderByDesc("id").last("LIMIT 1"));
                    long latest = newest == null ? 0 : newest.id;
                    var oldest = events.selectOne(new QueryWrapper<AiChatEvent>().eq("user_id", user).ge("created_at", clock.instant().minus(Duration.ofDays(1))).orderByAsc("id").last("LIMIT 1"));
                    long cursor = after == null ? latest : after;
                    if (after == null || cursor > latest || (oldest != null && cursor < oldest.id - 1)) {
                        cursor = latest;
                        emitter.send(SseEmitter.event().id(Long.toString(cursor)).name("RESET").data(new Event(Long.toString(cursor), "RESET", null, null, Map.of("unread", unread(user)))));
                    }
                    long end = System.nanoTime() + 25_000_000_000L, heartbeat = System.nanoTime();
                    while (!subscription.closed() && System.nanoTime() < end) {
                        long queriedAt = System.nanoTime(), revision = subscription.revision();
                        List<Event> batch;
                        do {
                            batch = after(user, cursor);
                            for (var event : batch) {
                                emitter.send(SseEmitter.event().id(event.cursor()).name(event.kind()).data(event));
                                cursor = Long.parseLong(event.cursor());
                            }
                        } while (batch.size() == 100 && !subscription.closed());
                        if (System.nanoTime() - heartbeat > heartbeatMillis * 1_000_000L) {
                            emitter.send(SseEmitter.event().comment("keepalive"));
                            heartbeat = System.nanoTime();
                        }
                        long remaining = (end - System.nanoTime()) / 1_000_000;
                        if (remaining > 0) {
                            subscription.await(revision, Math.min(signals.pollMillis(), remaining), queriedAt);
                        }
                    }
                    emitter.complete();
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    emitter.complete();
                } catch (Exception ex) {
                    if (!subscription.closed()) {
                        emitter.completeWithError(ex);
                    }
                } finally {
                    subscription.close();
                    release.run();
                }
            }));
        } catch (RejectedExecutionException ex) {
            subscription.close();
            release.run();
            emitter.completeWithError(ex);
        }
        return emitter;
    }

    @Scheduled(initialDelay = 60000, fixedDelay = 3600000)
    public void cleanup() {
        for (int batch = 0; batch < 10; batch++) {
            var ids = events.selectList(new QueryWrapper<AiChatEvent>().select("id").lt("created_at", clock.instant().minus(Duration.ofDays(1))).orderByAsc("created_at", "id").last("LIMIT 500"));
            if (ids.isEmpty()) {
                return;
            }
            events.deleteByIds(ids.stream().map(e -> e.id).toList());
            if (ids.size() < 500) {
                return;
            }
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

    public record Notice(UUID id, UUID taskId, UUID operationId, String outcome, Object content, Instant readAt,
                         Instant createdAt, Instant updatedAt) {
    }

    public record Notices(List<Notice> items, int page, int totalPages, long totalElements, long unread) {
    }

    public record Event(String cursor, String kind, UUID taskId, UUID operationId, Object data) {
    }
}
