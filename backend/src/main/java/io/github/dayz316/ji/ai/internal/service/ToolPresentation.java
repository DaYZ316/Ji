package io.github.dayz316.ji.ai.internal.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.*;

/**
 * User-facing projection of persisted tool records.
 */
final class ToolPresentation {
    private static final List<String> CLAIM_FIELDS = List.of("claim", "applicability", "limitations");
    private static final List<String> SOURCE_FIELDS = List.of(
        "id", "title", "url", "author", "publishedDate", "retrievedAt", "scope", "excerpt");
    private static final List<String> PROFILE_FIELDS = List.of(
        "trainingGoal", "trainingExperience", "trainingLocation", "trainingLimitations",
        "heightCm", "weightKg", "gender", "age");

    private final JsonMapper json;

    ToolPresentation(JsonMapper json) {
        this.json = json;
    }

    Object arguments(String name, int state, String raw) {
        var root = readObject(raw);
        if (root == null) {
            return null;
        }
        var projected = new LinkedHashMap<String, Object>();
        switch (name) {
            case "nutrition_daily" -> putText(projected, "date", root.get("date"), 20);
            case "nutrition_calendar", "workout_calendar_get" -> putText(projected, "month", root.get("month"), 16);
            case "weight_trend_get", "workout_muscle_stats_get", "exercise_stats_get" -> putInt(projected, "days", root.get("days"));
            case "nutrition_profile_update" -> {
                putText(projected, "goal", root.get("goal"), 24);
                putInt(projected, "targetCaloriesKcal", root.get("targetCaloriesKcal"));
            }
            case "nutrition_meal_create", "nutrition_meal_update" -> {
                putText(projected, "title", root.get("title"), 80);
                putText(projected, "mealType", root.get("mealType"), 24);
                putText(projected, "mealDate", root.get("mealDate"), 20);
            }
            case "nutrition_template_create", "nutrition_template_update" -> {
                putText(projected, "name", root.get("name"), 80);
                putText(projected, "defaultMealType", root.get("defaultMealType"), 24);
            }
            case "nutrition_template_log" -> {
                putText(projected, "mealDate", root.get("mealDate"), 20);
                putText(projected, "mealType", root.get("mealType"), 24);
            }
            case "nutrition_weekly_report_action" -> putText(projected, "action", root.get("action"), 20);
            case "weight_save", "weight_delete" -> putText(projected, "date", root.get("date"), 20);
            case "exercise_search" -> {
                putText(projected, "query", root.get("query"), 80);
                putText(projected, "muscle", root.get("muscle"), 40);
                putText(projected, "equipment", root.get("equipment"), 40);
                putText(projected, "category", root.get("category"), 40);
                putText(projected, "recordType", root.get("recordType"), 40);
                var view = textValue(root.get("view"), 40);
                if (view != null && !"ALL".equals(view)) {
                    projected.put("view", view);
                }
                if (root.path("archived").asBoolean(false)) {
                    projected.put("archived", true);
                }
                var pageNode = root.get("page");
                if (pageNode != null && pageNode.isNumber() && pageNode.asInt() > 0) {
                    putInt(projected, "page", pageNode);
                }
            }
            case "plan_get", "workout_get" -> {
                putInt(projected, "page", root.get("page"));
                putInt(projected, "size", root.get("size"));
            }
            case "plan_list", "workout_history", "memory_list" -> {
                var pageNode = root.get("page");
                if (pageNode != null && pageNode.isNumber() && pageNode.asInt() > 0) {
                    putInt(projected, "page", pageNode);
                }
            }
            case "exercise_create", "exercise_update" -> {
                var exercise = root.path("exercise");
                putText(projected, "name", exercise.get("name"), 80);
                putText(projected, "category", exercise.get("category"), 40);
                putText(projected, "recordType", exercise.get("recordType"), 40);
            }
            case "exercise_status" -> putText(projected, "status", root.get("status"), 40);
            case "exercise_favorite" -> {
                var fav = root.get("favorite");
                if (fav != null && fav.isBoolean()) {
                    projected.put("favorite", fav.asBoolean());
                }
            }
            case "plan_create", "plan_update" -> {
                var draft = root.path("draft");
                putText(projected, "name", draft.get("name"), 80);
                putText(projected, "notes", draft.get("notes"), 120);
                var exercises = draft.path("exercises");
                if (exercises.isArray()) {
                    projected.put("exerciseCount", exercises.size());
                }
            }
            case "weekly_plan_apply" -> {
                putText(projected, "name", root.get("name"), 80);
                var days = root.path("days");
                if (days.isArray()) {
                    int trainingDays = 0;
                    for (var day : days) {
                        if (!"REST".equals(day.path("dayType").asString(""))) {
                            trainingDays++;
                        }
                    }
                    projected.put("trainingDays", trainingDays);
                }
                var newPlans = root.path("newPlans");
                if (newPlans.isArray()) {
                    projected.put("newPlanCount", newPlans.size());
                    var planNames = collectDraftNames(newPlans, 6);
                    if (!planNames.isEmpty()) {
                        projected.put("planNames", planNames);
                    }
                }
            }
            case "weekly_schedule_update" -> {
                putText(projected, "name", root.get("name"), 80);
                var days = root.path("days");
                if (days.isArray()) {
                    int trainingDays = 0;
                    for (var day : days) {
                        if (!"REST".equals(day.path("dayType").asString(""))) {
                            trainingDays++;
                        }
                    }
                    projected.put("trainingDays", trainingDays);
                }
            }
            case "profile_update" -> {
                putText(projected, "field", root.get("field"), 40);
                var value = textValue(root.get("value"), 100);
                if (value != null) {
                    projected.put("value", value);
                } else {
                    projected.put("cleared", true);
                }
            }
            case "workout_command" -> {
                putText(projected, "action", root.get("action"), 40);
                putText(projected, "notes", root.get("notes"), 100);
            }
            case "workout_adjust" -> {
                putText(projected, "notes", root.get("workoutNotes"), 120);
                int count = 0;
                var updates = root.get("updates");
                if (updates != null && updates.isArray()) {
                    count += updates.size();
                }
                var added = root.get("addExercises");
                if (added != null && added.isArray()) {
                    count += added.size();
                }
                var removed = root.get("removeExerciseIds");
                if (removed != null && removed.isArray()) {
                    count += removed.size();
                }
                if (count > 0) {
                    projected.put("exerciseCount", count);
                } else {
                    var legacyExercises = root.path("adjustment").path("exercises");
                    if (legacyExercises.isArray()) {
                        projected.put("exerciseCount", legacyExercises.size());
                    }
                }
            }
            case "memory_create", "memory_update" -> putText(projected, "content", root.get("content"), 120);
            case "research_search" -> {
                putText(projected, "topic", root.get("topic"), 40);
                putText(projected, "muscle", root.get("muscle"), 40);
                putText(projected, "population", root.get("population"), 40);
            }
            case "research_read" -> {
                var ids = root.path("sourceIds");
                if (ids.isArray()) {
                    projected.put("count", ids.size());
                }
            }
            default -> {
                return null;
            }
        }
        return projected.isEmpty() ? null : projected;
    }

    Object preview(String name, String raw) {
        if (raw == null || !"navigate".equals(name)) {
            return null;
        }
        var root = readObject(raw);
        if (root == null) {
            return null;
        }
        var destination = textValue(root.get("destination"), 300);
        return destination == null ? null : Map.of("destination", destination);
    }

    void collectExerciseIds(String name, int state, String raw, Set<UUID> target) {
        if (state != SUCCEEDED || raw == null || raw.isBlank() || target == null) {
            return;
        }
        var root = readObject(raw);
        if (root == null) {
            return;
        }
        var data = root.path("data");
        switch (name) {
            case "exercise_search" -> collectIds(data.path("items"), "id", 6, target);
            case "exercise_get" -> addUuid(target, data.get("id"));
            case "exercise_source" -> {
                if (!"DRAFT".equals(data.path("status").asString(""))) {
                    addUuid(target, data.get("id"));
                }
            }
            case "plan_get" -> collectIds(data.path("plan").path("exercises"), "exerciseId", 6, target);
            case "plan_create", "plan_update", "plan_copy" -> collectIds(data.path("exercises"), "exerciseId", 6, target);
            case "workout_get" -> collectIds(data.path("workout").path("exercises"), "exerciseId", 6, target);
            case "workout_adjust" -> {
                var w = data.has("workout") ? data.path("workout") : data;
                collectIds(w.path("exercises"), "exerciseId", 6, target);
            }
            default -> {
            }
        }
    }

    Object result(String name, int state, boolean write, String raw) {
        return result(name, state, write, raw, Map.of());
    }

    Object result(String name, int state, boolean write, String raw, Map<UUID, String> localizedExerciseNames) {
        if (raw == null) {
            return null;
        }
        if (state == FAILED || state == DENIED) {
            var root = readObject(raw);
            var message = root == null ? null : textValue(root.get("message"), 160);
            var status = state == DENIED ? "DENIED" : "FAILED";
            return message != null ? Map.of("status", status, "message", message) : Map.of("status", status);
        }
        if (state != SUCCEEDED) {
            return Map.of("status", AgentModels.state(state));
        }
        var root = readObject(raw);
        if (root == null) {
            return Map.of("status", "SUCCEEDED");
        }
        var data = root.path("data");
        if ("navigate".equals(name)) {
            if (data.isObject() && data.path("destination").isString()) {
                var projected = new LinkedHashMap<String, Object>();
                projected.put("destination", data.path("destination").asString());
                putText(projected, "target", data.get("target"), 80);
                putText(projected, "label", data.get("label"), 120);
                putText(projected, "resourceId", data.get("resourceId"), 80);
                return Map.of("status", "SUCCEEDED", "data", projected);
            }
            return Map.of("status", "SUCCEEDED");
        }
        if ("research_advice".equals(name)) {
            var claims = data.path("claims");
            if (claims.isArray()) {
                return Map.of("status", "SUCCEEDED", "data",
                    Map.of("claims", claims.valueStream().map(this::claim).toList()));
            }
            return Map.of("status", "SUCCEEDED");
        }
        var safeNames = localizedExerciseNames == null ? Map.<UUID, String>of() : localizedExerciseNames;
        var projected = new LinkedHashMap<>(projectSuccessData(name, data, safeNames));
        if (raw.length() > AgentRuntime.MAX_TOOL_RESULT_CHARS) {
            projected.put("truncated", true);
        }
        return projected.isEmpty() ? Map.of("status", "SUCCEEDED") : Map.of("status", "SUCCEEDED", "data", projected);
    }

    private Map<String, Object> projectSuccessData(String name, JsonNode data, Map<UUID, String> localizedExerciseNames) {
        var projected = new LinkedHashMap<String, Object>();
        switch (name) {
            case "nutrition_daily" -> {
                putText(projected, "date", data.get("date"), 20);
                putInt(projected, "consumedCalories", data.path("consumed").get("caloriesKcal"));
                putInt(projected, "targetCalories", data.path("effectiveTargets").get("caloriesKcal"));
                var meals = data.path("meals");
                if (meals.isArray()) {
                    projected.put("mealCount", meals.size());
                    var titles = collectFieldTexts(meals, "title", 6, 60);
                    if (!titles.isEmpty()) {
                        projected.put("meals", titles);
                    }
                }
            }
            case "nutrition_profile_get", "nutrition_profile_update" -> {
                putText(projected, "goal", data.get("goal"), 24);
                putInt(projected, "targetCalories", data.get("targetCaloriesKcal"));
            }
            case "nutrition_calendar", "workout_calendar_get" -> {
                putText(projected, "month", data.get("month"), 16);
                var days = data.path("days");
                if (days.isArray()) {
                    projected.put("activeDays", days.size());
                }
            }
            case "nutrition_templates_list" -> {
                if (data.isArray()) {
                    projected.put("count", data.size());
                    var names = collectFieldTexts(data, "name", 6, 60);
                    if (!names.isEmpty()) {
                        projected.put("items", names);
                    }
                }
            }
            case "nutrition_meal_create", "nutrition_meal_update", "nutrition_template_log" -> {
                putText(projected, "title", data.get("title"), 80);
                putText(projected, "mealDate", data.get("mealDate"), 20);
                putInt(projected, "calories", data.path("totals").get("caloriesKcal"));
            }
            case "nutrition_template_create", "nutrition_template_update" -> putText(projected, "name", data.get("name"), 80);
            case "nutrition_weekly_reports", "nutrition_weekly_report_action" -> {
                if (data.isArray()) {
                    projected.put("count", data.size());
                } else if (data.isObject()) {
                    putText(projected, "weekStartDate", data.get("weekStartDate"), 20);
                    putText(projected, "status", data.get("status"), 30);
                }
            }
            case "weight_trend_get" -> {
                putInt(projected, "days", data.get("days"));
                var points = data.path("points");
                if (points.isArray()) {
                    projected.put("count", points.size());
                }
            }
            case "weight_save" -> putText(projected, "date", data.get("date"), 20);
            case "mesocycle_active_get" -> {
                if (data.isObject()) {
                    putText(projected, "name", data.get("name"), 80);
                    putInt(projected, "currentWeek", data.get("currentWeek"));
                }
            }
            case "weekly_progression_get" -> {
                if (data.isObject()) {
                    putText(projected, "weekStartDate", data.get("weekStartDate"), 20);
                    putText(projected, "status", data.get("status"), 30);
                }
            }
            case "workout_muscle_stats_get", "exercise_stats_get" -> putInt(projected, "days", data.get("days"));
            case "workout_summary_get" -> {
                putInt(projected, "completedSets", data.get("completedSets"));
                putInt(projected, "effectiveSets", data.get("effectiveSets"));
            }
            case "exercise_search" -> {
                putInt(projected, "totalElements", data.get("totalElements"));
                putInt(projected, "page", data.get("page"));
                putInt(projected, "size", data.get("size"));
                putInt(projected, "totalPages", data.get("totalPages"));
                var items = collectLocalizedExerciseNames(data.path("items"), "id", "name", localizedExerciseNames, 6, 80);
                if (!items.isEmpty()) {
                    projected.put("items", items);
                }
            }
            case "plan_list" -> {
                putInt(projected, "totalElements", data.get("totalElements"));
                putInt(projected, "page", data.get("page"));
                putInt(projected, "size", data.get("size"));
                putInt(projected, "totalPages", data.get("totalPages"));
                var items = collectFieldTexts(data.path("items"), "name", 6, 80);
                if (!items.isEmpty()) {
                    projected.put("items", items);
                }
            }
            case "exercise_get" -> {
                var exerciseName = localizedExerciseName(data, "id", "name", localizedExerciseNames, 80);
                if (exerciseName != null) {
                    projected.put("name", exerciseName);
                }
                putText(projected, "category", data.get("category"), 40);
            }
            case "exercise_source" -> {
                String sourceName = null;
                if (!"DRAFT".equals(data.path("status").asString(""))) {
                    sourceName = localizedExerciseName(data, "id", "name", localizedExerciseNames, 80);
                } else {
                    sourceName = textValue(data.get("name"), 80);
                }
                if (sourceName == null) {
                    sourceName = textValue(data.get("sourceName"), 80);
                }
                if (sourceName != null) {
                    projected.put("name", sourceName);
                }
            }
            case "exercise_create", "exercise_update", "exercise_status" -> {
                putText(projected, "name", data.get("name"), 80);
                putText(projected, "status", data.get("status"), 40);
            }
            case "exercise_favorite" -> {
                var fav = data.get("favorite");
                if (fav != null && fav.isBoolean()) {
                    projected.put("favorite", fav.asBoolean());
                }
            }
            case "plan_get" -> {
                var plan = data.path("plan");
                putText(projected, "name", plan.get("name"), 80);
                var pagination = data.path("pagination");
                putInt(projected, "page", pagination.get("page"));
                putInt(projected, "size", pagination.get("size"));
                putInt(projected, "totalPages", pagination.get("totalPages"));
                putInt(projected, "totalElements", pagination.get("totalElements"));
                var total = pagination.get("totalElements");
                if (total != null && total.isNumber()) {
                    projected.put("exerciseCount", total.asInt());
                } else if (plan.path("exercises").isArray()) {
                    projected.put("exerciseCount", plan.path("exercises").size());
                }
                if (plan.path("exercises").isArray()) {
                    projected.put("pageItemCount", plan.path("exercises").size());
                }
                var exercises = collectLocalizedExerciseNames(plan.path("exercises"), "exerciseId", "name", localizedExerciseNames, 6, 80);
                if (!exercises.isEmpty()) {
                    projected.put("exercises", exercises);
                }
            }
            case "plan_create", "plan_update", "plan_copy" -> {
                putText(projected, "name", data.get("name"), 80);
                putText(projected, "notes", data.get("notes"), 120);
                var exercises = data.path("exercises");
                if (exercises.isArray()) {
                    projected.put("exerciseCount", exercises.size());
                    var names = collectLocalizedExerciseNames(exercises, "exerciseId", "name", localizedExerciseNames, 6, 80);
                    if (!names.isEmpty()) {
                        projected.put("exercises", names);
                    }
                }
            }
            case "weekly_schedule_get", "weekly_schedule_update" -> {
                var exists = data.get("exists");
                if (exists != null && exists.isBoolean()) {
                    projected.put("exists", exists.asBoolean());
                }
                putText(projected, "name", data.get("name"), 80);
                putInt(projected, "plannedTrainingDays", data.get("plannedTrainingDays"));
                putInt(projected, "completedTrainingDays", data.get("completedTrainingDays"));
                var planNames = collectDistinctFieldTexts(data.path("days"), "planName", 6, 80);
                if (!planNames.isEmpty()) {
                    projected.put("planNames", planNames);
                }
            }
            case "weekly_plan_apply" -> {
                var schedule = data.path("schedule");
                var createdPlans = data.path("createdPlans");
                putText(projected, "name", schedule.get("name"), 80);
                putInt(projected, "plannedTrainingDays", schedule.get("plannedTrainingDays"));
                if (createdPlans.isArray()) {
                    projected.put("createdCount", createdPlans.size());
                }
                var planNames = collectDistinctFieldTexts(createdPlans, "name", 6, 80);
                if (planNames.isEmpty()) {
                    planNames = collectDistinctFieldTexts(schedule.path("days"), "planName", 6, 80);
                }
                if (!planNames.isEmpty()) {
                    projected.put("planNames", planNames);
                }
            }
            case "workout_current" -> {
                if (data.isNull() || data.isMissingNode()) {
                    projected.put("empty", true);
                } else {
                    putText(projected, "name", data.get("name"), 80);
                    putInt(projected, "exerciseCount", data.get("exerciseCount"));
                    putText(projected, "status", data.get("status"), 40);
                }
            }
            case "workout_history" -> {
                putInt(projected, "totalElements", data.get("totalElements"));
                putInt(projected, "page", data.get("page"));
                putInt(projected, "size", data.get("size"));
                putInt(projected, "totalPages", data.get("totalPages"));
                var items = collectFieldTexts(data.path("items"), "name", 5, 80);
                if (!items.isEmpty()) {
                    projected.put("items", items);
                }
                var records = collectWorkoutRecords(data.path("items"), 5);
                if (!records.isEmpty()) {
                    projected.put("records", records);
                }
            }
            case "workout_reference" -> {
                if (data.isArray()) {
                    projected.put("count", data.size());
                    var items = collectFieldTexts(data, "name", 5, 80);
                    if (!items.isEmpty()) {
                        projected.put("items", items);
                    }
                    var records = collectWorkoutRecords(data, 5);
                    if (!records.isEmpty()) {
                        projected.put("records", records);
                    }
                }
            }
            case "workout_get" -> {
                var workout = data.path("workout");
                putText(projected, "name", workout.get("name"), 80);
                putText(projected, "status", workout.get("status"), 40);
                var pagination = data.path("pagination");
                putInt(projected, "page", pagination.get("page"));
                putInt(projected, "size", pagination.get("size"));
                putInt(projected, "totalPages", pagination.get("totalPages"));
                putInt(projected, "totalElements", pagination.get("totalElements"));
                var total = pagination.get("totalElements");
                if (total != null && total.isNumber()) {
                    projected.put("exerciseCount", total.asInt());
                } else if (workout.path("exercises").isArray()) {
                    projected.put("exerciseCount", workout.path("exercises").size());
                }
                if (workout.path("exercises").isArray()) {
                    projected.put("pageItemCount", workout.path("exercises").size());
                }
                var exercises = collectLocalizedExerciseNames(workout.path("exercises"), "exerciseId", "name", localizedExerciseNames, 6, 80);
                if (!exercises.isEmpty()) {
                    projected.put("exercises", exercises);
                }
            }
            case "workout_start", "workout_command", "workout_adjust" -> {
                var workout = "workout_adjust".equals(name) && data.has("workout") ? data.path("workout") : data;
                if (workout.isObject()) {
                    putText(projected, "name", workout.get("name"), 80);
                    putText(projected, "status", workout.get("status"), 40);
                    var exercises = workout.path("exercises");
                    if (exercises.isArray()) {
                        projected.put("exerciseCount", exercises.size());
                        if ("workout_adjust".equals(name)) {
                            var names = collectLocalizedExerciseNames(exercises, "exerciseId", "name", localizedExerciseNames, 6, 80);
                            if (!names.isEmpty()) {
                                projected.put("exercises", names);
                            }
                        }
                    }
                }
            }
            case "profile_get" -> {
                var profile = data.path("profile");
                if (profile.isObject()) {
                    var filled = new ArrayList<String>();
                    for (var field : PROFILE_FIELDS) {
                        var node = profile.get(field);
                        if (node != null && !node.isNull() && (!node.isString() || !node.asString().isBlank())) {
                            filled.add(field);
                        }
                    }
                    if (!filled.isEmpty()) {
                        projected.put("filledFields", filled);
                    }
                }
            }
            case "profile_update" -> projected.put("updated", true);
            case "memory_list" -> {
                putInt(projected, "totalElements", data.get("totalElements"));
                putInt(projected, "page", data.get("page"));
                putInt(projected, "size", data.get("size"));
                putInt(projected, "totalPages", data.get("totalPages"));
                var items = collectFieldTexts(data.path("items"), "content", 3, 60);
                if (!items.isEmpty()) {
                    projected.put("items", items);
                }
            }
            case "research_search", "research_read" -> {
                var sources = data.path("sources");
                if (sources.isArray()) {
                    projected.put("count", sources.size());
                    var titles = collectFieldTexts(sources, "title", 4, 80);
                    if (!titles.isEmpty()) {
                        projected.put("titles", titles);
                    }
                    var webSources = new ArrayList<Map<String, Object>>();
                    for (var source : sources) {
                        var item = projectWebSource(source);
                        if (item != null) {
                            webSources.add(item);
                            if (webSources.size() >= 6) {
                                break;
                            }
                        }
                    }
                    if (!webSources.isEmpty()) {
                        projected.put("sources", webSources);
                    }
                }
            }
            default -> {
                return Map.of();
            }
        }
        return projected;
    }

    private JsonNode readObject(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            var node = json.readTree(raw);
            return node != null && node.isObject() ? node : null;
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private static String textValue(JsonNode node, int maxChars) {
        if (node == null || !node.isString()) {
            return null;
        }
        var value = node.asString().strip();
        if (value.isEmpty()) {
            return null;
        }
        return clip(value, maxChars);
    }

    private static void putText(Map<String, Object> target, String key, JsonNode node, int maxChars) {
        var value = textValue(node, maxChars);
        if (value != null) {
            target.put(key, value);
        }
    }

    private static void putInt(Map<String, Object> target, String key, JsonNode node) {
        if (node != null && node.isNumber()) {
            target.put(key, node.asInt());
        }
    }

    private static List<String> collectFieldTexts(JsonNode arrayNode, String field, int limit, int maxChars) {
        if (!arrayNode.isArray()) {
            return List.of();
        }
        var result = new ArrayList<String>();
        for (var item : arrayNode) {
            var value = textValue(item.get(field), maxChars);
            if (value != null) {
                result.add(value);
                if (result.size() >= limit) {
                    break;
                }
            }
        }
        return result;
    }

    private static List<String> collectLocalizedExerciseNames(JsonNode arrayNode, String idField, String fallbackField,
                                                              Map<UUID, String> localizedNames, int limit, int maxChars) {
        if (!arrayNode.isArray()) {
            return List.of();
        }
        var result = new ArrayList<String>();
        for (var item : arrayNode) {
            var value = localizedExerciseName(item, idField, fallbackField, localizedNames, maxChars);
            if (value != null) {
                result.add(value);
                if (result.size() >= limit) {
                    break;
                }
            }
        }
        return result;
    }

    private static String localizedExerciseName(JsonNode item, String idField, String fallbackField,
                                                Map<UUID, String> localizedNames, int maxChars) {
        if (item == null || !item.isObject()) {
            return null;
        }
        var id = parseUuid(item.get(idField));
        if (id != null) {
            var localized = localizedNames.get(id);
            if (localized != null && !localized.isBlank()) {
                return clip(localized.strip(), maxChars);
            }
        }
        return textValue(item.get(fallbackField), maxChars);
    }

    private static void collectIds(JsonNode arrayNode, String idField, int limit, Set<UUID> target) {
        if (!arrayNode.isArray()) {
            return;
        }
        int seen = 0;
        for (var item : arrayNode) {
            if (!item.isObject()) {
                continue;
            }
            addUuid(target, item.get(idField));
            if (++seen >= limit) {
                break;
            }
        }
    }

    private static void addUuid(Set<UUID> target, JsonNode node) {
        var id = parseUuid(node);
        if (id != null) {
            target.add(id);
        }
    }

    private static UUID parseUuid(JsonNode node) {
        if (node == null || !node.isString()) {
            return null;
        }
        var raw = node.asString().strip();
        if (raw.isEmpty()) {
            return null;
        }
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private static List<Map<String, Object>> collectWorkoutRecords(JsonNode arrayNode, int limit) {
        if (!arrayNode.isArray()) {
            return List.of();
        }
        var result = new ArrayList<Map<String, Object>>();
        for (var item : arrayNode) {
            if (!item.isObject()) {
                continue;
            }
            var record = new LinkedHashMap<String, Object>();
            putText(record, "name", item.get("name"), 80);
            putText(record, "status", item.get("status"), 40);
            var timestamp = textValue(item.get("startedAt"), 40);
            if (timestamp == null) {
                timestamp = textValue(item.get("endedAt"), 40);
            }
            if (timestamp != null) {
                record.put("startedAt", timestamp);
            }
            putInt(record, "completedSets", item.get("completedSets"));
            putInt(record, "totalSets", item.get("totalSets"));
            if (!record.isEmpty()) {
                result.add(record);
                if (result.size() >= limit) {
                    break;
                }
            }
        }
        return result;
    }

    private static List<String> collectDistinctFieldTexts(JsonNode arrayNode, String field, int limit, int maxChars) {
        if (!arrayNode.isArray()) {
            return List.of();
        }
        var result = new LinkedHashSet<String>();
        for (var item : arrayNode) {
            var value = textValue(item.get(field), maxChars);
            if (value != null) {
                result.add(value);
                if (result.size() >= limit) {
                    break;
                }
            }
        }
        return List.copyOf(result);
    }

    private static List<String> collectDraftNames(JsonNode newPlans, int limit) {
        var result = new ArrayList<String>();
        for (var item : newPlans) {
            var value = textValue(item.path("draft").get("name"), 80);
            if (value != null) {
                result.add(value);
                if (result.size() >= limit) {
                    break;
                }
            }
        }
        return result;
    }

    private static String normalizedTextValue(JsonNode node, int maxChars) {
        if (node == null || !node.isString()) {
            return null;
        }
        var value = node.asString().replaceAll("\\s+", " ").strip();
        if (value.isEmpty()) {
            return null;
        }
        return clip(value, maxChars);
    }

    private static String safeHttpUrl(JsonNode node, int maxChars) {
        var value = textValue(node, maxChars);
        if (value == null) {
            return null;
        }
        var lower = value.toLowerCase(java.util.Locale.ROOT);
        return lower.startsWith("https://") || lower.startsWith("http://") ? value : null;
    }

    private static Map<String, Object> projectWebSource(JsonNode source) {
        if (source == null || !source.isObject()) {
            return null;
        }
        var title = textValue(source.get("title"), 120);
        var url = safeHttpUrl(source.get("url"), 500);
        if (title == null && url == null) {
            return null;
        }
        var item = new LinkedHashMap<String, Object>();
        if (title != null) {
            item.put("title", title);
        }
        if (url != null) {
            item.put("url", url);
        }
        var summary = normalizedTextValue(source.get("summary"), 180);
        if (summary == null) {
            summary = normalizedTextValue(source.get("excerpt"), 180);
        }
        if (summary == null) {
            summary = normalizedTextValue(source.get("text"), 180);
        }
        if (summary != null) {
            item.put("summary", summary);
        }
        putText(item, "author", source.get("author"), 80);
        putText(item, "publishedDate", source.get("publishedDate"), 32);
        return item;
    }

    private static String clip(String value, int maxChars) {
        return value.length() <= maxChars ? value : value.substring(0, maxChars - 1) + "…";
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
}
