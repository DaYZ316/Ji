package io.github.dayz316.ji.ai.internal.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.*;

/**
 * User-facing projection of persisted tool records. Raw arguments, previews and results remain the
 * model repair contract; this class only exposes explicit business fields for rendering.
 */
final class ToolPresentation {
    private static final Set<String> CONFIRM_TOOLS = Set.of(
        "profile_update", "exercise_create", "exercise_update", "exercise_status", "exercise_favorite",
        "plan_create", "plan_update", "plan_copy", "plan_delete",
        "weekly_plan_apply", "weekly_schedule_update",
        "workout_start", "workout_command",
        "workout_adjust", "memory_create", "memory_update", "memory_delete");
    private static final Set<String> COPY_STYLE_TOOLS = Set.of("plan_copy", "workout_start");
    private static final Set<String> MEMORY_TOOLS = Set.of("memory_create", "memory_update", "memory_delete");
    private static final Set<String> RESOURCE_TOOLS = Set.of(
        "plan_create", "plan_update", "plan_copy", "weekly_plan_apply", "weekly_schedule_update",
        "workout_start", "workout_command", "workout_adjust",
        "exercise_create", "exercise_update");
    private static final List<String> COMMAND_FIELDS = List.of("values", "exercise", "target", "notes");
    private static final List<String> CLAIM_FIELDS = List.of("claim", "applicability", "limitations");
    private static final List<String> SOURCE_FIELDS = List.of(
        "id", "title", "url", "author", "publishedDate", "retrievedAt", "scope", "excerpt");
    private static final List<String> CONDITION_FIELDS = List.of("key", "value", "source");
    private static final List<String> POLICY_FIELDS = List.of(
        "exerciseIndex", "mode", "historyId", "steps", "intensity", "adjustment");

    private final JsonMapper json;

    ToolPresentation(JsonMapper json) {
        this.json = json;
    }

    Object arguments(String name, int state, String raw) {
        if (state != SUCCEEDED || !"ask_user".equals(name) || raw == null) {
            return null;
        }
        try {
            var questions = json.readTree(raw).path("questions");
            if (!questions.isArray()) {
                return null;
            }
            var safe = new ArrayList<Map<String, Object>>();
            for (var question : questions) {
                if (!question.path("id").isString() || !question.path("text").isString()) {
                    return null;
                }
                var options = question.path("options");
                if (!options.isArray()) {
                    return null;
                }
                var texts = options.valueStream().map(value -> value.isString() ? value.asString() : null).toList();
                if (texts.stream().anyMatch(value -> value == null) || texts.size() < 2 || texts.size() > 5) {
                    return null;
                }
                var item = new LinkedHashMap<String, Object>();
                item.put("id", question.path("id").asString());
                item.put("text", question.path("text").asString());
                item.put("options", texts);
                var recommended = question.path("recommendedOption");
                if (recommended.isString() && texts.contains(recommended.asString())) {
                    item.put("recommendedOption", recommended.asString());
                }
                safe.add(item);
            }
            return safe.isEmpty() || safe.size() > 3 ? null : Map.of("questions", safe);
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    Object preview(String name, String raw) {
        if (raw == null) {
            return null;
        }
        try {
            var tree = json.readTree(raw);
            var safe = new LinkedHashMap<String, Object>();
            if (tree.path("destination").isString() && !tree.path("destination").asString().isBlank()) {
                safe.put("destination", tree.path("destination").asString());
            }
            if (CONFIRM_TOOLS.contains(name)) {
                copy(tree, safe, "before");
                if (MEMORY_TOOLS.contains(name)) {
                    var before = tree.get("before");
                    if (before != null && before.isObject() && before.path("content").isString()) {
                        safe.put("before", Map.of("content", before.path("content").asString()));
                    }
                }
                var after = tree.get("after");
                if (after != null && !after.isNull()) {
                    if (COPY_STYLE_TOOLS.contains(name)) {
                        var before = tree.get("before");
                        if (before != null && !before.isNull()) {
                            safe.put("after", before);
                        }
                    } else if ("exercise_favorite".equals(name)) {
                        var favorite = after.get("favorite");
                        if (favorite != null && favorite.isBoolean()) {
                            safe.put("after", Map.of("favorite", favorite.asBoolean()));
                        }
                    } else if ("exercise_status".equals(name)) {
                        var status = after.get("status");
                        if (status != null && !status.isNull()) {
                            safe.put("after", Map.of("status", status));
                        }
                    } else if (!"plan_delete".equals(name)) {
                        var projected = "workout_command".equals(name) ? command(after) : after;
                        if (projected != null) {
                            safe.put("after", projected);
                        }
                    }
                }
            }
            var advice = tree.get("advice");
            if (advice != null && !advice.isNull()) {
                safe.put("advice", advice(advice));
            }
            return safe.isEmpty() ? null : safe;
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    Object result(String name, int state, boolean write, String raw) {
        if (raw == null) {
            return null;
        }
        if (state == FAILED) {
            return Map.of("status", "FAILED", "outcome", outcome(name, write, raw));
        }
        if (state == SUCCEEDED && "research_advice".equals(name)) {
            try {
                var claims = json.readTree(raw).path("data").path("claims");
                if (claims.isArray()) {
                    return Map.of("status", "SUCCEEDED", "data",
                        Map.of("claims", claims.valueStream().map(this::claim).toList()));
                }
            } catch (RuntimeException ignored) {
                // A malformed historical record still gets the generic status below.
            }
        }
        if (state == SUCCEEDED && RESOURCE_TOOLS.contains(name)) {
            try {
                var id = json.readTree(raw).path("data").path("id");
                if (id.isString()) {
                    return Map.of("status", "SUCCEEDED", "data", Map.of("id", id.asString()));
                }
            } catch (RuntimeException ignored) {
                // Only the status is needed when the historical record has no usable resource ID.
            }
        }
        return Map.of("status", AgentModels.state(state));
    }

    private String outcome(String name, boolean write, String raw) {
        if ("ask_user".equals(name)) {
            return "QUESTION_UNAVAILABLE";
        }
        try {
            if ("AI_TOOL_REPAIR_LIMIT".equals(json.readTree(raw).path("code").asString(""))) {
                return "REPAIR_STOPPED";
            }
        } catch (RuntimeException ignored) {
            // A malformed historical failure is still presented as a regular failed step.
        }
        return write ? "WRITE_INCOMPLETE" : "STEP_INCOMPLETE";
    }

    private Object command(JsonNode node) {
        if (!node.isObject()) {
            return null;
        }
        var safe = new LinkedHashMap<String, Object>();
        copy(node, safe, COMMAND_FIELDS.toArray(String[]::new));
        return safe.isEmpty() ? null : safe;
    }

    private Object advice(JsonNode node) {
        if (!node.isObject()) {
            return null;
        }
        var safe = new LinkedHashMap<String, Object>();
        var conditions = node.path("conditions");
        if (conditions.isArray()) {
            safe.put("conditions", conditions.valueStream().map(value -> fields(value, CONDITION_FIELDS)).toList());
        }
        var policies = node.path("loadPolicies");
        if (policies.isArray()) {
            safe.put("loadPolicies", policies.valueStream().map(value -> fields(value, POLICY_FIELDS)).toList());
        }
        var claims = node.path("claims");
        if (claims.isArray()) {
            safe.put("claims", claims.valueStream().map(this::claim).toList());
        }
        return safe.isEmpty() ? null : safe;
    }

    private Object claim(JsonNode node) {
        var safe = new LinkedHashMap<>(fields(node, CLAIM_FIELDS));
        var sources = node.path("sources");
        if (sources.isArray()) {
            safe.put("sources", sources.valueStream().map(value -> fields(value, SOURCE_FIELDS)).toList());
        }
        return safe;
    }

    private Map<String, Object> fields(JsonNode node, List<String> names) {
        var safe = new LinkedHashMap<String, Object>();
        for (var name : names) {
            var value = node.get(name);
            if (value != null && !value.isNull()) {
                safe.put(name, value);
            }
        }
        return safe;
    }

    private void copy(JsonNode source, Map<String, Object> target, String... names) {
        for (var name : names) {
            var value = source.get(name);
            if (value != null && !value.isNull()) {
                target.put(name, value);
            }
        }
    }
}
