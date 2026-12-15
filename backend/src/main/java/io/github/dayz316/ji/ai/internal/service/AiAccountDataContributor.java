package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiAgentPreference;
import io.github.dayz316.ji.ai.internal.entity.AiArtifactRevision;
import io.github.dayz316.ji.ai.internal.entity.AiChatEvent;
import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import io.github.dayz316.ji.ai.internal.entity.AiConnectionUsage;
import io.github.dayz316.ji.ai.internal.entity.AiDailyUsage;
import io.github.dayz316.ji.ai.internal.entity.AiEditProposal;
import io.github.dayz316.ji.ai.internal.entity.AiMemory;
import io.github.dayz316.ji.ai.internal.entity.AiNotification;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.entity.AiPlanSession;
import io.github.dayz316.ji.ai.internal.entity.AiPointGrant;
import io.github.dayz316.ji.ai.internal.entity.AiPointRedemptionCode;
import io.github.dayz316.ji.ai.internal.entity.AiResearchUsage;
import io.github.dayz316.ji.ai.internal.entity.AiSelection;
import io.github.dayz316.ji.ai.internal.entity.AiTaskEntry;
import io.github.dayz316.ji.ai.internal.entity.AiWorkoutReport;
import io.github.dayz316.ji.ai.internal.mapper.AiAgentPreferenceMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiArtifactRevisionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiChatEventMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiEditProposalMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiMemoryMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiNotificationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanSessionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPointGrantMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPointRedemptionCodeMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiResearchUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiSelectionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiTaskEntryMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiWorkoutReportMapper;
import io.github.dayz316.ji.identity.api.AccountDataExporter;
import io.github.dayz316.ji.identity.api.AccountDataPurger;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Exports sanitized AI domain records and deletes all AI rows owned by a user during account deletion.
 */
@Component
public class AiAccountDataContributor implements AccountDataExporter, AccountDataPurger {
    private final AiAgentPreferenceMapper agentPreferences;
    private final AiMemoryMapper memories;
    private final AiPlanSessionMapper tasks;
    private final AiPlanOperationMapper operations;
    private final AiTaskEntryMapper entries;
    private final AiArtifactRevisionMapper artifacts;
    private final AiWorkoutReportMapper workoutReports;
    private final AiConnectionMapper connections;
    private final AiSelectionMapper selections;
    private final AiPointGrantMapper pointGrants;
    private final AiPointRedemptionCodeMapper pointCodes;
    private final AiDailyUsageMapper dailyUsage;
    private final AiConnectionUsageMapper connectionUsage;
    private final AiResearchUsageMapper researchUsage;
    private final AiNotificationMapper notifications;
    private final AiEditProposalMapper editProposals;
    private final AiChatEventMapper chatEvents;

    public AiAccountDataContributor(AiAgentPreferenceMapper agentPreferences,
                                    AiMemoryMapper memories,
                                    AiPlanSessionMapper tasks,
                                    AiPlanOperationMapper operations,
                                    AiTaskEntryMapper entries,
                                    AiArtifactRevisionMapper artifacts,
                                    AiWorkoutReportMapper workoutReports,
                                    AiConnectionMapper connections,
                                    AiSelectionMapper selections,
                                    AiPointGrantMapper pointGrants,
                                    AiPointRedemptionCodeMapper pointCodes,
                                    AiDailyUsageMapper dailyUsage,
                                    AiConnectionUsageMapper connectionUsage,
                                    AiResearchUsageMapper researchUsage,
                                    AiNotificationMapper notifications,
                                    AiEditProposalMapper editProposals,
                                    AiChatEventMapper chatEvents) {
        this.agentPreferences = agentPreferences;
        this.memories = memories;
        this.tasks = tasks;
        this.operations = operations;
        this.entries = entries;
        this.artifacts = artifacts;
        this.workoutReports = workoutReports;
        this.connections = connections;
        this.selections = selections;
        this.pointGrants = pointGrants;
        this.pointCodes = pointCodes;
        this.dailyUsage = dailyUsage;
        this.connectionUsage = connectionUsage;
        this.researchUsage = researchUsage;
        this.notifications = notifications;
        this.editProposals = editProposals;
        this.chatEvents = chatEvents;
    }

    @Override
    public String section() {
        return "ai";
    }

    @Override
    public int order() {
        return 100;
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportData(UUID userId) {
        var result = new LinkedHashMap<String, Object>();
        AiAgentPreference pref = agentPreferences.selectById(userId);
        result.put("agentPreference", pref == null ? null : Map.of(
            "trustLevel", pref.trustLevel,
            "version", pref.version,
            "expandReasoning", Boolean.TRUE.equals(pref.expandReasoning),
            "expandTools", Boolean.TRUE.equals(pref.expandTools),
            "autoCollapse", Boolean.TRUE.equals(pref.autoCollapse),
            "disabledTools", pref.disabledTools == null ? "[]" : pref.disabledTools
        ));

        result.put("memories", memories.selectList(new QueryWrapper<AiMemory>()
                .eq("user_id", userId)
                .orderByAsc("created_at", "id"))
            .stream()
            .map(m -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", m.id);
                row.put("sourceTaskId", m.sourceTaskId);
                row.put("content", m.content);
                row.put("version", m.version);
                row.put("createdAt", m.createdAt);
                row.put("updatedAt", m.updatedAt);
                return row;
            }).toList());

        List<AiTaskEntry> allEntries = entries.selectList(new QueryWrapper<AiTaskEntry>()
            .eq("user_id", userId)
            .orderByAsc("created_at", "id"));
        Map<UUID, List<Map<String, Object>>> entriesByTask = new LinkedHashMap<>();
        for (AiTaskEntry entry : allEntries) {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", entry.id);
            row.put("kind", entry.kind);
            row.put("content", entry.content);
            row.put("feedback", entry.feedback);
            row.put("createdAt", entry.createdAt);
            entriesByTask.computeIfAbsent(entry.taskId, ignored -> new ArrayList<>()).add(row);
        }

        List<AiArtifactRevision> allArtifacts = artifacts.selectList(new QueryWrapper<AiArtifactRevision>()
            .eq("user_id", userId)
            .orderByAsc("revision", "created_at"));
        Map<UUID, List<Map<String, Object>>> artifactsByTask = new LinkedHashMap<>();
        for (AiArtifactRevision artifact : allArtifacts) {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", artifact.id);
            row.put("revision", artifact.revision);
            row.put("source", artifact.source);
            row.put("payload", artifact.payload);
            row.put("createdAt", artifact.createdAt);
            artifactsByTask.computeIfAbsent(artifact.taskId, ignored -> new ArrayList<>()).add(row);
        }

        result.put("tasks", tasks.selectList(new QueryWrapper<AiPlanSession>()
                .eq("user_id", userId)
                .orderByAsc("created_at", "id"))
            .stream()
            .map(t -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", t.id);
                row.put("taskType", t.taskType);
                row.put("status", t.status);
                row.put("title", t.title);
                row.put("workoutId", t.workoutId);
                row.put("contextPlanId", t.contextPlanId);
                row.put("savedPlanId", t.savedPlanId);
                row.put("createdAt", t.createdAt);
                row.put("updatedAt", t.updatedAt);
                row.put("entries", entriesByTask.getOrDefault(t.id, List.of()));
                row.put("artifacts", artifactsByTask.getOrDefault(t.id, List.of()));
                return row;
            }).toList());

        result.put("workoutReports", workoutReports.selectList(new QueryWrapper<AiWorkoutReport>()
                .eq("user_id", userId)
                .orderByDesc("generated_at"))
            .stream()
            .map(r -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("workoutId", r.workoutId);
                row.put("schemaVersion", r.schemaVersion);
                row.put("source", r.source);
                row.put("model", r.model);
                row.put("payload", r.payload);
                row.put("generatedAt", r.generatedAt);
                row.put("updatedAt", r.updatedAt);
                return row;
            }).toList());

        // Omit keyVersion, keyNonce, and keyCiphertext so encrypted credentials never leave the server.
        result.put("connections", connections.selectList(new QueryWrapper<AiConnection>()
                .eq("user_id", userId)
                .orderByAsc("created_at", "id"))
            .stream()
            .map(c -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", c.id);
                row.put("name", c.name);
                row.put("provider", c.provider);
                row.put("baseUrl", c.baseUrl);
                row.put("model", c.model);
                row.put("protocol", c.protocol == null ? null : AiModels.Protocol.from(c.protocol).name());
                row.put("modelCatalogUrl", c.modelCatalogUrl);
                row.put("createdAt", c.createdAt);
                row.put("updatedAt", c.updatedAt);
                return row;
            }).toList());

        result.put("pointGrants", pointGrants.selectList(new QueryWrapper<AiPointGrant>()
                .eq("user_id", userId)
                .orderByAsc("created_at", "id"))
            .stream()
            .map(g -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", g.id);
                row.put("grantType", g.grantType);
                row.put("grantKey", g.grantKey);
                row.put("amount", g.amount);
                row.put("remaining", g.remaining);
                row.put("effectiveAt", g.effectiveAt);
                row.put("expiresAt", g.expiresAt);
                row.put("createdAt", g.createdAt);
                return row;
            }).toList());

        result.put("dailyUsage", dailyUsage.selectList(new QueryWrapper<AiDailyUsage>()
                .eq("user_id", userId)
                .orderByDesc("usage_date"))
            .stream()
            .map(u -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("usageDate", u.usageDate);
                row.put("source", u.source);
                row.put("attempts", u.attempts);
                row.put("successes", u.successes);
                row.put("failures", u.failures);
                row.put("inputTokens", u.inputTokens);
                row.put("outputTokens", u.outputTokens);
                row.put("points", u.points);
                row.put("fastAttempts", u.fastAttempts);
                return row;
            }).toList());

        result.put("notifications", notifications.selectList(new QueryWrapper<AiNotification>()
                .eq("user_id", userId)
                .orderByDesc("created_at", "id"))
            .stream()
            .map(n -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", n.id);
                row.put("taskId", n.taskId);
                row.put("outcome", n.outcome);
                row.put("content", n.content);
                row.put("readAt", n.readAt);
                row.put("createdAt", n.createdAt);
                return row;
            }).toList());

        return result;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void purgeUserData(UUID userId) {
        workoutReports.delete(new QueryWrapper<AiWorkoutReport>().eq("user_id", userId));
        notifications.delete(new QueryWrapper<AiNotification>().eq("user_id", userId));
        editProposals.delete(new QueryWrapper<AiEditProposal>().eq("user_id", userId));
        memories.delete(new QueryWrapper<AiMemory>().eq("user_id", userId));
        chatEvents.delete(new QueryWrapper<AiChatEvent>().eq("user_id", userId));
        tasks.update(null, new UpdateWrapper<AiPlanSession>()
            .eq("user_id", userId)
            .set("parent_task_id", null)
            .set("current_artifact_id", null)
            .set("last_turn_operation_id", null));
        operations.delete(new QueryWrapper<AiPlanOperation>().eq("user_id", userId));
        tasks.delete(new QueryWrapper<AiPlanSession>().eq("user_id", userId));
        selections.delete(new QueryWrapper<AiSelection>().eq("user_id", userId));
        connections.delete(new QueryWrapper<AiConnection>().eq("user_id", userId));
        agentPreferences.delete(new QueryWrapper<AiAgentPreference>().eq("user_id", userId));
        pointGrants.delete(new QueryWrapper<AiPointGrant>().eq("user_id", userId));
        pointCodes.update(null, new UpdateWrapper<AiPointRedemptionCode>().eq("created_by", userId).set("created_by", null));
        pointCodes.update(null, new UpdateWrapper<AiPointRedemptionCode>().eq("redeemed_by", userId).set("redeemed_by", null));
        dailyUsage.delete(new QueryWrapper<AiDailyUsage>().eq("user_id", userId));
        connectionUsage.delete(new QueryWrapper<AiConnectionUsage>().eq("user_id", userId));
        researchUsage.delete(new QueryWrapper<AiResearchUsage>().eq("user_id", userId));
    }
}
