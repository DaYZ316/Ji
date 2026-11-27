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
    void questionsRequireChoicesAndARealRecommendationWithoutInventingAnAnswer() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var question = Map.of("id", "time", "text", "这次训练多久？", "options", List.of("20分钟", "40分钟"), "recommendedOption", "20分钟");
            var input = Map.of("questions", List.of(question));
            var decoded = assertInstanceOf(AgentTools.AskUser.class, tools.decode("ask_user", json.writeValueAsString(input)));
            assertFalse(tools.write("ask_user"));
            assertEquals(decoded, tools.read(new AgentModels.Context(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), List.of()), "ask_user", decoded));
            var invalid = new LinkedHashMap<String, Object>(question);
            invalid.put("recommendedOption", "60分钟");
            assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("ask_user", json.writeValueAsString(Map.of("questions", List.of(invalid)))));
            invalid.put("recommendedOption", "20分钟");
            invalid.put("options", List.of("20分钟"));
            assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("ask_user", json.writeValueAsString(Map.of("questions", List.of(invalid)))));
            assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("ask_user", json.writeValueAsString(Map.of("questions", List.of(question, question)))));
            assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("ask_user", "{\"questions\":[]}"));
        }
    }

    @Test
    void extraPlanningFactReturnsTheNestedFieldAndAdvertisesTheActualContract() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var facts = new LinkedHashMap<String, Object>();
            for (var key : List.of("goal", "experience", "time", "equipment", "limitations", "load", "focus"))
                facts.put(key, Map.of("value", "已明确", "evidence", "用户原文"));
            var arguments = new LinkedHashMap<String, Object>();
            arguments.put("version", 0);
            arguments.put("draft", Map.of("name", "背部训练", "exercises", List.of(Map.of(
                "exerciseId", UUID.randomUUID(), "recordType", "WEIGHT_REPS", "restSeconds", 120,
                "sets", List.of(Map.of("values", Map.of("reps", 10, "weight", 50)))))));
            arguments.put("conditions", Map.of("facts", facts, "questions", List.of(), "muscles", List.of("BACK"), "equipment", List.of("CABLE"), "exerciseNames", List.of()));
            var failure = assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("plan_create", json.writeValueAsString(arguments)));
            assertEquals("AI_TOOL_ARGUMENTS_INVALID", failure.code);
            assertTrue(failure.errors.stream().anyMatch(e -> e.startsWith("conditions.facts:")));

            var definitions = json.valueToTree(tools.definitions());
            var plan = java.util.stream.StreamSupport.stream(definitions.spliterator(), false)
                .filter(d -> d.path("function").path("name").asString().equals("plan_create")).findFirst().orElseThrow()
                .path("function").path("parameters").path("properties");
            var contract = plan.path("conditions").path("properties").path("facts");
            assertEquals(6, contract.path("maxProperties").asInt());
            assertFalse(contract.path("additionalProperties").asBoolean());
            assertTrue(contract.path("properties").has("load"));
            assertFalse(contract.path("properties").has("focus"));
            assertEquals(50, plan.path("draft").path("properties").path("exercises").path("maxItems").asInt());
            facts.remove("focus");
            assertInstanceOf(AgentTools.PlanWrite.class, tools.decode("plan_create", json.writeValueAsString(arguments)));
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
    void planNavigationTargetsThePlanReadingPage() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            UUID user = UUID.randomUUID();
            UUID planId = UUID.randomUUID();
            var training = mock(TrainingAgentAccess.class);
            when(training.plan(user, planId)).thenReturn(new TrainingModels.Plan(planId, "上肢训练", "", 1L, Instant.now(), List.of()));
            var tools = new AgentTools(null, training, null, null, null, null, null, factory.getValidator(), json);
            var ctx = new AgentModels.Context(user, UUID.randomUUID(), UUID.randomUUID(), List.of());
            var result = tools.read(ctx, "navigate", new AgentTools.Navigation(AgentTools.Destination.PLAN, planId));
            assertEquals("/training/plans/" + planId + "/read", result);
        }
    }
}
