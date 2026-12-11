package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashSet;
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

    @Test
    void projectsResearchSearchAndReadWebSourcesSafely() {
        String searchRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "sources", List.of(
                    Map.of(
                        "title", "ACSM Progression Models",
                        "url", "https://pubmed.ncbi.nlm.nih.gov/19204579/",
                        "summary", "Moderate   loads\n promote hypertrophy across\ttrained adults."),
                    Map.of(
                        "title", "Unsafe Link",
                        "url", "javascript:alert(1)",
                        "text", "Ignored script URL but keeps normalized   text")))));
        @SuppressWarnings("unchecked")
        var search = (Map<String, Object>) presentation.result("research_search", AgentModels.SUCCEEDED, false, searchRaw);
        @SuppressWarnings("unchecked")
        var searchData = (Map<String, Object>) search.get("data");
        assertEquals(2, searchData.get("count"));
        @SuppressWarnings("unchecked")
        var sources = (List<Map<String, Object>>) searchData.get("sources");
        assertEquals(2, sources.size());
        assertEquals("https://pubmed.ncbi.nlm.nih.gov/19204579/", sources.get(0).get("url"));
        assertEquals("Moderate loads promote hypertrophy across trained adults.", sources.get(0).get("summary"));
        assertFalse(sources.get(1).containsKey("url"));
        assertEquals("Ignored script URL but keeps normalized text", sources.get(1).get("summary"));

        String readRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "sources", List.of(
                    Map.of(
                        "title", "Strength and Hypertrophy Review",
                        "url", "https://journals.lww.com/nsca-jscr/article",
                        "author", "Currier BS et al.",
                        "publishedDate", "2023-07-06",
                        "text", "All resistance training prescriptions improved outcomes.")))));
        @SuppressWarnings("unchecked")
        var read = (Map<String, Object>) presentation.result("research_read", AgentModels.SUCCEEDED, false, readRaw);
        @SuppressWarnings("unchecked")
        var readData = (Map<String, Object>) read.get("data");
        @SuppressWarnings("unchecked")
        var readSources = (List<Map<String, Object>>) readData.get("sources");
        assertEquals("Currier BS et al.", readSources.get(0).get("author"));
        assertEquals("2023-07-06", readSources.get(0).get("publishedDate"));
        assertEquals("All resistance training prescriptions improved outcomes.", readSources.get(0).get("summary"));
    }

    @Test
    void projectsWorkoutHistoryRecordsPagedDetailsAndTruncationFlag() {
        String historyRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "page", 0,
                "size", 5,
                "totalElements", 15,
                "totalPages", 3,
                "items", List.of(
                    Map.of(
                        "id", UUID.randomUUID().toString(),
                        "name", "背部训练 · 50 分钟",
                        "status", "COMPLETED",
                        "startedAt", "2026-12-08T10:28:40Z",
                        "completedSets", 13,
                        "totalSets", 17),
                    Map.of(
                        "id", UUID.randomUUID().toString(),
                        "name", "背部训练 · 50 分钟",
                        "status", "ABANDONED",
                        "startedAt", "2026-12-07T08:36:00Z",
                        "completedSets", 0,
                        "totalSets", 17)))));
        @SuppressWarnings("unchecked")
        var history = (Map<String, Object>) presentation.result("workout_history", AgentModels.SUCCEEDED, false, historyRaw);
        @SuppressWarnings("unchecked")
        var historyData = (Map<String, Object>) history.get("data");
        assertEquals(0, historyData.get("page"));
        assertEquals(5, historyData.get("size"));
        assertEquals(3, historyData.get("totalPages"));
        @SuppressWarnings("unchecked")
        var records = (List<Map<String, Object>>) historyData.get("records");
        assertEquals(2, records.size());
        assertEquals("COMPLETED", records.get(0).get("status"));
        assertEquals("2026-12-08T10:28:40Z", records.get(0).get("startedAt"));
        assertEquals(13, records.get(0).get("completedSets"));
        assertEquals("ABANDONED", records.get(1).get("status"));

        String detailArgs = json.writeValueAsString(Map.of("id", UUID.randomUUID().toString(), "page", 1, "size", 3));
        @SuppressWarnings("unchecked")
        var projectedArgs = (Map<String, Object>) presentation.arguments("plan_get", AgentModels.SUCCEEDED, detailArgs);
        assertEquals(1, projectedArgs.get("page"));
        assertEquals(3, projectedArgs.get("size"));

        String detailRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "workout", Map.of(
                    "name", "背部训练",
                    "status", "COMPLETED",
                    "exercises", List.of(Map.of("name", "直臂下拉"), Map.of("name", "面拉"))),
                "pagination", Map.of("page", 1, "size", 3, "totalElements", 5, "totalPages", 2))));
        @SuppressWarnings("unchecked")
        var detail = (Map<String, Object>) presentation.result("workout_get", AgentModels.SUCCEEDED, false, detailRaw);
        @SuppressWarnings("unchecked")
        var detailData = (Map<String, Object>) detail.get("data");
        assertEquals(1, detailData.get("page"));
        assertEquals(3, detailData.get("size"));
        assertEquals(2, detailData.get("totalPages"));
        assertEquals(2, detailData.get("pageItemCount"));
        assertEquals(5, detailData.get("exerciseCount"));
        assertFalse(detailData.containsKey("truncated"));

        String oversizedRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "workout", Map.of(
                    "name", "背部训练",
                    "notes", "x".repeat(AgentRuntime.MAX_TOOL_RESULT_CHARS),
                    "exercises", List.of(Map.of("name", "辅助引体"))),
                "pagination", Map.of("page", 0, "size", 10, "totalElements", 5, "totalPages", 1))));
        @SuppressWarnings("unchecked")
        var oversized = (Map<String, Object>) presentation.result("workout_get", AgentModels.SUCCEEDED, false, oversizedRaw);
        @SuppressWarnings("unchecked")
        var oversizedData = (Map<String, Object>) oversized.get("data");
        assertEquals(Boolean.TRUE, oversizedData.get("truncated"));
    }

    @Test
    void collectsAndAppliesLocalizedOfficialExerciseNamesAcrossTools() {
        UUID official1 = UUID.randomUUID();
        UUID official2 = UUID.randomUUID();
        UUID customId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();

        String planGetRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "plan", Map.of(
                    "name", "健身房有氧 + 核心",
                    "exercises", List.of(
                        Map.of("exerciseId", official1.toString(), "name", "Dead Bug"),
                        Map.of("exerciseId", customId.toString(), "name", "自定义拉伸"))),
                "pagination", Map.of("page", 0, "size", 10, "totalElements", 2, "totalPages", 1))));
        String searchRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "totalElements", 1,
                "items", List.of(Map.of("id", official2.toString(), "name", "Plank")))));
        String getRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of("id", official1.toString(), "name", "Dead Bug", "category", "STRENGTH")));
        String sourceActiveRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of("id", official2.toString(), "name", "Plank", "status", "ACTIVE")));
        String sourceDraftRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of("id", official2.toString(), "name", "已保存源动作", "status", "DRAFT")));
        String planListRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "totalElements", 1,
                "items", List.of(Map.of("id", planId.toString(), "name", "Plan Name")))));

        var collected = new LinkedHashSet<UUID>();
        presentation.collectExerciseIds("plan_get", AgentModels.SUCCEEDED, planGetRaw, collected);
        presentation.collectExerciseIds("exercise_search", AgentModels.SUCCEEDED, searchRaw, collected);
        presentation.collectExerciseIds("exercise_source", AgentModels.SUCCEEDED, sourceDraftRaw, collected);
        presentation.collectExerciseIds("plan_list", AgentModels.SUCCEEDED, planListRaw, collected);
        assertTrue(collected.contains(official1));
        assertTrue(collected.contains(official2));
        assertTrue(collected.contains(customId));
        assertFalse(collected.contains(planId));

        Map<UUID, String> localized = Map.of(official1, "死虫式", official2, "平板支撑");

        @SuppressWarnings("unchecked")
        var planGetData = (Map<String, Object>) ((Map<String, Object>) presentation.result("plan_get", AgentModels.SUCCEEDED, false, planGetRaw, localized)).get("data");
        assertEquals(List.of("死虫式", "自定义拉伸"), planGetData.get("exercises"));

        @SuppressWarnings("unchecked")
        var searchData = (Map<String, Object>) ((Map<String, Object>) presentation.result("exercise_search", AgentModels.SUCCEEDED, false, searchRaw, localized)).get("data");
        assertEquals(List.of("平板支撑"), searchData.get("items"));

        @SuppressWarnings("unchecked")
        var getData = (Map<String, Object>) ((Map<String, Object>) presentation.result("exercise_get", AgentModels.SUCCEEDED, false, getRaw, localized)).get("data");
        assertEquals("死虫式", getData.get("name"));

        @SuppressWarnings("unchecked")
        var sourceActiveData = (Map<String, Object>) ((Map<String, Object>) presentation.result("exercise_source", AgentModels.SUCCEEDED, false, sourceActiveRaw, localized)).get("data");
        assertEquals("平板支撑", sourceActiveData.get("name"));

        @SuppressWarnings("unchecked")
        var sourceDraftData = (Map<String, Object>) ((Map<String, Object>) presentation.result("exercise_source", AgentModels.SUCCEEDED, false, sourceDraftRaw, localized)).get("data");
        assertEquals("已保存源动作", sourceDraftData.get("name"));

        @SuppressWarnings("unchecked")
        var planListData = (Map<String, Object>) ((Map<String, Object>) presentation.result("plan_list", AgentModels.SUCCEEDED, false, planListRaw, Map.of(planId, "Wrong"))).get("data");
        assertEquals(List.of("Plan Name"), planListData.get("items"));
    }

    @Test
    void projectsBothPatchAndLegacyWorkoutAdjustArgumentsAndResults() {
        UUID official = UUID.randomUUID();
        UUID weId = UUID.randomUUID();
        Map<UUID, String> localized = Map.of(official, "哑铃肩上推举");

        String patchArgs = json.writeValueAsString(Map.of(
            "id", UUID.randomUUID().toString(),
            "workoutNotes", "本次调整后只用 20/25kg",
            "updates", List.of(Map.of("workoutExerciseId", weId.toString())),
            "addExercises", List.of(Map.of("exerciseId", official.toString()))));
        @SuppressWarnings("unchecked")
        var projectedPatchArgs = (Map<String, Object>) presentation.arguments("workout_adjust", AgentModels.SUCCEEDED, patchArgs);
        assertEquals(2, projectedPatchArgs.get("exerciseCount"));
        assertEquals("本次调整后只用 20/25kg", projectedPatchArgs.get("notes"));

        String patchResultRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "workout", Map.of(
                    "name", "肩部力量",
                    "status", "IN_PROGRESS",
                    "exercises", List.of(Map.of("exerciseId", official.toString(), "name", "Dumbbell Shoulder Press"))),
                "skippedSets", List.of(Map.of("setId", UUID.randomUUID().toString(), "status", "RUNNING")))));
        var collected = new LinkedHashSet<UUID>();
        presentation.collectExerciseIds("workout_adjust", AgentModels.SUCCEEDED, patchResultRaw, collected);
        assertTrue(collected.contains(official));

        @SuppressWarnings("unchecked")
        var patchData = (Map<String, Object>) ((Map<String, Object>) presentation.result("workout_adjust", AgentModels.SUCCEEDED, true, patchResultRaw, localized)).get("data");
        assertEquals("肩部力量", patchData.get("name"));
        assertEquals(1, patchData.get("exerciseCount"));
        assertEquals(List.of("哑铃肩上推举"), patchData.get("exercises"));

        String legacyArgs = json.writeValueAsString(Map.of(
            "id", UUID.randomUUID().toString(),
            "adjustment", Map.of("workoutVersion", 0, "exercises", List.of(Map.of("exerciseId", official.toString()), Map.of("exerciseId", UUID.randomUUID().toString())))));
        @SuppressWarnings("unchecked")
        var projectedLegacyArgs = (Map<String, Object>) presentation.arguments("workout_adjust", AgentModels.SUCCEEDED, legacyArgs);
        assertEquals(2, projectedLegacyArgs.get("exerciseCount"));

        String legacyResultRaw = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "name", "肩部力量",
                "status", "IN_PROGRESS",
                "exercises", List.of(Map.of("exerciseId", official.toString(), "name", "Dumbbell Shoulder Press")))));
        @SuppressWarnings("unchecked")
        var legacyData = (Map<String, Object>) ((Map<String, Object>) presentation.result("workout_adjust", AgentModels.SUCCEEDED, true, legacyResultRaw, localized)).get("data");
        assertEquals("肩部力量", legacyData.get("name"));
        assertEquals(List.of("哑铃肩上推举"), legacyData.get("exercises"));
    }
}
