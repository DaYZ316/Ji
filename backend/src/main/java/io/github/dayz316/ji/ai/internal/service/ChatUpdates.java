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
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Durable snapshots and a short event journal; subscriptions never own a model run or DB connection.
 */
@Service
public class ChatUpdates implements AutoCloseable {
    private static final int MAX_STREAMS_PER_USER = 3;

    private final AiChatEventMapper events;
    private final AiNotificationMapper notifications;
    private final AiEditProposalMapper editProposals;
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
    private final Set<ActiveStream> active = ConcurrentHashMap.newKeySet();
    private final ConcurrentHashMap<UUID, ConcurrentLinkedDeque<ActiveStream>> userStreams = new ConcurrentHashMap<>();

    public ChatUpdates(AiChatEventMapper events, AiNotificationMapper notifications, AiEditProposalMapper editProposals,
                       AiTaskEntryMapper entries, AiPlanSessionMapper tasks,
                       AiToolCallMapper calls, AgentTools tools, UserDirectory users, JsonMapper json, Clock clock, PlatformTransactionManager manager,
                       ChatSignals signals, AiProperties properties, AiSseLimits limits,
                       @Qualifier("aiSseExecutor") ExecutorService subscribers) {
        this.events = events;
        this.notifications = notifications;
        this.editProposals = editProposals;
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
        if (interrupted || Integer.valueOf(2).equals(task.taskType)) {
            return;
        }
        var writes = calls.selectList(new QueryWrapper<AiToolCall>().eq("operation_id", operation).orderByAsc("sequence"))
            .stream().filter(c -> tools.knownWrite(c.name)).toList();
        if (writes.isEmpty()) {
            return;
        }
        var completed = writes.stream().filter(c -> c.state == AgentModels.SUCCEEDED).map(c -> c.name).toList();
        if (completed.isEmpty()) {
            return;
        }
        var content = Map.of("title", "小迹已完成操作", "completed", completed, "remaining", List.of(), "summary", "已保存，可查看执行结果");
        String encoded = json.writeValueAsString(content);
        var row = notifications.selectOne(new QueryWrapper<AiNotification>().eq("operation_id", operation).eq("user_id", task.userId));
        if (row != null && row.outcome == 0 && row.content.equals(encoded)) {
            return;
        }
        if (row == null) {
            row = new AiNotification();
            row.id = UUID.randomUUID();
            row.userId = task.userId;
            row.taskId = task.id;
            row.operationId = operation;
            row.outcome = 0;
            row.content = encoded;
            row.createdAt = clock.instant();
            row.updatedAt = row.createdAt;
            notifications.insert(row);
        } else {
            notifications.update(null, new UpdateWrapper<AiNotification>().eq("id", row.id).eq("user_id", task.userId)
                .set("outcome", 0).set("content", encoded).set("read_at", null).set("updated_at", clock.instant()));
        }
        event(task.userId, task.id, operation, "NOTIFICATION", Map.of("id", row.id, "unread", unread(task.userId)));
    }

    public UUID workoutReportNotice(UUID user, UUID workoutId, String workoutName, boolean succeeded, String failureCode) {
        return tx.execute(status -> {
            users.lockExisting(user);
            String safeName = workoutName == null ? "" : workoutName;
            var content = new LinkedHashMap<String, Object>();
            content.put("kind", "WORKOUT_REPORT");
            content.put("workoutId", workoutId.toString());
            content.put("workoutName", safeName);
            content.put("title", succeeded ? "小迹练后报告已生成" : "小迹练后报告生成失败");
            content.put("summary", succeeded
                ? "《" + safeName + "》练后报告已就绪，点击查看完整复盘与补给建议"
                : "AI_QUOTA_EXCEEDED".equals(failureCode)
                    ? "积分或额度不足，未能生成《" + safeName + "》练后报告"
                    : "《" + safeName + "》练后报告未能生成，请前往训练详情重试");
            content.put("completed", List.of());
            content.put("remaining", List.of());
            if (!succeeded && failureCode != null && !failureCode.isBlank()) {
                content.put("failureCode", failureCode);
            }
            var row = new AiNotification();
            row.id = UUID.randomUUID();
            row.userId = user;
            row.taskId = null;
            row.operationId = UUID.randomUUID();
            row.outcome = succeeded ? 0 : 1;
            row.content = json.writeValueAsString(content);
            row.createdAt = clock.instant();
            row.updatedAt = row.createdAt;
            notifications.insert(row);
            var eventData = new LinkedHashMap<String, Object>();
            eventData.put("id", row.id);
            eventData.put("unread", unread(user));
            eventData.put("kind", "WORKOUT_REPORT");
            eventData.put("workoutId", workoutId);
            eventData.put("outcome", succeeded ? "COMPLETED" : "FAILED");
            event(user, null, row.operationId, "NOTIFICATION", eventData);
            return row.id;
        });
    }

    public UUID mealLogNotice(UUID user, UUID operationId, UUID mealId, LocalDate mealDate, String mealTitle,
                              Integer caloriesKcal, boolean succeeded, String failureCode) {
        return tx.execute(status -> {
            users.lockExisting(user);
            String safeTitle = mealTitle == null ? "" : mealTitle;
            String safeDate = mealDate == null ? "" : mealDate.toString();
            int safeCalories = caloriesKcal == null ? 0 : caloriesKcal;
            var content = new LinkedHashMap<String, Object>();
            content.put("kind", "MEAL_LOG");
            content.put("mealDate", safeDate);
            if (mealId != null) {
                content.put("mealId", mealId.toString());
            }
            content.put("mealTitle", safeTitle);
            if (caloriesKcal != null) {
                content.put("caloriesKcal", caloriesKcal);
            }
            content.put("title", succeeded ? "小迹已记入一餐" : "小迹饮食记录失败");
            content.put("summary", succeeded
                ? "已记入「" + safeTitle + "」（约 " + safeCalories + " kcal），点击前往饮食页查看或调整"
                : "AI_QUOTA_EXCEEDED".equals(failureCode)
                    ? "积分或额度不足，未能完成 " + safeDate + " 的饮食记录"
                    : safeDate + " 的小迹识餐未能完成，请前往饮食页重试");
            content.put("completed", List.of());
            content.put("remaining", List.of());
            if (!succeeded && failureCode != null && !failureCode.isBlank()) {
                content.put("failureCode", failureCode);
            }
            var row = new AiNotification();
            row.id = UUID.randomUUID();
            row.userId = user;
            row.taskId = null;
            row.operationId = operationId != null ? operationId : UUID.randomUUID();
            row.outcome = succeeded ? 0 : 1;
            row.content = json.writeValueAsString(content);
            row.createdAt = clock.instant();
            row.updatedAt = row.createdAt;
            notifications.insert(row);
            var eventData = new LinkedHashMap<String, Object>();
            eventData.put("id", row.id);
            eventData.put("unread", unread(user));
            eventData.put("kind", "MEAL_LOG");
            eventData.put("mealDate", safeDate);
            eventData.put("outcome", succeeded ? "COMPLETED" : "FAILED");
            if (mealId != null) {
                eventData.put("mealId", mealId);
            }
            if (!safeTitle.isEmpty()) {
                eventData.put("mealTitle", safeTitle);
            }
            if (caloriesKcal != null) {
                eventData.put("caloriesKcal", caloriesKcal);
            }
            if (!succeeded && failureCode != null && !failureCode.isBlank()) {
                eventData.put("failureCode", failureCode);
            }
            event(user, null, row.operationId, "NOTIFICATION", eventData);
            return row.id;
        });
    }

    public void aiEditEventInTx(UUID user, UUID proposalId, String targetType, UUID targetId, String targetName,
                                String status, String failureCode) {
        var eventData = new LinkedHashMap<String, Object>();
        eventData.put("kind", "AI_EDIT");
        eventData.put("proposalId", proposalId);
        eventData.put("targetType", targetType);
        if (targetId != null) {
            eventData.put("targetId", targetId);
        }
        eventData.put("targetName", targetName == null ? "" : targetName);
        eventData.put("status", status);
        if (failureCode != null && !failureCode.isBlank()) {
            eventData.put("failureCode", failureCode);
        }
        eventData.put("unread", unread(user));
        event(user, null, proposalId, "NOTIFICATION", eventData);
    }

    public Notices notices(UUID user, int page) {
        var found = notifications.selectPage(new Page<>(page + 1, 20), new QueryWrapper<AiNotification>().eq("user_id", user).orderByDesc("created_at", "id"));
        return new Notices(found.getRecords().stream().map(n -> new Notice(n.id, n.taskId, n.operationId, List.of("COMPLETED", "FAILED", "PARTIAL").get(n.outcome), json.readTree(n.content), n.readAt, n.createdAt, n.updatedAt)).toList(),
            page, (int) found.getPages(), found.getTotal(), unread(user));
    }

    public long unread(UUID user) {
        long noticeUnread = notifications.selectCount(new QueryWrapper<AiNotification>().eq("user_id", user).isNull("read_at"));
        long pendingEditUnread = editProposals.selectCount(new QueryWrapper<AiEditProposal>()
            .eq("user_id", user)
            .in("status", 1, 2)
            .gt("expires_at", clock.instant()));
        return noticeUnread + pendingEditUnread;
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
        var closed = new java.util.concurrent.atomic.AtomicBoolean();
        var subscription = signals.subscribe(user);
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
        emitter.onError(e -> release.run());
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
                    long heartbeat = System.nanoTime();
                    while (!subscription.closed() && !closed.get()) {
                        long queriedAt = System.nanoTime(), revision = subscription.revision();
                        List<Event> batch;
                        do {
                            batch = after(user, cursor);
                            for (var event : batch) {
                                emitter.send(SseEmitter.event().id(event.cursor()).name(event.kind()).data(event));
                                cursor = Long.parseLong(event.cursor());
                                heartbeat = System.nanoTime();
                            }
                        } while (batch.size() == 100 && !subscription.closed() && !closed.get());
                        if (System.nanoTime() - heartbeat > heartbeatMillis * 1_000_000L) {
                            emitter.send(SseEmitter.event().comment("keepalive"));
                            heartbeat = System.nanoTime();
                        }
                        subscription.await(revision, signals.pollMillis(), queriedAt);
                    }
                    emitter.complete();
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    emitter.complete();
                } catch (Exception ex) {
                    if (!subscription.closed() && !closed.get()) {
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

    public record Notice(UUID id, UUID taskId, UUID operationId, String outcome, Object content, Instant readAt,
                         Instant createdAt, Instant updatedAt) {
    }

    public record Notices(List<Notice> items, int page, int totalPages, long totalElements, long unread) {
    }

    public record Event(String cursor, String kind, UUID taskId, UUID operationId, Object data) {
    }
}
