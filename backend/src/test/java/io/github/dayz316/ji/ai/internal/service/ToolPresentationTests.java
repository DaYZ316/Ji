package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ToolPresentationTests {
    private final JsonMapper json = JsonMapper.builder().build();
    private final ToolPresentation presentation = new ToolPresentation(json);

    @Test
    void projectsSafeExerciseSearchArgumentsAndResultWithoutIds() {
        String args = json.writeValueAsString(Map.of(
            "query", "卧推",
            "muscle", "CHEST",
            "view", "ALL",
            "page", 0,
            "size", 10));
        @SuppressWarnings("unchecked")
        var projectedArgs = (Map<String, Object>) presentation.arguments("exercise_search", AgentModels.SUCCEEDED, args);
        assertEquals("卧推", projectedArgs.get("query"));
        assertEquals("CHEST", projectedArgs.get("muscle"));
        assertFalse(projectedArgs.containsKey("view"));

        String rawResult = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "totalElements", 8,
                "items", List.of(
                    Map.of("id", UUID.randomUUID().toString(), "name", "平板杠铃卧推"),
                    Map.of("id", UUID.randomUUID().toString(), "name", "上斜哑铃卧推")))));
        @SuppressWarnings("unchecked")
        var projectedResult = (Map<String, Object>) presentation.result("exercise_search", AgentModels.SUCCEEDED, false, rawResult);
        assertEquals("SUCCEEDED", projectedResult.get("status"));
        @SuppressWarnings("unchecked")
        var data = (Map<String, Object>) projectedResult.get("data");
        assertEquals(8, data.get("totalElements"));
        assertEquals(List.of("平板杠铃卧推", "上斜哑铃卧推"), data.get("items"));
    }

    @Test
    void projectsPlanCreateAndWeeklyPlanApplySummaries() {
        String planArgs = json.writeValueAsString(Map.of(
            "version", 0,
            "draft", Map.of(
                "name", "胸背超级组",
                "notes", "控制离心节奏",
                "exercises", List.of(Map.of("exerciseId", UUID.randomUUID().toString()), Map.of("exerciseId", UUID.randomUUID().toString())))));
        @SuppressWarnings("unchecked")
        var projectedArgs = (Map<String, Object>) presentation.arguments("plan_create", AgentModels.NEW, planArgs);
        assertEquals("胸背超级组", projectedArgs.get("name"));
        assertEquals(2, projectedArgs.get("exerciseCount"));

        String planResult = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "id", UUID.randomUUID().toString(),
                "name", "胸背超级组",
                "exercises", List.of(Map.of("name", "杠铃卧推"), Map.of("name", "引体向上")))));
        @SuppressWarnings("unchecked")
        var projectedResult = (Map<String, Object>) presentation.result("plan_create", AgentModels.SUCCEEDED, true, planResult);
        @SuppressWarnings("unchecked")
        var data = (Map<String, Object>) projectedResult.get("data");
        assertEquals("胸背超级组", data.get("name"));
        assertEquals(2, data.get("exerciseCount"));
        assertEquals(List.of("杠铃卧推", "引体向上"), data.get("exercises"));
        assertFalse(data.containsKey("id"));

        String weeklyResult = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "schedule", Map.of("name", "四天分化", "plannedTrainingDays", 4),
                "createdPlans", List.of(Map.of("name", "推日"), Map.of("name", "拉日")))));
        @SuppressWarnings("unchecked")
        var weeklyProjected = (Map<String, Object>) presentation.result("weekly_plan_apply", AgentModels.SUCCEEDED, true, weeklyResult);
        @SuppressWarnings("unchecked")
        var weeklyData = (Map<String, Object>) weeklyProjected.get("data");
        assertEquals("四天分化", weeklyData.get("name"));
        assertEquals(4, weeklyData.get("plannedTrainingDays"));
        assertEquals(List.of("推日", "拉日"), weeklyData.get("planNames"));
    }

    @Test
    void preservesResearchAdviceNavigateFailuresAndHandlesMalformedJson() {
        String adviceRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "claims", List.of(Map.of(
                    "claim", "每周 10–20 组适合增肌",
                    "applicability", "健康成人",
                    "limitations", "需循序渐进",
                    "sources", List.of(Map.of("id", "s1", "title", "ACSM 2009", "url", "https://example.com")))))));
        @SuppressWarnings("unchecked")
        var advice = (Map<String, Object>) presentation.result("research_advice", AgentModels.SUCCEEDED, false, adviceRaw);
        assertEquals("SUCCEEDED", advice.get("status"));
        assertNotNull(advice.get("data"));

        String failedRaw = json.writeValueAsString(Map.of("status", "ERROR", "code", "AI_TOOL_ARGUMENTS_INVALID", "message", "动作不存在"));
        @SuppressWarnings("unchecked")
        var failed = (Map<String, Object>) presentation.result("plan_create", AgentModels.FAILED, true, failedRaw);
        assertEquals("FAILED", failed.get("status"));
        assertEquals("动作不存在", failed.get("message"));

        assertNull(presentation.arguments("exercise_search", AgentModels.NEW, "{bad json"));
        assertEquals(Map.of("status", "SUCCEEDED"), presentation.result("exercise_search", AgentModels.SUCCEEDED, false, "{bad json"));
    }
}
