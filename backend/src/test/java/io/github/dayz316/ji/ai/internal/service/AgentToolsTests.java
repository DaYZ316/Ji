package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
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
}
