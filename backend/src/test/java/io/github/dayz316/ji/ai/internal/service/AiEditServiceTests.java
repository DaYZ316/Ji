package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.Wrapper;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiEditProposal;
import io.github.dayz316.ji.ai.internal.mapper.AiEditProposalMapper;
import io.github.dayz316.ji.ai.internal.service.AiEditModels.*;
import io.github.dayz316.ji.ai.internal.service.AiModels.Plan;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.nutrition.api.NutritionAgentAccess;
import io.github.dayz316.ji.nutrition.api.NutritionModels.*;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.TestConfig;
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
import io.github.dayz316.ji.training.api.TrainingAdjustments;
import io.github.dayz316.ji.training.api.TrainingAdjustments.PatchResult;
import io.github.dayz316.ji.training.api.TrainingAdjustments.SkippedSet;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels;
import io.github.dayz316.ji.training.api.TrainingModels.*;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.AbstractExecutorService;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Function;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AiEditServiceTests {
    private static final ValidatorFactory VALIDATOR_FACTORY = Validation.buildDefaultValidatorFactory();
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Instant NOW = Instant.parse("2026-12-14T08:00:00Z");
    private static final UUID USER = UUID.randomUUID();
    private static final UUID EX_BENCH = UUID.randomUUID();
    private static final UUID EX_FLY = UUID.randomUUID();

    private AiService ai;
    private AiEditProposalMapper proposals;
    private TrainingAgentAccess training;
    private TrainingAdjustments adjustments;
    private ExerciseCatalog catalog;
    private NutritionAgentAccess nutrition;
    private UserDirectory users;
    private ChatUpdates chatUpdates;
    private AiEditService service;

    @AfterAll
    static void closeValidator() {
        VALIDATOR_FACTORY.close();
    }

    @BeforeEach
    void setUp() {
        ai = mock(AiService.class);
        proposals = mock(AiEditProposalMapper.class);
        training = mock(TrainingAgentAccess.class);
        adjustments = mock(TrainingAdjustments.class);
        catalog = mock(ExerciseCatalog.class);
        nutrition = mock(NutritionAgentAccess.class);
        users = mock(UserDirectory.class);
        chatUpdates = mock(ChatUpdates.class);

        when(ai.selectedTarget(USER, Workload.FAST_STRUCTURED)).thenReturn(new Target(Source.BUILTIN, null));
        when(ai.plan(any())).thenReturn(new Plan(
            MembershipTier.MEMBER, true, true, false, true, false,
            100L, 100L, 2000L, 0L, 50L, 7, null, 2000L, 0L, NOW, NOW.plusSeconds(86400),
            7, 0L, true, 0, 0, null, 1L, false, true));
        when(users.language(USER)).thenReturn("zh-CN");
        when(catalog.planningCandidates(eq(USER), anyList(), anyList(), anyList(), anyList()))
            .thenReturn(new CandidatePool(List.of(
                candidate(EX_BENCH, "杠铃卧推", RecordType.WEIGHT_REPS),
                candidate(EX_FLY, "哑铃飞鸟", RecordType.WEIGHT_REPS)), List.of()));
        when(catalog.detail(USER, EX_BENCH)).thenReturn(detail(EX_BENCH, "杠铃卧推", RecordType.WEIGHT_REPS));
        when(catalog.detail(USER, EX_FLY)).thenReturn(detail(EX_FLY, "哑铃飞鸟", RecordType.WEIGHT_REPS));
        when(catalog.candidates(eq(USER), anyString(), anyInt(), anyInt())).thenReturn(List.of());

        AiProperties props = TestConfig.properties(TestConfig.stream(false, "", ""));
        PlatformTransactionManager txManager = new NoOpTransactionManager();
        ExecutorService directExecutor = new DirectExecutorService();

        service = new AiEditService(
            ai, props, proposals, training, adjustments, catalog, nutrition,
            users, chatUpdates, VALIDATOR_FACTORY.getValidator(), JSON,
            Clock.fixed(NOW, ZoneOffset.UTC), txManager, directExecutor);
    }

    @AfterEach
    void clearLocale() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    void trainingPlanConfirmExecutesSaveAndPhysicallyDestroysProposal() {
        UUID planId = UUID.randomUUID();
        var originalPlan = new TrainingModels.Plan(
            planId, "胸部训练", "控制离心", 3L, NOW,
            List.of(new PlanItem(UUID.randomUUID(), EX_BENCH, "杠铃卧推", RecordType.WEIGHT_REPS, 90, "", null,
                List.of(new TrainingModels.Target(new Values(10, new BigDecimal("60"), null, null), null, SetType.NORMAL, null)))));
        when(training.plan(USER, planId)).thenReturn(originalPlan);
        when(proposals.selectOne(any())).thenReturn(null);
        when(proposals.selectCount(any())).thenReturn(0L);

        List<AiEditProposal> inserted = new ArrayList<>();
        when(proposals.insert(any(AiEditProposal.class))).thenAnswer(inv -> {
            AiEditProposal p = inv.getArgument(0);
            inserted.add(p);
            return 1;
        });

        stubFastJson("""
            {
              "summary": "卧推重量调整为 65kg 并新增 1 组哑铃飞鸟",
              "name": "胸部训练",
              "notes": "控制离心",
              "exercises": [
                {
                  "exerciseId": "%s",
                  "restSeconds": 90,
                  "notes": "",
                  "sets": [{"values":{"reps":10,"weight":65,"durationSeconds":null,"distanceMeters":null},"restSeconds":null,"setType":"NORMAL","rpe":null}]
                },
                {
                  "exerciseId": "%s",
                  "restSeconds": 60,
                  "notes": "",
                  "sets": [{"values":{"reps":12,"weight":12,"durationSeconds":null,"distanceMeters":null},"restSeconds":null,"setType":"NORMAL","rpe":null}]
                }
              ]
            }
            """.formatted(EX_BENCH, EX_FLY));

        when(proposals.selectOne(any())).thenReturn(null).thenAnswer(inv -> inserted.getFirst());

        var created = service.submit(USER, new CreateEditRequest(
            EditTargetType.TRAINING_PLAN, planId, "卧推加到65kg，加一组哑铃飞鸟", "Asia/Shanghai"));
        assertNotNull(created.id());
        assertEquals(EditProposalStatus.GENERATING, created.status());

        ArgumentCaptor<Wrapper<AiEditProposal>> updateCaptor = ArgumentCaptor.forClass(Wrapper.class);
        verify(proposals, atLeastOnce()).update(isNull(), updateCaptor.capture());
        String sqlSet = updateCaptor.getValue().getSqlSet();
        assertTrue(sqlSet.contains("after_json"));
        verify(chatUpdates).aiEditEventInTx(eq(USER), eq(created.id()), eq("TRAINING_PLAN"), eq(planId), eq("胸部训练"), eq("READY"), isNull());

        // Prepare READY proposal row for confirm()
        AiEditProposal readyRow = inserted.getFirst();
        readyRow.status = EditProposalStatus.READY.code();
        var paramPairs = ((com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper<AiEditProposal>) updateCaptor.getValue()).getParamNameValuePairs();
        for (Object val : paramPairs.values()) {
            if (val instanceof String str && str.contains("\"exercises\"") && str.contains("\"version\"")) {
                readyRow.applyPayload = str;
            }
        }
        assertNotNull(readyRow.applyPayload);

        var confirmed = service.confirm(USER, readyRow.id);
        assertEquals(EditTargetType.TRAINING_PLAN, confirmed.targetType());

        ArgumentCaptor<PlanInput> planInputCaptor = ArgumentCaptor.forClass(PlanInput.class);
        verify(training).savePlan(eq(USER), eq(planId), planInputCaptor.capture());
        assertEquals(3L, planInputCaptor.getValue().version());
        assertEquals(2, planInputCaptor.getValue().exercises().size());
        assertEquals(new BigDecimal("65"), planInputCaptor.getValue().exercises().getFirst().sets().getFirst().values().weight());

        // Physically deleted and never written to ai_task / ai_notification
        verify(proposals).delete(any());
        verify(chatUpdates).aiEditEventInTx(eq(USER), eq(readyRow.id), eq("TRAINING_PLAN"), eq(planId), eq("胸部训练"), eq("APPLIED"), isNull());
    }

    @Test
    void discardPhysicallyDeletesProposalAndRejectsSeventhTurn() {
        UUID planId = UUID.randomUUID();
        AiEditProposal row = new AiEditProposal();
        row.id = UUID.randomUUID();
        row.userId = USER;
        row.targetType = EditTargetType.TRAINING_PLAN.code();
        row.targetId = planId;
        row.targetKey = planId.toString();
        row.targetName = "胸肌日";
        row.timeZone = "Asia/Shanghai";
        row.baseVersion = 1L;
        row.status = EditProposalStatus.READY.code();
        row.turnCount = 6;
        row.beforeJson = "{}";
        row.turnsJson = "[]";
        row.expiresAt = NOW.plusSeconds(3600);
        row.createdAt = NOW;
        row.updatedAt = NOW;

        when(proposals.selectOne(any())).thenReturn(row);

        ApiProblem maxTurnsEx = assertThrows(ApiProblem.class,
            () -> service.refine(USER, row.id, new RefineEditRequest("再加一组")));
        assertEquals("AI_EDIT_TOO_MANY_TURNS", maxTurnsEx.code);

        service.discard(USER, row.id);
        verify(proposals).delete(any());
        verify(chatUpdates).aiEditEventInTx(USER, row.id, "TRAINING_PLAN", planId, "胸肌日", "DISCARDED", null);
    }

    @Test
    void versionConflictMapsToAiEditStaleWithoutDeletingProposal() {
        UUID mealId = UUID.randomUUID();
        AiEditProposal row = new AiEditProposal();
        row.id = UUID.randomUUID();
        row.userId = USER;
        row.targetType = EditTargetType.NUTRITION_PROFILE.code();
        row.targetKey = "SINGLETON";
        row.targetName = "营养目标";
        row.timeZone = "Asia/Shanghai";
        row.baseVersion = 2L;
        row.status = EditProposalStatus.READY.code();
        row.turnCount = 1;
        row.beforeJson = "{}";
        row.turnsJson = "[]";
        row.applyPayload = JSON.writeValueAsString(Map.of(
            "version", 2L,
            "goal", "CUT",
            "targetCaloriesKcal", 1900,
            "targetProteinG", 150,
            "targetCarbsG", 180,
            "targetFatG", 60,
            "trainingDayBonusEnabled", true));
        row.expiresAt = NOW.plusSeconds(3600);
        row.createdAt = NOW;
        row.updatedAt = NOW;

        when(proposals.selectOne(any())).thenReturn(row);
        when(nutrition.saveProfile(eq(USER), any(), eq("Asia/Shanghai")))
            .thenThrow(new ApiProblem(409, "NUTRITION_VERSION_CONFLICT", "problem.nutritionVersionConflict"));

        ApiProblem stale = assertThrows(ApiProblem.class, () -> service.confirm(USER, row.id));
        assertEquals(409, stale.status);
        assertEquals("AI_EDIT_STALE", stale.code);
        verify(proposals, never()).delete(any());
    }

    @Test
    void activeWorkoutUsesApplyPatchAndSurfacesSkippedSetsNotice() {
        UUID workoutId = UUID.randomUUID();
        UUID exItemId = UUID.randomUUID();
        UUID pendingSetId = UUID.randomUUID();
        var session = new Session(
            workoutId, null, "推日训练", "", WorkoutStatus.IN_PROGRESS, 4L,
            NOW.minusSeconds(600), null, NOW,
            List.of(new WorkoutItem(exItemId, EX_BENCH, "杠铃卧推", RecordType.WEIGHT_REPS, 90, "", null,
                List.of(new SetView(pendingSetId, 1, SetStatus.PENDING,
                    new Values(10, new BigDecimal("60"), null, null), null, 90, null, null)))),
            List.of(), List.of(), false);
        when(training.session(USER, workoutId)).thenReturn(session);

        var patch = new TrainingAdjustments.Patch(null, List.of(
            new TrainingAdjustments.ExercisePatch(exItemId, null, null, null, null,
                List.of(new TrainingAdjustments.SetPatch(pendingSetId, new Values(10, new BigDecimal("55"), null, null), null, null)),
                List.of(), List.of())),
            List.of(), List.of());

        AiEditProposal row = new AiEditProposal();
        row.id = UUID.randomUUID();
        row.userId = USER;
        row.targetType = EditTargetType.ACTIVE_WORKOUT.code();
        row.targetId = workoutId;
        row.targetKey = workoutId.toString();
        row.targetName = "推日训练";
        row.timeZone = "Asia/Shanghai";
        row.baseVersion = 4L;
        row.status = EditProposalStatus.READY.code();
        row.turnCount = 1;
        row.beforeJson = "{}";
        row.turnsJson = "[]";
        row.applyPayload = JSON.writeValueAsString(Map.of("patch", patch));
        row.expiresAt = NOW.plusSeconds(3600);
        row.createdAt = NOW;
        row.updatedAt = NOW;

        when(proposals.selectOne(any())).thenReturn(row);
        when(adjustments.applyPatch(eq(USER), eq(workoutId), any(), eq(NOW), any()))
            .thenReturn(new PatchResult(session, List.of(new SkippedSet(exItemId, pendingSetId, SetStatus.COMPLETED, "started"))));

        var resp = service.confirm(USER, row.id);
        assertEquals(List.of("1"), resp.notices());
        verify(proposals).delete(any());
    }

    @Test
    void abandonedWorkoutRecordConfirmCallsUpdateDateOnly() {
        UUID workoutId = UUID.randomUUID();
        AiEditProposal row = new AiEditProposal();
        row.id = UUID.randomUUID();
        row.userId = USER;
        row.targetType = EditTargetType.WORKOUT_RECORD.code();
        row.targetId = workoutId;
        row.targetKey = workoutId.toString();
        row.targetName = "放弃场次";
        row.timeZone = "Asia/Shanghai";
        row.baseVersion = 2L;
        row.status = EditProposalStatus.READY.code();
        row.turnCount = 1;
        row.beforeJson = "{}";
        row.turnsJson = "[]";
        row.applyPayload = JSON.writeValueAsString(Map.of(
            "version", 2L,
            "dateOnly", true,
            "date", "2026-12-13",
            "timeZone", "Asia/Shanghai"));
        row.expiresAt = NOW.plusSeconds(3600);
        row.createdAt = NOW;
        row.updatedAt = NOW;

        when(proposals.selectOne(any())).thenReturn(row);

        service.confirm(USER, row.id);
        verify(training).updateWorkoutDate(eq(USER), eq(workoutId), argThat(input ->
            input.version() == 2L && LocalDate.of(2026, 12, 13).equals(input.date())));
        verify(training, never()).correctWorkoutRecord(any(), any(), any());
        verify(proposals).delete(any());
    }

    @Test
    void mealEditScalesOilMathAndCleanupDeletesExpired() {
        UUID mealId = UUID.randomUUID();
        MealView meal = new MealView(
            mealId, LocalDate.of(2026, 12, 14), MealType.LUNCH, "鸡胸肉米饭",
            OilLevel.NORMAL, MealEntrySource.MANUAL, null, null, null, null,
            new Targets(500, new BigDecimal("40"), new BigDecimal("50"), new BigDecimal("12")),
            "", NOW.minusSeconds(3600), 1L,
            List.of(new MealItemView(UUID.randomUUID(), "鸡胸肉", new BigDecimal("150"), "150g",
                new BigDecimal("250"), new BigDecimal("35"), BigDecimal.ZERO, new BigDecimal("10"),
                new BigDecimal("250"), new BigDecimal("10"))));
        when(nutrition.meal(USER, mealId)).thenReturn(meal);
        when(proposals.selectOne(any())).thenReturn(null);
        when(proposals.selectCount(any())).thenReturn(0L);

        List<AiEditProposal> inserted = new ArrayList<>();
        when(proposals.insert(any(AiEditProposal.class))).thenAnswer(inv -> {
            AiEditProposal p = inv.getArgument(0);
            inserted.add(p);
            return 1;
        });
        when(proposals.selectOne(any())).thenReturn(null).thenAnswer(inv -> inserted.getFirst());

        stubFastJson("""
            {
              "summary": "改为少油清淡",
              "title": "鸡胸肉米饭",
              "mealType": "LUNCH",
              "oilLevel": "LIGHT",
              "mealDate": "2026-12-14",
              "notes": "",
              "items": [
                {
                  "name": "鸡胸肉",
                  "estimatedGrams": 150,
                  "portionLabel": "150g",
                  "baseCaloriesKcal": 250,
                  "proteinG": 35,
                  "carbsG": 0,
                  "baseFatG": 10
                }
              ]
            }
            """);

        service.submit(USER, new CreateEditRequest(EditTargetType.MEAL, mealId, "改为少油", "Asia/Shanghai"));
        ArgumentCaptor<Wrapper<AiEditProposal>> cap = ArgumentCaptor.forClass(Wrapper.class);
        verify(proposals, atLeastOnce()).update(isNull(), cap.capture());
        var lastUpdate = cap.getAllValues().getLast();
        var values = ((com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper<AiEditProposal>) lastUpdate)
            .getParamNameValuePairs().values().stream().map(String::valueOf).toList();
        // 10 * 0.85 = 8.5 fat; 250 + (8.5 - 10) * 9 = 236.5 -> 237 kcal
        assertTrue(values.stream().anyMatch(v -> v.contains("8.5") && v.contains("237")));

        var expiredRow = new AiEditProposal();
        expiredRow.id = UUID.randomUUID();
        when(proposals.selectList(any())).thenReturn(List.of(expiredRow));
        service.cleanup();
        verify(proposals).deleteByIds(List.of(expiredRow.id));
    }

    @Test
    void nanosecondClockMatchesMicrosecondTruncatedDatabaseUpdatedAt() {
        Instant nanoNow = Instant.parse("2026-12-14T08:00:00.123456789Z");
        Instant microNow = nanoNow.truncatedTo(ChronoUnit.MICROS);
        AiEditService nanoService = new AiEditService(
            ai, TestConfig.properties(TestConfig.stream(false, "", "")), proposals, training, adjustments,
            catalog, nutrition, users, chatUpdates, VALIDATOR_FACTORY.getValidator(), JSON,
            Clock.fixed(nanoNow, ZoneOffset.UTC), new NoOpTransactionManager(), new DirectExecutorService());

        UUID planId = UUID.randomUUID();
        var originalPlan = new TrainingModels.Plan(
            planId, "背部训练", "", 2L, microNow,
            List.of(new PlanItem(UUID.randomUUID(), EX_BENCH, "杠铃卧推", RecordType.WEIGHT_REPS, 90, "", null,
                List.of(new TrainingModels.Target(new Values(10, new BigDecimal("60"), null, null), null, SetType.NORMAL, null)))));
        when(training.plan(USER, planId)).thenReturn(originalPlan);
        when(proposals.selectCount(any())).thenReturn(0L);

        List<AiEditProposal> inserted = new ArrayList<>();
        when(proposals.insert(any(AiEditProposal.class))).thenAnswer(inv -> {
            AiEditProposal p = inv.getArgument(0);
            inserted.add(p);
            return 1;
        });
        when(proposals.selectOne(any())).thenAnswer(inv -> {
            if (inserted.isEmpty()) {
                return null;
            }
            AiEditProposal stored = inserted.getFirst();
            AiEditProposal dbRow = new AiEditProposal();
            dbRow.id = stored.id;
            dbRow.userId = stored.userId;
            dbRow.targetType = stored.targetType;
            dbRow.targetId = stored.targetId;
            dbRow.targetKey = stored.targetKey;
            dbRow.targetName = stored.targetName;
            dbRow.timeZone = stored.timeZone;
            dbRow.baseVersion = stored.baseVersion;
            dbRow.status = stored.status;
            dbRow.turnCount = stored.turnCount;
            dbRow.summary = stored.summary;
            dbRow.beforeJson = stored.beforeJson;
            dbRow.turnsJson = stored.turnsJson;
            dbRow.createdAt = stored.createdAt.truncatedTo(ChronoUnit.MICROS);
            dbRow.updatedAt = stored.updatedAt.truncatedTo(ChronoUnit.MICROS);
            dbRow.expiresAt = stored.expiresAt.truncatedTo(ChronoUnit.MICROS);
            return dbRow;
        });

        stubFastJson("""
            {
              "summary": "调整为哑铃飞鸟",
              "name": "背部训练",
              "notes": "",
              "exercises": [
                {
                  "exerciseId": "%s",
                  "restSeconds": 60,
                  "notes": "",
                  "sets": [{"values":{"reps":12,"weight":12,"durationSeconds":null,"distanceMeters":null},"restSeconds":null,"setType":"NORMAL","rpe":null}]
                }
              ]
            }
            """.formatted(EX_FLY));

        var created = nanoService.submit(USER, new CreateEditRequest(
            EditTargetType.TRAINING_PLAN, planId, "改成哑铃飞鸟", "Asia/Shanghai"));
        assertEquals(microNow, inserted.getFirst().updatedAt);
        verify(chatUpdates).aiEditEventInTx(eq(USER), eq(created.id()), eq("TRAINING_PLAN"), eq(planId), eq("背部训练"), eq("READY"), isNull());

        inserted.clear();
        when(ai.generateFast(eq(USER), any(), anyList(), anyLong(), any()))
            .thenThrow(new RuntimeException("upstream failed"));

        var failed = nanoService.submit(USER, new CreateEditRequest(
            EditTargetType.TRAINING_PLAN, planId, "再改一次", "Asia/Shanghai"));
        verify(chatUpdates).aiEditEventInTx(eq(USER), eq(failed.id()), eq("TRAINING_PLAN"), eq(planId), eq("背部训练"), eq("FAILED"), eq("AI_GENERATION_FAILED"));
    }

    @Test
    void stopDuringTurnOneGenerationCancelsTaskAndDiscardsProposal() throws Exception {
        UUID planId = UUID.randomUUID();
        var originalPlan = new TrainingModels.Plan(
            planId, "胸部训练", "", 1L, NOW,
            List.of(new PlanItem(UUID.randomUUID(), EX_BENCH, "杠铃卧推", RecordType.WEIGHT_REPS, 90, "", null,
                List.of(new TrainingModels.Target(new Values(10, new BigDecimal("60"), null, null), null, SetType.NORMAL, null)))));
        when(training.plan(USER, planId)).thenReturn(originalPlan);
        when(proposals.selectCount(any())).thenReturn(0L);

        List<AiEditProposal> stored = new ArrayList<>();
        when(proposals.insert(any(AiEditProposal.class))).thenAnswer(inv -> {
            AiEditProposal p = inv.getArgument(0);
            stored.add(p);
            return 1;
        });
        when(proposals.selectOne(any())).thenAnswer(inv -> stored.isEmpty() ? null : stored.getFirst());
        when(proposals.delete(any())).thenAnswer(inv -> {
            stored.clear();
            return 1;
        });

        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch exited = new CountDownLatch(1);
        AtomicBoolean wasInterrupted = new AtomicBoolean(false);
        when(ai.generateFast(eq(USER), any(), anyList(), anyLong(), any())).thenAnswer(inv -> {
            entered.countDown();
            try {
                Thread.sleep(5000);
            } catch (InterruptedException ex) {
                wasInterrupted.set(true);
                Thread.currentThread().interrupt();
                throw new RuntimeException("interrupted", ex);
            } finally {
                exited.countDown();
            }
            return null;
        });

        ExecutorService asyncExecutor = Executors.newSingleThreadExecutor();
        try {
            var asyncService = new AiEditService(
                ai, TestConfig.properties(TestConfig.stream(false, "", "")), proposals, training, adjustments,
                catalog, nutrition, users, chatUpdates, VALIDATOR_FACTORY.getValidator(), JSON,
                Clock.fixed(NOW, ZoneOffset.UTC), new NoOpTransactionManager(), asyncExecutor);

            var created = asyncService.submit(USER, new CreateEditRequest(
                EditTargetType.TRAINING_PLAN, planId, "改成哑铃卧推", "Asia/Shanghai"));
            assertTrue(entered.await(2, TimeUnit.SECONDS));

            var stopped = asyncService.stop(USER, created.id());
            assertTrue(stopped.stopped());
            assertNull(stopped.proposal());
            assertTrue(stored.isEmpty());
            assertTrue(exited.await(2, TimeUnit.SECONDS));
            assertTrue(wasInterrupted.get());

            verify(chatUpdates).aiEditEventInTx(eq(USER), eq(created.id()), eq("TRAINING_PLAN"), eq(planId), eq("胸部训练"), eq("DISCARDED"), isNull());
            verify(chatUpdates, never()).aiEditEventInTx(eq(USER), eq(created.id()), any(), any(), any(), eq("FAILED"), any());
        } finally {
            asyncExecutor.shutdownNow();
        }
    }

    @Test
    void stopDuringRefineRestoresPreviousReadyProposal() throws Exception {
        UUID proposalId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        AiEditProposal row = new AiEditProposal();
        row.id = proposalId;
        row.userId = USER;
        row.targetType = EditTargetType.TRAINING_PLAN.code();
        row.targetId = planId;
        row.targetKey = planId.toString();
        row.targetName = "胸部训练";
        row.timeZone = "Asia/Shanghai";
        row.baseVersion = 1L;
        row.status = EditProposalStatus.GENERATING.code();
        row.turnCount = 2;
        row.summary = "第一轮修改说明";
        row.beforeJson = "{}";
        row.afterJson = "{\"name\":\"胸部训练\"}";
        row.diffJson = "[{\"group\":\"动作\",\"label\":\"杠铃卧推\",\"kind\":\"CHANGED\",\"before\":\"60kg\",\"after\":\"65kg\",\"details\":[]}]";
        row.applyPayload = "{\"name\":\"胸部训练\",\"notes\":\"\",\"exercises\":[]}";
        row.turnsJson = JSON.writeValueAsString(List.of(
            new EditTurnView(1, "卧推加到65kg", "第一轮修改说明", NOW.minusSeconds(30)),
            new EditTurnView(2, "再加一组飞鸟", "", NOW)));
        row.createdAt = NOW.minusSeconds(30);
        row.updatedAt = NOW;
        row.expiresAt = NOW.plusSeconds(3600);

        when(proposals.selectOne(any())).thenReturn(row);

        var stopped = service.stop(USER, proposalId);
        assertTrue(stopped.stopped());
        assertNotNull(stopped.proposal());
        assertEquals(EditProposalStatus.READY, stopped.proposal().status());
        assertEquals(1, stopped.proposal().turnCount());
        assertEquals(1, stopped.proposal().turns().size());
        assertEquals("卧推加到65kg", stopped.proposal().turns().getFirst().instruction());
        verify(proposals, never()).delete(any());
        verify(chatUpdates).aiEditEventInTx(eq(USER), eq(proposalId), eq("TRAINING_PLAN"), eq(planId), eq("胸部训练"), eq("READY"), isNull());
    }

    @Test
    void stopWhenAlreadyReadyReturnsUnstoppedCurrentProposal() {
        UUID proposalId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        AiEditProposal row = new AiEditProposal();
        row.id = proposalId;
        row.userId = USER;
        row.targetType = EditTargetType.TRAINING_PLAN.code();
        row.targetId = planId;
        row.targetKey = planId.toString();
        row.targetName = "胸部训练";
        row.timeZone = "Asia/Shanghai";
        row.baseVersion = 1L;
        row.status = EditProposalStatus.READY.code();
        row.turnCount = 1;
        row.summary = "第一轮修改说明";
        row.beforeJson = "{}";
        row.afterJson = "{\"name\":\"胸部训练\"}";
        row.diffJson = "[]";
        row.applyPayload = "{}";
        row.turnsJson = JSON.writeValueAsString(List.of(
            new EditTurnView(1, "卧推加到65kg", "第一轮修改说明", NOW)));
        row.createdAt = NOW;
        row.updatedAt = NOW;
        row.expiresAt = NOW.plusSeconds(3600);

        when(proposals.selectOne(any())).thenReturn(row);

        var stopped = service.stop(USER, proposalId);
        assertFalse(stopped.stopped());
        assertNotNull(stopped.proposal());
        assertEquals(EditProposalStatus.READY, stopped.proposal().status());
        verify(proposals, times(1)).update(isNull(), any());
        verify(proposals, never()).delete(any());
        verify(chatUpdates, never()).aiEditEventInTx(any(), any(), any(), any(), any(), any(), any());
    }

    @SuppressWarnings("unchecked")
    private void stubFastJson(String rawJson) {
        when(ai.generateFast(eq(USER), any(), anyList(), anyLong(), any()))
            .thenAnswer(inv -> {
                Function<String, Object> decoder = inv.getArgument(4);
                return decoder.apply(rawJson);
            });
    }

    private static PlanningCandidate candidate(UUID id, String name, RecordType rt) {
        return new PlanningCandidate(id, name, name, Origin.SYSTEM, rt,
            List.of(Muscle.CHEST), List.of(Equipment.BARBELL), Category.STRENGTH, "BEGINNER", "");
    }

    private static Detail detail(UUID id, String name, RecordType rt) {
        return new Detail(id, name, name, Origin.SYSTEM, Status.ACTIVE, List.of(),
            List.of(Muscle.CHEST), List.of(), List.of(Equipment.BARBELL), Category.STRENGTH, rt,
            "动作教学", "", "", false, null, List.of(), Instant.now(), "system", "src",
            "BEGINNER", Map.of(), null, null);
    }

    private static final class DirectExecutorService extends AbstractExecutorService {
        @Override public void shutdown() {}
        @Override public List<Runnable> shutdownNow() { return List.of(); }
        @Override public boolean isShutdown() { return false; }
        @Override public boolean isTerminated() { return false; }
        @Override public boolean awaitTermination(long timeout, TimeUnit unit) { return true; }
        @Override public void execute(Runnable command) { command.run(); }
    }

    private static final class NoOpTransactionManager implements PlatformTransactionManager {
        @Override public TransactionStatus getTransaction(TransactionDefinition definition) { return new SimpleTransactionStatus(); }
        @Override public void commit(TransactionStatus status) {}
        @Override public void rollback(TransactionStatus status) {}
    }
}
