package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SetAdjustmentRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SubstituteRequest;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.nutrition.api.NutritionQueries;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.ExerciseCatalog.CandidatePool;
import io.github.dayz316.ji.training.api.ExerciseCatalog.PlanningCandidate;
import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels.Session;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.SetType;
import io.github.dayz316.ji.training.api.TrainingModels.SetView;
import io.github.dayz316.ji.training.api.TrainingModels.Values;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutItem;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import io.github.dayz316.ji.training.api.TrainingPlanning.HistoryEntry;
import io.github.dayz316.ji.training.api.TrainingPlanning.HistoryExercise;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.i18n.LocaleContextHolder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AiInlineServiceTests {
    private static final ValidatorFactory VALIDATOR_FACTORY = Validation.buildDefaultValidatorFactory();
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private AiService ai;
    private TrainingAgentAccess training;
    private TrainingPlanning planning;
    private ExerciseCatalog catalog;
    private AiInlineService service;

    @AfterAll
    static void closeValidator() {
        VALIDATOR_FACTORY.close();
    }

    @BeforeEach
    void setUp() {
        ai = mock(AiService.class);
        training = mock(TrainingAgentAccess.class);
        TrainingStatusQueries statusQueries = mock(TrainingStatusQueries.class);
        planning = mock(TrainingPlanning.class);
        catalog = mock(ExerciseCatalog.class);
        TrainingProfileQueries profiles = mock(TrainingProfileQueries.class);
        NutritionQueries nutrition = mock(NutritionQueries.class);
        service = new AiInlineService(ai, training, statusQueries, planning, catalog, profiles, nutrition,
            VALIDATOR_FACTORY.getValidator(), JSON);

        when(ai.selectedTarget(any(), any())).thenReturn(new AiModels.Target(AiModels.Source.BUILTIN, null));
        when(profiles.trainingProfile(any())).thenReturn(new TrainingProfileQueries.Body(
            "MALE", 28, new BigDecimal("175"), new BigDecimal("72"), Instant.now(),
            "增肌", "中级", "健身房", ""));
        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
    }

    @Test
    void exerciseSubstitutesCompactsPromptCandidatesAndHistory() throws Exception {
        UUID user = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID workoutExerciseId = UUID.randomUUID();
        UUID currentExerciseId = UUID.randomUUID();
        UUID unrelatedExerciseId = UUID.randomUUID();

        var currentDetail = detail(currentExerciseId, "弹力带辅助引体向上", Equipment.BAND,
            Category.STRENGTH, RecordType.ASSISTED_REPS, Muscle.BACK);
        var workoutItem = new WorkoutItem(workoutExerciseId, currentExerciseId, currentDetail.name(),
            RecordType.ASSISTED_REPS, 90, "", currentDetail,
            List.of(new SetView(UUID.randomUUID(), 1, SetStatus.PENDING,
                new Values(8, new BigDecimal("15"), null, null), null, 90, null, null)));
        var session = new Session(workoutId, null, "背部训练", "", WorkoutStatus.IN_PROGRESS, 1L,
            Instant.now().minusSeconds(60), null, Instant.now(), List.of(workoutItem), List.of(), List.of());

        var candidates = new ArrayList<PlanningCandidate>();
        // 45 same-gear (BAND) candidates with long instructions appear first in catalog order
        for (int i = 0; i < 45; i++) {
            UUID id = UUID.randomUUID();
            candidates.add(new PlanningCandidate(id, "同器械候选" + i, "Same Gear " + i, Origin.SYSTEM,
                RecordType.WEIGHT_REPS, List.of(Muscle.BACK), List.of(Equipment.BAND), Category.STRENGTH,
                "INTERMEDIATE", "很长的动作说明".repeat(80)));
        }
        // 5 different-equipment candidates appear later; two of them appear in planningHistory
        UUID cablePreferredId = UUID.randomUUID();
        UUID dumbbellId = UUID.randomUUID();
        candidates.add(new PlanningCandidate(cablePreferredId, "高位下拉", "Lat Pulldown", Origin.SYSTEM,
            RecordType.WEIGHT_REPS, List.of(Muscle.BACK), List.of(Equipment.CABLE), Category.STRENGTH,
            "BEGINNER", "绳索下拉说明".repeat(50)));
        candidates.add(new PlanningCandidate(dumbbellId, "哑铃划船", "Dumbbell Row", Origin.SYSTEM,
            RecordType.WEIGHT_REPS, List.of(Muscle.BACK), List.of(Equipment.DUMBBELL), Category.STRENGTH,
            "BEGINNER", "哑铃划船说明".repeat(50)));
        for (int i = 0; i < 3; i++) {
            candidates.add(new PlanningCandidate(UUID.randomUUID(), "其他器械候选" + i, "Other Gear " + i, Origin.SYSTEM,
                RecordType.WEIGHT_REPS, List.of(Muscle.BACK), List.of(Equipment.MACHINE), Category.STRENGTH,
                "INTERMEDIATE", "器械说明".repeat(40)));
        }

        Instant now = Instant.now();
        var history = List.of(
            new HistoryEntry(UUID.randomUUID(), "过往腿部日", WorkoutStatus.COMPLETED, now.minusSeconds(86400),
                now.minusSeconds(83000), List.of(
                new HistoryExercise(unrelatedExerciseId, "杠铃深蹲", RecordType.WEIGHT_REPS, 4, 4,
                    new Values(5, new BigDecimal("120"), null, null), now.minusSeconds(84000)))),
            new HistoryEntry(UUID.randomUUID(), "过往背部日", WorkoutStatus.COMPLETED, now.minusSeconds(172800),
                now.minusSeconds(170000), List.of(
                new HistoryExercise(cablePreferredId, "高位下拉", RecordType.WEIGHT_REPS, 3, 3,
                    new Values(10, new BigDecimal("55"), null, null), now.minusSeconds(171000)),
                new HistoryExercise(unrelatedExerciseId, "哑铃弯举", RecordType.WEIGHT_REPS, 3, 3,
                    new Values(12, new BigDecimal("12"), null, null), now.minusSeconds(170500))))
        );

        when(training.session(user, workoutId)).thenReturn(session);
        when(planning.planningHistory(user)).thenReturn(history);
        when(catalog.planningCandidates(eq(user), eq(List.of()), eq(List.of(Muscle.BACK)), eq(List.of()), anyList()))
            .thenReturn(new CandidatePool(candidates, List.of()));
        when(catalog.detail(user, cablePreferredId)).thenReturn(
            detail(cablePreferredId, "高位下拉", Equipment.CABLE, Category.STRENGTH, RecordType.WEIGHT_REPS, Muscle.BACK));
        when(ai.generateFast(eq(user), any(), anyList(), anyLong(), any()))
            .thenReturn(new AiInlineModels.SubstituteAiOutput(List.of(
                new AiInlineModels.SubstituteAiCandidate(cablePreferredId, new BigDecimal("55"), 10, "同肌群常用器械平替"))));

        var response = service.exerciseSubstitutes(user, new SubstituteRequest(workoutId, workoutExerciseId, null, null));
        assertEquals(1, response.options().size());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<AiUpstream.Message>> messagesCaptor = ArgumentCaptor.forClass(List.class);
        verify(ai, times(1)).generateFast(eq(user), any(), messagesCaptor.capture(), anyLong(), any());
        var sentUserJson = messagesCaptor.getValue().get(1).content();
        JsonNode root = JSON.readTree(sentUserJson);

        JsonNode sentCandidates = root.get("candidates");
        assertEquals(40, sentCandidates.size());
        assertEquals(cablePreferredId.toString(), sentCandidates.get(0).get("exerciseId").asString());
        assertEquals(dumbbellId.toString(), sentCandidates.get(1).get("exerciseId").asString());
        for (JsonNode node : sentCandidates) {
            assertTrue(node.has("exerciseId"));
            assertFalse(node.has("id"));
            assertFalse(node.has("instructions"));
        }
        assertFalse(sentUserJson.contains("很长的动作说明"));
        assertFalse(sentUserJson.contains("杠铃深蹲"));
        assertFalse(sentUserJson.contains("哑铃弯举"));

        JsonNode sentHistory = root.get("recentHistory");
        assertEquals(1, sentHistory.size());
        assertEquals(1, sentHistory.get(0).get("exercises").size());
        assertEquals(cablePreferredId.toString(),
            sentHistory.get(0).get("exercises").get(0).get("exerciseId").asString());
    }

    @Test
    void exerciseSubstitutesFallsBackLocallyOnRateLimitAndBusy() {
        UUID user = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID workoutExerciseId = UUID.randomUUID();
        UUID currentExerciseId = UUID.randomUUID();

        var currentDetail = detail(currentExerciseId, "弹力带辅助引体向上", Equipment.BAND,
            Category.STRENGTH, RecordType.ASSISTED_REPS, Muscle.BACK);
        var workoutItem = new WorkoutItem(workoutExerciseId, currentExerciseId, currentDetail.name(),
            RecordType.ASSISTED_REPS, 90, "", currentDetail,
            List.of(new SetView(UUID.randomUUID(), 1, SetStatus.PENDING,
                new Values(8, new BigDecimal("15"), null, null), null, 90, null, null)));
        var session = new Session(workoutId, null, "背部训练", "", WorkoutStatus.IN_PROGRESS, 1L,
            Instant.now().minusSeconds(60), null, Instant.now(), List.of(workoutItem), List.of(), List.of());

        UUID sameGearId = UUID.randomUUID();
        UUID cableId = UUID.randomUUID();
        UUID bwId = UUID.randomUUID();
        UUID durationId = UUID.randomUUID();
        var candidates = List.of(
            new PlanningCandidate(sameGearId, "弹力带划船", "Band Row", Origin.SYSTEM,
                RecordType.WEIGHT_REPS, List.of(Muscle.BACK), List.of(Equipment.BAND), Category.STRENGTH, "BEGINNER", ""),
            new PlanningCandidate(cableId, "坐姿绳索划船", "Seated Cable Row", Origin.SYSTEM,
                RecordType.WEIGHT_REPS, List.of(Muscle.BACK), List.of(Equipment.CABLE), Category.STRENGTH, "BEGINNER", ""),
            new PlanningCandidate(bwId, "自重反向划船", "Inverted Row", Origin.SYSTEM,
                RecordType.BODYWEIGHT_REPS, List.of(Muscle.BACK), List.of(Equipment.BODYWEIGHT), Category.STRENGTH, "BEGINNER", ""),
            new PlanningCandidate(durationId, "吊杠静悬", "Dead Hang", Origin.SYSTEM,
                RecordType.DURATION, List.of(Muscle.BACK), List.of(Equipment.PULL_UP_BAR), Category.WARMUP, "BEGINNER", "")
        );

        Instant now = Instant.now();
        var history = List.of(new HistoryEntry(UUID.randomUUID(), "上次背", WorkoutStatus.COMPLETED,
            now.minusSeconds(86400), now.minusSeconds(85000), List.of(
            new HistoryExercise(cableId, "坐姿绳索划船", RecordType.WEIGHT_REPS, 3, 3,
                new Values(12, new BigDecimal("50"), null, null), now.minusSeconds(85500)))));

        when(training.session(user, workoutId)).thenReturn(session);
        when(planning.planningHistory(user)).thenReturn(history);
        when(catalog.planningCandidates(eq(user), eq(List.of()), eq(List.of(Muscle.BACK)), eq(List.of()), anyList()))
            .thenReturn(new CandidatePool(candidates, List.of()));
        when(catalog.detail(user, cableId)).thenReturn(
            detail(cableId, "坐姿绳索划船", Equipment.CABLE, Category.STRENGTH, RecordType.WEIGHT_REPS, Muscle.BACK));
        when(catalog.detail(user, bwId)).thenReturn(
            detail(bwId, "自重反向划船", Equipment.BODYWEIGHT, Category.STRENGTH, RecordType.BODYWEIGHT_REPS, Muscle.BACK));
        when(catalog.detail(user, durationId)).thenReturn(
            detail(durationId, "吊杠静悬", Equipment.PULL_UP_BAR, Category.WARMUP, RecordType.DURATION, Muscle.BACK));

        when(ai.generateFast(eq(user), any(), anyList(), anyLong(), any()))
            .thenThrow(new ApiProblem(502, "AI_UPSTREAM_RATE_LIMITED", "problem.ai.AI_UPSTREAM_RATE_LIMITED"))
            .thenThrow(new ApiProblem(503, "AI_UPSTREAM_BUSY", "problem.ai.AI_UPSTREAM_BUSY"));

        var rateLimited = service.exerciseSubstitutes(user, new SubstituteRequest(workoutId, workoutExerciseId, null, null));
        assertEquals(3, rateLimited.options().size());
        assertEquals(cableId, rateLimited.options().get(0).exerciseId());
        assertEquals(0, new BigDecimal("50").compareTo(rateLimited.options().get(0).suggestedWeight()));
        assertEquals(12, rateLimited.options().get(0).suggestedReps());

        var bwOpt = rateLimited.options().stream().filter(o -> o.exerciseId().equals(bwId)).findFirst().orElseThrow();
        assertNull(bwOpt.suggestedWeight());
        assertEquals(8, bwOpt.suggestedReps());

        var durationOpt = rateLimited.options().stream().filter(o -> o.exerciseId().equals(durationId)).findFirst().orElseThrow();
        assertNull(durationOpt.suggestedWeight());
        assertNull(durationOpt.suggestedReps());

        for (var opt : rateLimited.options()) {
            assertFalse(opt.reason().isBlank());
            assertTrue(opt.reason().length() <= 20);
            assertNotNull(opt.snapshot());
        }

        var busy = service.exerciseSubstitutes(user, new SubstituteRequest(workoutId, workoutExerciseId, null, null));
        assertEquals(3, busy.options().size());
        verify(ai, times(2)).generateFast(eq(user), any(), anyList(), anyLong(), any());
    }

    @Test
    void exerciseSubstitutesPropagatesQuotaAuthAndInvalidResponseErrors() {
        UUID user = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID workoutExerciseId = UUID.randomUUID();
        UUID currentExerciseId = UUID.randomUUID();
        UUID altId = UUID.randomUUID();

        var currentDetail = detail(currentExerciseId, "杠铃卧推", Equipment.BARBELL,
            Category.STRENGTH, RecordType.WEIGHT_REPS, Muscle.CHEST);
        var workoutItem = new WorkoutItem(workoutExerciseId, currentExerciseId, currentDetail.name(),
            RecordType.WEIGHT_REPS, 90, "", currentDetail,
            List.of(new SetView(UUID.randomUUID(), 1, SetStatus.PENDING,
                new Values(8, new BigDecimal("60"), null, null), null, 90, null, null)));
        var session = new Session(workoutId, null, "胸部训练", "", WorkoutStatus.IN_PROGRESS, 1L,
            Instant.now().minusSeconds(60), null, Instant.now(), List.of(workoutItem), List.of(), List.of());

        when(training.session(user, workoutId)).thenReturn(session);
        when(planning.planningHistory(user)).thenReturn(List.of());
        when(catalog.planningCandidates(eq(user), eq(List.of()), eq(List.of(Muscle.CHEST)), eq(List.of()), anyList()))
            .thenReturn(new CandidatePool(List.of(new PlanningCandidate(altId, "哑铃卧推", "DB Bench", Origin.SYSTEM,
                RecordType.WEIGHT_REPS, List.of(Muscle.CHEST), List.of(Equipment.DUMBBELL), Category.STRENGTH,
                "BEGINNER", "")), List.of()));

        when(ai.generateFast(eq(user), any(), anyList(), anyLong(), any()))
            .thenThrow(new ApiProblem(429, "AI_QUOTA_EXCEEDED", "problem.ai.AI_QUOTA_EXCEEDED"))
            .thenThrow(new ApiProblem(502, "AI_RESPONSE_INVALID", "problem.ai.AI_RESPONSE_INVALID"))
            .thenThrow(new ApiProblem(502, "AI_UPSTREAM_AUTH_FAILED", "problem.ai.AI_UPSTREAM_AUTH_FAILED"));

        var req = new SubstituteRequest(workoutId, workoutExerciseId, null, null);
        assertEquals("AI_QUOTA_EXCEEDED", assertThrows(ApiProblem.class, () -> service.exerciseSubstitutes(user, req)).code);
        assertEquals("AI_RESPONSE_INVALID", assertThrows(ApiProblem.class, () -> service.exerciseSubstitutes(user, req)).code);
        assertEquals("AI_UPSTREAM_AUTH_FAILED", assertThrows(ApiProblem.class, () -> service.exerciseSubstitutes(user, req)).code);
    }

    @Test
    void setAdjustmentFiltersRecentHistoryToCurrentExercise() throws Exception {
        UUID user = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID workoutExerciseId = UUID.randomUUID();
        UUID exerciseId = UUID.randomUUID();
        UUID unrelatedId = UUID.randomUUID();
        UUID completedSetId = UUID.randomUUID();
        UUID pendingSetId = UUID.randomUUID();

        var currentDetail = detail(exerciseId, "杠铃卧推", Equipment.BARBELL,
            Category.STRENGTH, RecordType.WEIGHT_REPS, Muscle.CHEST);
        var workoutItem = new WorkoutItem(workoutExerciseId, exerciseId, currentDetail.name(),
            RecordType.WEIGHT_REPS, 90, "", currentDetail, List.of(
            new SetView(completedSetId, 1, SetStatus.COMPLETED,
                new Values(8, new BigDecimal("80"), null, null),
                new Values(5, new BigDecimal("80"), null, null),
                90, Instant.now().minusSeconds(60), Instant.now().minusSeconds(20),
                SetType.FAILURE, new BigDecimal("9.5"), null),
            new SetView(pendingSetId, 2, SetStatus.PENDING,
                new Values(8, new BigDecimal("80"), null, null), null, 90, null, null)));
        var session = new Session(workoutId, null, "胸部训练", "", WorkoutStatus.IN_PROGRESS, 1L,
            Instant.now().minusSeconds(120), null, Instant.now(), List.of(workoutItem), List.of(), List.of());

        Instant now = Instant.now();
        var history = List.of(
            new HistoryEntry(UUID.randomUUID(), "上次腿", WorkoutStatus.COMPLETED, now.minusSeconds(100000),
                now.minusSeconds(98000), List.of(
                new HistoryExercise(unrelatedId, "深蹲", RecordType.WEIGHT_REPS, 4, 4,
                    new Values(5, new BigDecimal("100"), null, null), now.minusSeconds(99000)))),
            new HistoryEntry(UUID.randomUUID(), "上次胸", WorkoutStatus.COMPLETED, now.minusSeconds(200000),
                now.minusSeconds(198000), List.of(
                new HistoryExercise(exerciseId, "杠铃卧推", RecordType.WEIGHT_REPS, 4, 4,
                    new Values(8, new BigDecimal("77.5"), null, null), now.minusSeconds(199000)),
                new HistoryExercise(unrelatedId, "绳索夹胸", RecordType.WEIGHT_REPS, 3, 3,
                    new Values(12, new BigDecimal("20"), null, null), now.minusSeconds(198500))))
        );

        when(training.session(user, workoutId)).thenReturn(session);
        when(planning.planningHistory(user)).thenReturn(history);
        when(ai.generateFast(eq(user), any(), anyList(), anyLong(), any()))
            .thenReturn(new AiInlineModels.SetAdjustmentResponse(true, new BigDecimal("75"), 8, 90, "略降重量"));

        var res = service.setAdjustment(user, new SetAdjustmentRequest(workoutId, workoutExerciseId, completedSetId));
        assertTrue(res.applicable());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<AiUpstream.Message>> messagesCaptor = ArgumentCaptor.forClass(List.class);
        verify(ai, times(1)).generateFast(eq(user), any(), messagesCaptor.capture(), anyLong(), any());
        String sentUserJson = messagesCaptor.getValue().get(1).content();
        assertFalse(sentUserJson.contains("深蹲"));
        assertFalse(sentUserJson.contains("绳索夹胸"));
        JsonNode root = JSON.readTree(sentUserJson);
        JsonNode sentHistory = root.get("recentHistory");
        assertEquals(1, sentHistory.size());
        assertEquals(1, sentHistory.get(0).get("exercises").size());
        assertEquals(exerciseId.toString(),
            sentHistory.get(0).get("exercises").get(0).get("exerciseId").asString());
    }

    private static Detail detail(UUID id, String name, Equipment equipment, Category category,
                                 RecordType recordType, Muscle primaryMuscle) {
        return new Detail(id, name, name, Origin.SYSTEM, Status.ACTIVE, List.of(),
            List.of(primaryMuscle), List.of(), List.of(equipment), category, recordType,
            "动作教学", "", "", false, null, List.of(), Instant.now(), "system", "src",
            "BEGINNER", Map.of(), null, null);
    }
}
