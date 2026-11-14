package io.github.dayz316.ji.ai.internal.service;

import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AgentQuestionTests {
    @Test
    void recommendationIsOptionalButMustMatchAnOptionWhenProvided() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var json = JsonMapper.builder().build();
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            var question = new LinkedHashMap<String, Object>(Map.of("id", "time", "text", "本次训练多久？", "options", List.of("20分钟", "40分钟")));
            var input = Map.of("questions", List.of(question));
            var omitted = (AgentTools.AskUser) tools.decode("ask_user", json.writeValueAsString(input));
            assertNull(omitted.questions().getFirst().recommendedOption());
            question.put("recommendedOption", null);
            var noRecommendation = (AgentTools.AskUser) tools.decode("ask_user", json.writeValueAsString(input));
            assertNull(noRecommendation.questions().getFirst().recommendedOption());
            question.put("recommendedOption", "20分钟");
            var recommended = (AgentTools.AskUser) tools.decode("ask_user", json.writeValueAsString(input));
            assertEquals("20分钟", recommended.questions().getFirst().recommendedOption());
            for (var invalid : List.of("未知选项", "", " ", 20)) {
                question.put("recommendedOption", invalid);
                assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("ask_user", json.writeValueAsString(input)));
            }
            var definition = json.valueToTree(tools.definitions()).valueStream()
                .filter(d -> d.path("function").path("name").asString().equals("ask_user")).findFirst().orElseThrow();
            var required = definition.path("function").path("parameters").path("properties").path("questions").path("items").path("required");
            assertFalse(required.valueStream().anyMatch(field -> field.asString().equals("recommendedOption")));
            var description = definition.path("function").path("description").asString();
            assertTrue(description.contains("字段名是 text，不是 question"));
            assertTrue(description.contains("\"text\":\"本次训练多久？\""));
            var wrongField = Map.of("id", "time", "question", "本次训练多久？", "options", List.of("20分钟", "40分钟"));
            assertThrows(AgentTools.InvalidArguments.class,
                () -> tools.decode("ask_user", json.writeValueAsString(Map.of("questions", List.of(wrongField)))));
        }
    }
}
