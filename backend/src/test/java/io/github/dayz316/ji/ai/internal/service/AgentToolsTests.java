package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.nutrition.api.NutritionAgentAccess;
import io.github.dayz316.ji.nutrition.api.NutritionModels;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseModels;
import io.github.dayz316.ji.training.api.TrainingAdjustments;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AgentToolsTests {
    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void planWriteValidatesExercisesAndAllowsAdditionalProperties() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var arguments = new LinkedHashMap<String, Object>();
            arguments.put("version", 0);
            arguments.put("extraField", "ignored");
            arguments.put("draft", Map.of("name", "背部训练", "exercises", List.of(Map.of(
                "exerciseId", UUID.randomUUID(), "recordType", "WEIGHT_REPS", "restSeconds", 120,
                "sets", List.of(Map.of("values", Map.of("reps", 10, "weight", 50)))))));
            assertInstanceOf(AgentTools.PlanWrite.class, tools.decode("plan_create", json.writeValueAsString(arguments)));

            var emptyDraft = Map.of("version", 0, "draft", Map.of("name", "背部训练", "exercises", List.of()));
            var failure = assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("plan_create", json.writeValueAsString(emptyDraft)));
            assertEquals("AI_TOOL_ARGUMENTS_INVALID", failure.code);
            assertTrue(failure.errors.stream().anyMatch(e -> e.startsWith("draft.exercises:")));

            var definitions = json.valueToTree(tools.definitions());
            var plan = java.util.stream.StreamSupport.stream(definitions.spliterator(), false)
                .filter(d -> d.path("function").path("name").asString().equals("plan_create")).findFirst().orElseThrow()
                .path("function").path("parameters").path("properties");
            assertEquals(50, plan.path("draft").path("properties").path("exercises").path("maxItems").asInt());
        }
    }

    @Test
    void decodingErrorsIdentifyTheFieldWithoutEchoingArgumentValues() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var failure = assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("navigate", "{\"page\":\"private-input\"}"));
            assertTrue(failure.errors.getFirst().startsWith("page:"));
            assertFalse(failure.errors.toString().contains("private-input"));
            assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("profile_get", "{broken"));
        }
    }

    @Test
    void planNavigationReturnsDestinationTargetLabelAndResourceId() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            UUID user = UUID.randomUUID();
            UUID planId = UUID.randomUUID();
            var training = mock(TrainingAgentAccess.class);
            when(training.plan(user, planId)).thenReturn(new TrainingModels.Plan(planId, "上肢训练", "", 1L, Instant.now(), List.of()));
            var tools = new AgentTools(null, training, null, null, null, null, null, factory.getValidator(), json);
            var ctx = new AgentModels.Context(user, UUID.randomUUID(), UUID.randomUUID(), false);
            var result = assertInstanceOf(Map.class, tools.read(ctx, "navigate", new AgentTools.Navigation(AgentTools.Destination.PLAN, planId, "查看上肢计划")));
            assertEquals("/training/plans/" + planId + "/read", result.get("destination"));
            assertEquals("PLAN", result.get("target"));
            assertEquals("查看上肢计划", result.get("label"));
            assertEquals(planId.toString(), result.get("resourceId"));
        }
    }

    @Test
    void planGetAndWorkoutGetCompactExerciseSnapshotsAndDefaultSizeTen() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            UUID user = UUID.randomUUID();
            UUID planId = UUID.randomUUID();
            UUID workoutId = UUID.randomUUID();
            var training = mock(TrainingAgentAccess.class);

            var credit = new ExerciseModels.Credit("free-exercise-db", "https://example.com", "author", "Unlicense", "https://unlicense.org/", "changes");
            var media = List.of(new ExerciseModels.Media("/media/0.webp", "step 1", credit));
            var translations = Map.of("en", new ExerciseModels.Translation("Bench Press", "Long English instructions...", "Tips", "Mistakes"));
            var snapshot = new ExerciseModels.Detail(
                UUID.randomUUID(), "杠铃卧推", "Bench Press", ExerciseModels.Origin.SYSTEM, ExerciseModels.Status.ACTIVE,
                List.of("Bench Press"), List.of(ExerciseModels.Muscle.CHEST), List.of(ExerciseModels.Muscle.TRICEPS),
                List.of(ExerciseModels.Equipment.BARBELL), ExerciseModels.Category.STRENGTH, ExerciseModels.RecordType.WEIGHT_REPS,
                "Very long instructions repeated for every exercise...", "Keep shoulder blades retracted", "Do not bounce",
                false, credit, media, Instant.now(), "free-exercise-db", "Bench_Press", "BEGINNER", translations, credit, null
            );
            var target = new TrainingModels.Target(new TrainingModels.Values(8, new java.math.BigDecimal("40"), null, null), 120);

            var planItems = java.util.stream.IntStream.range(0, 5)
                .mapToObj(i -> new TrainingModels.PlanItem(
                    UUID.randomUUID(), UUID.randomUUID(), "动作 " + i, ExerciseModels.RecordType.WEIGHT_REPS,
                    90, "notes " + i, snapshot, List.of(target)))
                .toList();
            when(training.plan(user, planId)).thenReturn(new TrainingModels.Plan(planId, "背部训练", "计划备注", 1L, Instant.now(), planItems));

            var workoutItems = java.util.stream.IntStream.range(0, 5)
                .mapToObj(i -> new TrainingModels.WorkoutItem(
                    UUID.randomUUID(), UUID.randomUUID(), "动作 " + i, ExerciseModels.RecordType.WEIGHT_REPS,
                    90, "notes " + i, snapshot, List.of(new TrainingModels.SetView(
                        UUID.randomUUID(), 1, TrainingModels.SetStatus.COMPLETED,
                        target.values(), target.values(), 90, Instant.now(), Instant.now()))))
                .toList();
            when(training.session(user, workoutId)).thenReturn(new TrainingModels.Session(
                workoutId, planId, "背部训练", "训练备注", TrainingModels.WorkoutStatus.COMPLETED, 3L,
                Instant.now(), Instant.now(), Instant.now(), workoutItems, List.of(), List.of()));

            var tools = new AgentTools(null, training, null, null, null, null, null, factory.getValidator(), json);
            var ctx = new AgentModels.Context(user, UUID.randomUUID(), UUID.randomUUID(), false);

            var planArgs = (AgentTools.DetailPage) tools.decode("plan_get", json.writeValueAsString(Map.of("id", planId)));
            var planJson = json.valueToTree(tools.read(ctx, "plan_get", planArgs));
            assertEquals(1, planJson.path("pagination").path("totalPages").asInt());
            assertEquals(5, planJson.path("plan").path("exercises").size());
            var planFirst = planJson.path("plan").path("exercises").get(0);
            assertEquals("动作 0", planFirst.path("name").asString());
            assertFalse(planFirst.path("snapshot").has("instructions"));
            assertFalse(planFirst.path("snapshot").has("media"));
            assertFalse(planFirst.path("snapshot").has("translations"));
            assertFalse(planFirst.path("snapshot").has("credit"));
            assertEquals("CHEST", planFirst.path("snapshot").path("primaryMuscles").get(0).asString());
            assertEquals("BARBELL", planFirst.path("snapshot").path("equipment").get(0).asString());

            var workoutArgs = (AgentTools.DetailPage) tools.decode("workout_get", json.writeValueAsString(Map.of("id", workoutId, "page", 0, "size", 20)));
            var workoutJson = json.valueToTree(tools.read(ctx, "workout_get", workoutArgs));
            assertEquals(1, workoutJson.path("pagination").path("totalPages").asInt());
            assertEquals(5, workoutJson.path("workout").path("exercises").size());
            var workoutFirst = workoutJson.path("workout").path("exercises").get(0);
            assertFalse(workoutFirst.path("snapshot").has("instructions"));
            assertFalse(workoutFirst.path("snapshot").has("media"));
            assertFalse(workoutFirst.path("snapshot").has("translations"));
            assertEquals("STRENGTH", workoutFirst.path("snapshot").path("category").asString());
        }
    }

    @Test
    void permissionCatalogFiltersDisabledToolsAndRejectsUnknownOrAlwaysEnabledIds() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var catalog = tools.permissionCatalog();
            assertEquals(8, catalog.size());
            var allCatalogIds = catalog.stream().flatMap(g -> g.items().stream()).map(AgentModels.PermissionItem::id).toList();
            assertTrue(allCatalogIds.contains("nutrition_daily"));
            assertTrue(allCatalogIds.contains("weight_trend_get"));
            assertFalse(allCatalogIds.contains("navigate"));

            var normalized = tools.normalizeDisabledTools(List.of("nutrition_meal_create", "nutrition_daily", "nutrition_daily"));
            assertEquals(List.of("nutrition_daily", "nutrition_meal_create"), normalized);

            assertThrows(ApiProblem.class, () -> tools.normalizeDisabledTools(List.of("unknown_tool")));
            assertThrows(ApiProblem.class, () -> tools.normalizeDisabledTools(List.of("navigate")));

            var disabled = Set.of("nutrition_daily", "nutrition_meal_create");
            assertFalse(tools.isAllowed("nutrition_daily", disabled));
            assertFalse(tools.isAllowed("nutrition_meal_create", disabled));
            assertTrue(tools.isAllowed("nutrition_profile_get", disabled));
            assertTrue(tools.isAllowed("navigate", disabled));

            var definitions = json.valueToTree(tools.definitions(disabled));
            var exposedNames = java.util.stream.StreamSupport.stream(definitions.spliterator(), false)
                .map(d -> d.path("function").path("name").asString())
                .toList();
            assertFalse(exposedNames.contains("nutrition_daily"));
            assertFalse(exposedNames.contains("nutrition_meal_create"));
            assertTrue(exposedNames.contains("nutrition_profile_get"));
            assertTrue(exposedNames.contains("navigate"));
        }
    }

    @Test
    void nutritionDailyAndMealCreateDelegateToNutritionAgentAccess() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            UUID user = UUID.randomUUID();
            UUID op = UUID.randomUUID();
            var nutrition = mock(NutritionAgentAccess.class);
            var date = LocalDate.of(2026, 12, 10);
            var expectedDaily = new NutritionModels.DailyView(
                date, "Asia/Shanghai", NutritionModels.Targets.zero(), NutritionModels.TrainingBonus.none(),
                NutritionModels.Targets.zero(), NutritionModels.Targets.zero(), NutritionModels.Targets.zero(),
                List.of(), null, null, null);
            when(nutrition.daily(user, date, "Asia/Shanghai")).thenReturn(expectedDaily);

            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json, null, nutrition, null);
            var ctx = new AgentModels.Context(user, UUID.randomUUID(), op, false, "Asia/Shanghai");

            var dailyArg = tools.decode("nutrition_daily", "{\"date\":\"2026-12-10\"}");
            assertSame(expectedDaily, tools.read(ctx, "nutrition_daily", dailyArg));
            verify(nutrition).daily(user, date, "Asia/Shanghai");

            var mealPayload = Map.of(
                "mealDate", "2026-12-10",
                "mealType", "LUNCH",
                "title", "鸡胸肉糙米饭",
                "version", 0,
                "items", List.of(Map.of(
                    "name", "鸡胸肉",
                    "caloriesKcal", new BigDecimal("220"),
                    "proteinG", new BigDecimal("42"),
                    "carbsG", BigDecimal.ZERO,
                    "fatG", new BigDecimal("5")))
            );
            var mealArg = tools.decode("nutrition_meal_create", json.writeValueAsString(mealPayload));
            var createdMeal = new NutritionModels.MealView(
                UUID.randomUUID(), date, NutritionModels.MealType.LUNCH, "鸡胸肉糙米饭",
                NutritionModels.OilLevel.NORMAL, NutritionModels.MealEntrySource.AI_TEXT,
                NutritionModels.NutritionConfidence.MEDIUM, null, null, null,
                new NutritionModels.Targets(220, new BigDecimal("42"), BigDecimal.ZERO, new BigDecimal("5")),
                null, Instant.now(), 1L, List.of());
            when(nutrition.createMeal(eq(user), any(NutritionModels.MealInput.class))).thenReturn(createdMeal);

            assertSame(createdMeal, tools.execute(ctx, "nutrition_meal_create", mealArg, op, Instant.now()));
            verify(nutrition).createMeal(eq(user), any(NutritionModels.MealInput.class));
        }
    }

    @Test
    void workoutAdjustDecodesPatchDelegatesToApplyPatchAndReturnsSkippedSets() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            UUID user = UUID.randomUUID();
            UUID workoutId = UUID.randomUUID();
            UUID weId = UUID.randomUUID();
            UUID s1 = UUID.randomUUID();
            UUID s2 = UUID.randomUUID();
            UUID exId = UUID.randomUUID();
            UUID op = UUID.randomUUID();
            var adjustments = mock(TrainingAdjustments.class);
            var tools = new AgentTools(null, null, null, adjustments, null, null, null, factory.getValidator(), json);
            var ctx = new AgentModels.Context(user, UUID.randomUUID(), op, false, "Asia/Shanghai");

            var payload = Map.of(
                "id", workoutId,
                "updates", List.of(Map.of(
                    "workoutExerciseId", weId,
                    "notes", "只用 20kg 和 25kg 哑铃",
                    "restSeconds", 120,
                    "setUpdates", List.of(
                        Map.of("setId", s1, "values", Map.of("reps", 6, "weight", 25)),
                        Map.of("setId", s2, "values", Map.of("reps", 10, "weight", 20))))));
            var arg = tools.decode("workout_adjust", json.writeValueAsString(payload));
            var adjustArg = assertInstanceOf(AgentTools.Adjust.class, arg);
            assertEquals(workoutId, adjustArg.id());
            assertEquals(1, adjustArg.updates().size());

            var session = new TrainingModels.Session(
                workoutId, UUID.randomUUID(), "肩部力量", "", TrainingModels.WorkoutStatus.IN_PROGRESS, 6L,
                Instant.now(), null, Instant.now(),
                List.of(new TrainingModels.WorkoutItem(
                    weId, exId, "哑铃肩上推举", ExerciseModels.RecordType.WEIGHT_REPS, 120, "只用 20kg 和 25kg 哑铃",
                    null, List.of())),
                List.of(), List.of());
            var skipped = List.of(new TrainingAdjustments.SkippedSet(
                weId, s1, TrainingModels.SetStatus.RUNNING, "该组已开始或已完成，已原样保留"));
            when(adjustments.applyPatch(eq(user), eq(workoutId), eq(op), any(Instant.class), any(TrainingAdjustments.Patch.class)))
                .thenReturn(new TrainingAdjustments.PatchResult(session, skipped));

            var res = assertInstanceOf(Map.class, tools.execute(ctx, "workout_adjust", arg, op, Instant.now()));
            var tree = json.valueToTree(res);
            assertEquals("肩部力量", tree.path("workout").path("name").asString());
            assertEquals(1, tree.path("skippedSets").size());
            assertEquals("RUNNING", tree.path("skippedSets").get(0).path("status").asString());
        }
    }

    @Test
    void workoutCommandForwardsSetTypeRpeAndEnrichesVersionConflictDetail() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            UUID user = UUID.randomUUID();
            UUID workoutId = UUID.randomUUID();
            UUID setId = UUID.randomUUID();
            UUID op = UUID.randomUUID();
            var training = mock(TrainingAgentAccess.class);
            var tools = new AgentTools(null, training, null, null, null, null, null, factory.getValidator(), json);
            var ctx = new AgentModels.Context(user, UUID.randomUUID(), op, false, "Asia/Shanghai");

            var setRpePayload = Map.of(
                "id", workoutId,
                "version", 4,
                "action", "SET_RPE",
                "setId", setId,
                "rpe", new BigDecimal("8.5"));
            var arg = tools.decode("workout_command", json.writeValueAsString(setRpePayload));
            var cmd = assertInstanceOf(AgentTools.WorkoutWrite.class, arg);
            assertEquals(new BigDecimal("8.5"), cmd.rpe());

            when(training.command(eq(user), eq(workoutId), any(TrainingModels.Command.class)))
                .thenThrow(new ApiProblem(409, "TRAINING_VERSION_CONFLICT", "problem.trainingVersionConflict"));
            when(training.session(user, workoutId)).thenReturn(new TrainingModels.Session(
                workoutId, UUID.randomUUID(), "肩部力量", "", TrainingModels.WorkoutStatus.IN_PROGRESS, 14L,
                Instant.now(), null, Instant.now(), List.of(), List.of(), List.of()));

            var ex = assertThrows(ApiProblem.class, () -> tools.execute(ctx, "workout_command", arg, op, Instant.now()));
            assertEquals("TRAINING_VERSION_CONFLICT", ex.code);
            assertNotNull(ex.detail);
            assertTrue(ex.detail.contains("version=14"));
        }
    }

    @Test
    void trainingNamingPromptsAndToolsForbidTransientStatusLabels() {
        assertTrue(AgentRuntime.SYSTEM.contains("已完成"));
        assertTrue(AgentRuntime.SYSTEM.contains("今天"));
        assertTrue(AiInlinePrompts.PROGRAM_DRAFT.contains("已完成"));
        assertTrue(AiInlinePrompts.PROGRAM_DRAFT.contains("今天"));
        assertTrue(PlanningPrompts.PROPOSE.contains("已完成"));
        assertTrue(PlanningPrompts.PROPOSE.contains("今天"));

        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var definitions = json.valueToTree(tools.definitions());
            for (var name : List.of("plan_create", "plan_update", "weekly_plan_apply", "weekly_schedule_update")) {
                var description = java.util.stream.StreamSupport.stream(definitions.spliterator(), false)
                    .filter(d -> name.equals(d.path("function").path("name").asString()))
                    .findFirst()
                    .orElseThrow()
                    .path("function")
                    .path("description")
                    .asString();
                assertTrue(description.contains("已完成"), name + " description should forbid transient status");
                assertTrue(description.contains("今天"), name + " description should forbid relative day labels");
            }
        }
    }

    @Test
    void reusableTemplateNotesPromptsAndSchemasEnforceLongTermBoundary() {
        assertFalse(AgentRuntime.SYSTEM.contains("写在备注（notes）"));
        assertFalse(PlanningPrompts.PROPOSE.contains("临时说明请写入 notes"));

        assertTrue(AgentRuntime.SYSTEM.contains("可长期复用"));
        assertTrue(AgentRuntime.SYSTEM.contains("第一人称"));
        assertTrue(AgentRuntime.SYSTEM.contains("回复正文"));

        for (boolean english : List.of(false, true)) {
            String planPrompt = AiEditPrompts.systemPrompt(AiEditModels.EditTargetType.TRAINING_PLAN, english);
            assertTrue(planPrompt.contains("Notes rule:"));
            assertTrue(planPrompt.contains("summary"));
            assertTrue(planPrompt.contains("reusable"));

            String schedulePrompt = AiEditPrompts.systemPrompt(AiEditModels.EditTargetType.WEEKLY_SCHEDULE, english);
            assertTrue(schedulePrompt.contains("Notes rule:"));
            assertTrue(schedulePrompt.contains("summary"));
            assertTrue(schedulePrompt.contains("reusable"));
        }

        assertTrue(AiInlinePrompts.PROGRAM_DRAFT.contains("可长期复用"));
        assertTrue(AiInlinePrompts.PROGRAM_DRAFT.contains("rationale"));
        assertTrue(PlanningPrompts.PROPOSE.contains("长期可复用"));
        assertTrue(PlanningPrompts.PROPOSE.contains("rationale"));

        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var definitions = json.valueToTree(tools.definitions());
            var byName = new java.util.HashMap<String, tools.jackson.databind.JsonNode>();
            for (var d : definitions) {
                byName.put(d.path("function").path("name").asString(), d.path("function"));
            }

            for (var name : List.of("plan_create", "plan_update", "weekly_plan_apply", "weekly_schedule_update")) {
                var description = byName.get(name).path("description").asString();
                assertTrue(description.contains("notes"), name + " description should describe notes");
                assertTrue(description.contains("长期"), name + " description should enforce long-term notes");
            }

            var planProps = byName.get("plan_create").path("parameters").path("properties").path("draft").path("properties");
            assertTrue(planProps.path("notes").path("description").asString().contains("长期"));
            assertFalse(planProps.path("exercises").path("items").path("properties").path("notes").path("description").asString().isBlank());

            var weeklyPlanProps = byName.get("weekly_plan_apply").path("parameters").path("properties");
            assertTrue(weeklyPlanProps.path("notes").path("description").asString().contains("长期"));
            assertTrue(weeklyPlanProps.path("days").path("items").path("properties").path("notes").path("description").asString().contains("长期"));
            assertTrue(weeklyPlanProps.path("newPlans").path("items").path("properties").path("draft").path("properties").path("notes").path("description").asString().contains("长期"));

            var scheduleProps = byName.get("weekly_schedule_update").path("parameters").path("properties");
            assertTrue(scheduleProps.path("notes").path("description").asString().contains("长期"));
            assertTrue(scheduleProps.path("days").path("items").path("properties").path("notes").path("description").asString().contains("长期"));
        }
    }
}
