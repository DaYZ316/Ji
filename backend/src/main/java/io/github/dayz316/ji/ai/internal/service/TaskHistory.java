package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.ai.internal.entity.AiArtifactRevision;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.entity.AiPlanSession;
import io.github.dayz316.ji.ai.internal.entity.AiTaskEntry;
import io.github.dayz316.ji.ai.internal.mapper.AiArtifactRevisionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiTaskEntryMapper;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;
import static io.github.dayz316.ji.ai.internal.service.TaskModels.*;

@Service
public class TaskHistory {
    private final AiTaskEntryMapper entries;
    private final AiArtifactRevisionMapper artifacts;
    private final AiPlanOperationMapper operations;
    private final JsonMapper json;
    private final Clock clock;

    public TaskHistory(AiTaskEntryMapper entries, AiArtifactRevisionMapper artifacts, AiPlanOperationMapper operations, JsonMapper json, Clock clock) {
        this.entries = entries;
        this.artifacts = artifacts;
        this.operations = operations;
        this.json = json;
        this.clock = clock;
    }

    public void entry(AiPlanSession task, String kind, Object content) {
        entry(task, kind, content, task.processingOperationId);
    }

    public UUID entry(AiPlanSession task, String kind, Object content, UUID operation) {
        var row = new AiTaskEntry();
        row.id = UUID.randomUUID();
        row.userId = task.userId;
        row.taskId = task.id;
        row.operationId = operation;
        row.kind = kind;
        row.content = json.writeValueAsString(content);
        row.createdAt = clock.instant();
        entries.insert(row);
        return row.id;
    }

    public void artifact(AiPlanSession task, String source, Object payload) {
        var row = new AiArtifactRevision();
        row.id = UUID.randomUUID();
        row.userId = task.userId;
        row.taskId = task.id;
        row.revision = task.version + 1;
        row.source = source;
        row.payload = json.writeValueAsString(payload);
        row.createdAt = clock.instant();
        artifacts.insert(row);
        task.currentArtifactId = row.id;
    }

    public Slice<Entry> entries(UUID task, int page) {
        var found = entries.selectPage(new Page<>(page + 1, 30), new QueryWrapper<AiTaskEntry>().eq("task_id", task).orderByDesc("created_at", "id"));
        var decisions = new HashMap<String, Boolean>();
        for (var decision : entries.selectList(new QueryWrapper<AiTaskEntry>().select("content").eq("task_id", task).eq("kind", "MEMORY"))) {
            var value = json.readTree(decision.content);
            decisions.put(value.path("entryId").asString() + ":" + value.path("proposalId").asString(), value.path("accepted").asBoolean());
        }
        return new Slice<>(found.getRecords().stream().map(e -> {
            var value = content(e);
            if ("ASSISTANT".equals(e.kind) && value instanceof tools.jackson.databind.JsonNode node) {
                for (var offer : node.path("memories")) {
                    var decision = decisions.get(e.id + ":" + offer.path("id").asString());
                    if (decision != null && offer instanceof tools.jackson.databind.node.ObjectNode object) {
                        object.put("decision", decision);
                    }
                }
            }
            return new Entry(e.id, e.kind, value, e.createdAt, e.operationId, Feedback.from(e.feedback));
        }).toList(), page, (int) found.getPages(), found.getTotal());
    }

    public Slice<Artifact> artifacts(UUID task, int page) {
        var found = artifacts.selectPage(new Page<>(page + 1, 10), new QueryWrapper<AiArtifactRevision>().eq("task_id", task).orderByDesc("revision"));
        return new Slice<>(found.getRecords().stream().map(e -> new Artifact(e.id, e.revision, e.source, json.readTree(e.payload), e.createdAt)).toList(), page, (int) found.getPages(), found.getTotal());
    }

    public AiTaskEntry ownedEntry(UUID user, UUID task, UUID id) {
        var row = entries.selectOne(new QueryWrapper<AiTaskEntry>().eq("id", id).eq("task_id", task).eq("user_id", user));
        if (row == null) {
            throw problem(404, "AI_PLANNING_NOT_FOUND");
        }
        return row;
    }

    public AiTaskEntry lastUserEntry(UUID task) {
        return entries.selectOne(new QueryWrapper<AiTaskEntry>().eq("task_id", task).eq("kind", "USER")
            .orderByDesc("created_at", "id").last("LIMIT 1"));
    }

    public FeedbackUpdate feedback(UUID user, UUID task, UUID id, FeedbackUpdate input) {
        var row = ownedEntry(user, task, id);
        if (!"ASSISTANT".equals(row.kind)) {
            throw problem(400, "AI_RESPONSE_INVALID");
        }
        int changed = entries.update(new UpdateWrapper<AiTaskEntry>().eq("id", id).eq("task_id", task)
            .eq("user_id", user).eq("kind", "ASSISTANT").set("feedback", input.feedback().code));
        if (changed != 1) {
            throw problem(404, "AI_PLANNING_NOT_FOUND");
        }
        return input;
    }

    public void replaceUserEntry(AiTaskEntry entry, String message, UUID operation) {
        entry.content = json.writeValueAsString(message);
        entry.operationId = operation;
        entries.updateById(entry);
    }

    public void removeTurnEntries(UUID task, Collection<UUID> operations, Instant from) {
        if (operations.isEmpty()) {
            return;
        }
        // Keep invisible tool decision records for audit; remove displayed captions and the old conversation.
        var rows = entries.selectList(new QueryWrapper<AiTaskEntry>().eq("task_id", task).in("operation_id", operations)
            .ge("created_at", from).in("kind", List.of("ASSISTANT", "ERROR", "TOOL")));
        var display = rows.stream().filter(e -> !"TOOL".equals(e.kind) || hasMessage(e.content)).map(e -> e.id).toList();
        if (!display.isEmpty()) {
            entries.deleteByIds(display);
        }
    }

    private boolean hasMessage(String content) {
        try {
            return !json.readTree(content).path("message").asString("").isBlank();
        } catch (RuntimeException ex) {
            return false;
        }
    }

    public boolean decided(UUID task, UUID entry, String proposal) {
        return entries.selectList(new QueryWrapper<AiTaskEntry>().eq("task_id", task).eq("kind", "MEMORY")).stream().anyMatch(e -> {
            var value = json.readTree(e.content);
            return entry.toString().equals(value.path("entryId").asString()) && proposal.equals(value.path("proposalId").asString());
        });
    }

    private Object content(AiTaskEntry entry) {
        // Legacy user entries were stored as plain text before the task migration.
        if ("USER".equals(entry.kind)) {
            try {
                return json.readTree(entry.content);
            } catch (RuntimeException ex) {
                return entry.content;
            }
        }
        return json.readTree(entry.content);
    }

    public AiPlanOperation replay(UUID user, UUID id, UUID task, String kind, Object input) {
        var row = operations.selectById(id);
        if (row != null && (!row.userId.equals(user) || !Objects.equals(row.sessionId, task) || !row.kind.equals(kind) || !row.requestHash.equals(hash(input)))) {
            throw problem(409, "AI_PLANNING_CONFLICT");
        }
        return row;
    }

    public void done(UUID user, UUID id, UUID task, String kind, Object input, Object output) {
        var row = new AiPlanOperation();
        row.id = id;
        row.userId = user;
        row.sessionId = task;
        row.kind = kind;
        row.requestHash = hash(input);
        row.status = 1;
        row.stage = "DONE";
        row.message = "";
        row.response = output == null ? null : json.writeValueAsString(output);
        row.createdAt = clock.instant();
        row.completedAt = row.createdAt;
        operations.insert(row);
    }

    public String hash(Object input) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(input)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
