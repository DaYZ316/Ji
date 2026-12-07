package io.github.dayz316.ji.ai.internal.service;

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
}
