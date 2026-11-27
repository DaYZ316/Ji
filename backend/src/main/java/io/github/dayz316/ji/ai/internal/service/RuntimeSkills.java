package io.github.dayz316.ji.ai.internal.service;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
final class RuntimeSkills {
    static final String VERSION = "2026-11-27.1";
    static final Map<String, String> CATALOG = Map.of("plan-operations", "训练计划（单次与周计划）的条件、工具调用、预览、保存和错误修复", "training-prescription", "组次、休息、强度、试重、周分化与证据边界");

    static void require(AgentModels.Context ctx, String tool) {
        if (!Set.of("plan_create", "plan_update", "weekly_plan_apply", "workout_adjust", "workout_command").contains(tool)) {
            return;
        }
        var missing = CATALOG.keySet().stream().filter(id -> !VERSION.equals(ctx.loadedSkills().get(id))).sorted().toList();
        if (!missing.isEmpty()) {
            throw new ToolFeedback("AI_SKILL_REQUIRED", missing.stream().map(id -> ToolFeedback.issue("skills." + id, "SKILL_REQUIRED", "相关操作指引尚未加载或已过期", VERSION, "调用 skill_read，id=" + id + "，读取后再修正原调用")).toList(), ToolFeedback.NextAction.READ_SKILL);
        }
    }

    Skill read(String id) {
        if (!CATALOG.containsKey(id)) {
            throw new ToolFeedback("AI_TOOL_ARGUMENTS_INVALID", List.of(ToolFeedback.issue("id", "UNKNOWN_SKILL", "项目指引不存在", "plan-operations 或 training-prescription", "使用目录中的 ID")), ToolFeedback.NextAction.FIX_ARGUMENTS);
        }
        try (var in = new ClassPathResource("ai/skills/" + id + ".md").getInputStream()) {
            return new Skill(id, VERSION, new String(in.readAllBytes(), StandardCharsets.UTF_8), "training-prescription".equals(id) ? ResearchModels.baseline() : List.of());
        } catch (java.io.IOException ex) {
            throw new IllegalStateException("Bundled AI skill unavailable", ex);
        }
    }

    record Skill(String id, String version, String content, List<ResearchModels.Source> sources) {
    }
}
