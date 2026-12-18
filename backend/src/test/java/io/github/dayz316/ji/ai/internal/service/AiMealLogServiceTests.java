package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealLogStatus;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ParsedMealItem;
import io.github.dayz316.ji.ai.internal.service.AiModels.Plan;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.nutrition.api.NutritionAgentAccess;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealEntrySource;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealInput;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealView;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionConfidence;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;
import io.github.dayz316.ji.nutrition.api.NutritionModels.Targets;
import io.github.dayz316.ji.nutrition.api.NutritionQueries;
import io.github.dayz316.ji.nutrition.api.NutritionQueries.DailyContext;
import io.github.dayz316.ji.nutrition.api.NutritionQueries.MealSummary;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.i18n.LocaleContextHolder;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.AbstractExecutorService;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class AiMealLogServiceTests {
    private static final ValidatorFactory VALIDATOR_FACTORY = Validation.buildDefaultValidatorFactory();
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Instant NOW = Instant.parse("2026-12-11T08:00:00Z");
    private static final LocalDate DATE = LocalDate.of(2026, 12, 11);

    private AiService ai;
    private NutritionQueries nutritionQueries;
    private NutritionAgentAccess nutritionAccess;
    private ChatUpdates chatUpdates;
    private AiInlineService inline;
    private UserDirectory users;
    private Clock clock;

    @AfterAll
    static void closeValidator() {
        VALIDATOR_FACTORY.close();
    }

    @BeforeEach
    void setUp() {
        ai = mock(AiService.class);
        nutritionQueries = mock(NutritionQueries.class);
        nutritionAccess = mock(NutritionAgentAccess.class);
        chatUpdates = mock(ChatUpdates.class);
        users = mock(UserDirectory.class);
        clock = Clock.fixed(NOW, ZoneOffset.UTC);

        inline = new AiInlineService(
            ai,
            mock(TrainingAgentAccess.class),
            mock(TrainingStatusQueries.class),
            mock(TrainingPlanning.class),
            mock(ExerciseCatalog.class),
            mock(TrainingProfileQueries.class),
            nutritionQueries,
            VALIDATOR_FACTORY.getValidator(),
            JSON);

        when(ai.selectedTarget(any(), eq(Workload.FAST_STRUCTURED)))
            .thenReturn(new Target(Source.BUILTIN, null));
        when(ai.plan(any())).thenReturn(planWithPoints(100L, false));
        when(nutritionQueries.dailyContext(any(), any(), any()))
            .thenReturn(new DailyContext(
                DATE,
                "MAINTAIN",
                2000,
                500,
                new BigDecimal("150"),
                new BigDecimal("40"),
                new BigDecimal("220"),
                new BigDecimal("50"),
                new BigDecimal("60"),
                new BigDecimal("15"),
                List.of(new MealSummary("燕麦牛奶", MealType.BREAKFAST, 320))));
        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
    }

    @AfterEach
    void cleanUpLocale() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    void backgroundSubmitUsesLongDeadlinePreservesOilBaselineAndEmitsNotification() {
        UUID user = UUID.randomUUID();
        UUID createdMealId = UUID.randomUUID();
        var service = new AiMealLogService(
            inline,
            ai,
            new AiProperties(null, null, null, null, null, null, null, null, null),
            nutritionAccess,
            chatUpdates,
            users,
            clock,
            directExecutor());

        var deadlineCaptor = ArgumentCaptor.forClass(Long.class);
        when(ai.generateFast(eq(user), any(), any(), deadlineCaptor.capture(), any()))
            .thenAnswer(invocation -> {
                @SuppressWarnings("unchecked")
                Function<String, MealParseResponse> decoder = invocation.getArgument(4);
                return decoder.apply("""
                    {
                      "mealType": "DINNER",
                      "oilLevel": "LIGHT",
                      "confidence": "HIGH",
                      "title": "香煎鸡胸配糙米",
                      "description": "鸡胸肉约 150g 少油煎制，配糙米饭一碗",
                      "items": [
                        {"name": "鸡胸肉", "grams": 150, "portion": "1 份", "calories": 240, "protein": 36, "carbs": 0, "fat": 8},
                        {"name": "糙米饭", "grams": 180, "portion": "1 碗", "calories": 210, "protein": 4.5, "carbs": 44, "fat": 1.5}
                      ],
                      "note": "少油做法"
                    }
                    """);
            });

        when(nutritionAccess.createMeal(eq(user), any())).thenReturn(new MealView(
            createdMealId,
            DATE,
            MealType.LUNCH,
            "香煎鸡胸配糙米",
            OilLevel.LIGHT,
            MealEntrySource.AI_IMAGE,
            NutritionConfidence.HIGH,
            "鸡胸肉约 150g 少油煎制，配糙米饭一碗",
            null,
            null,
            new Targets(437, new BigDecimal("40.5"), new BigDecimal("44"), new BigDecimal("8.1")),
            "",
            NOW,
            1L,
            List.of()));

        String validPng = "data:image/png;base64," + Base64.getEncoder().encodeToString(
            new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2});
        long before = System.nanoTime();
        var accepted = service.submit(user, new MealParseRequest(
            "午餐备注", validPng, MealType.LUNCH, DATE, "Asia/Shanghai"));

        assertEquals(MealLogStatus.PENDING, accepted.status());
        assertEquals(DATE, accepted.date());
        assertNotNull(accepted.jobId());
        assertTrue(service.pending(user, DATE).items().isEmpty());

        long remainingSeconds = TimeUnit.NANOSECONDS.toSeconds(deadlineCaptor.getValue() - before);
        assertTrue(remainingSeconds >= 590, "expected >= 590s deadline, got " + remainingSeconds);

        var mealInputCaptor = ArgumentCaptor.forClass(MealInput.class);
        verify(nutritionAccess).createMeal(eq(user), mealInputCaptor.capture());
        MealInput saved = mealInputCaptor.getValue();
        assertEquals(accepted.jobId(), saved.operationId());
        assertEquals(MealType.LUNCH, saved.mealType());
        assertEquals(OilLevel.LIGHT, saved.oilLevel());
        assertEquals(MealEntrySource.AI_IMAGE, saved.source());
        assertEquals("鸡胸肉约 150g 少油煎制，配糙米饭一碗", saved.rawInputSnapshot());
        assertEquals(new BigDecimal("240"), saved.items().get(0).baseCaloriesKcal());
        assertEquals(new BigDecimal("8"), saved.items().get(0).baseFatG());

        verify(chatUpdates).mealLogNotice(
            user, accepted.jobId(), createdMealId, DATE, "香煎鸡胸配糙米", 437, true, null);
    }

    @Test
    void failureEmitsFailedNotificationAndReleasesPendingState() {
        UUID user = UUID.randomUUID();
        var service = new AiMealLogService(
            inline,
            ai,
            new AiProperties(null, null, null, null, null, null, null, null, null),
            nutritionAccess,
            chatUpdates,
            users,
            clock,
            directExecutor());

        when(ai.generateFast(eq(user), any(), any(), anyLong(), any()))
            .thenThrow(new ApiProblem(502, "AI_RESPONSE_INVALID", "problem.ai.AI_RESPONSE_INVALID"));

        var accepted = service.submit(user, new MealParseRequest(
            "一碗牛肉面", null, null, DATE, "Asia/Shanghai"));

        assertTrue(service.pending(user, DATE).items().isEmpty());
        verifyNoInteractions(nutritionAccess);
        verify(chatUpdates).mealLogNotice(
            eq(user), eq(accepted.jobId()), isNull(), eq(DATE), isNull(), isNull(), eq(false), eq("AI_RESPONSE_INVALID"));
    }

    @Test
    void preflightRejectsEmptyInputBadImageExhaustedQuotaAndExcessPendingJobs() {
        UUID user = UUID.randomUUID();
        var queued = new ArrayList<Runnable>();
        ExecutorService queuingExecutor = new AbstractExecutorService() {
            @Override public void shutdown() {}
            @Override public List<Runnable> shutdownNow() { return List.of(); }
            @Override public boolean isShutdown() { return false; }
            @Override public boolean isTerminated() { return false; }
            @Override public boolean awaitTermination(long timeout, TimeUnit unit) { return true; }
            @Override public void execute(Runnable command) { queued.add(command); }
        };
        var service = new AiMealLogService(
            inline,
            ai,
            new AiProperties(null, null, null, null, null, null, null, null, null),
            nutritionAccess,
            chatUpdates,
            users,
            clock,
            queuingExecutor);

        ApiProblem emptyErr = assertThrows(ApiProblem.class, () ->
            service.submit(user, new MealParseRequest("  ", null, null, DATE, "Asia/Shanghai")));
        assertEquals(400, emptyErr.status);
        assertEquals("AI_INVALID", emptyErr.code);

        ApiProblem imageErr = assertThrows(ApiProblem.class, () ->
            service.submit(user, new MealParseRequest("", "data:image/gif;base64,R0lGODlh", null, DATE, "Asia/Shanghai")));
        assertEquals(400, imageErr.status);
        assertEquals("AI_IMAGE_INVALID", imageErr.code);

        when(ai.plan(user)).thenReturn(planWithPoints(0L, false));
        ApiProblem quotaErr = assertThrows(ApiProblem.class, () ->
            service.submit(user, new MealParseRequest("鸡腿饭", null, null, DATE, "Asia/Shanghai")));
        assertEquals(429, quotaErr.status);
        assertEquals("AI_QUOTA_EXCEEDED", quotaErr.code);

        when(ai.plan(user)).thenReturn(planWithPoints(100L, false));
        for (int i = 0; i < 5; i++) {
            service.submit(user, new MealParseRequest("餐食 " + i, null, null, DATE, "Asia/Shanghai"));
        }
        assertEquals(5, service.pending(user, DATE).items().size());
        assertEquals(0, service.pending(user, DATE.minusDays(1)).items().size());

        ApiProblem busyErr = assertThrows(ApiProblem.class, () ->
            service.submit(user, new MealParseRequest("第6餐", null, null, DATE, "Asia/Shanghai")));
        assertEquals(503, busyErr.status);
        assertEquals("AI_UPSTREAM_BUSY", busyErr.code);
    }

    @Test
    void submitWithImageRejectsChannelWithoutVisionSupport() {
        UUID user = UUID.randomUUID();
        Target target = new Target(Source.BUILTIN, null);
        when(ai.selectedTarget(user)).thenReturn(target);
        doThrow(new ApiProblem(403, "AI_VISION_UNSUPPORTED", "problem.ai.AI_VISION_UNSUPPORTED"))
            .when(ai).requireVision(user, target);

        byte[] pngBytes = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x00};
        String pngDataUrl = "data:image/png;base64," + Base64.getEncoder().encodeToString(pngBytes);

        var service = new AiMealLogService(
            inline,
            ai,
            new AiProperties(null, null, null, null, null, null, null, null, null),
            nutritionAccess,
            chatUpdates,
            users,
            clock,
            directExecutor());

        ApiProblem visionErr = assertThrows(ApiProblem.class, () ->
            service.submit(user, new MealParseRequest("", pngDataUrl, null, DATE, "Asia/Shanghai")));
        assertEquals(403, visionErr.status);
        assertEquals("AI_VISION_UNSUPPORTED", visionErr.code);
        verify(ai).requireVision(user, target);
        verifyNoInteractions(nutritionAccess);
    }

    private static Plan planWithPoints(long totalPoints, boolean admin) {
        return new Plan(
            MembershipTier.MEMBER,
            true,
            true,
            false,
            true,
            admin,
            totalPoints,
            totalPoints,
            2000L,
            0L,
            50L,
            7,
            null,
            2000L,
            0L,
            NOW,
            NOW.plusSeconds(86400),
            7,
            0L,
            true,
            0,
            0,
            null,
            1L,
            false,
            true);
    }

    private static ExecutorService directExecutor() {
        return new AbstractExecutorService() {
            @Override public void shutdown() {}
            @Override public List<Runnable> shutdownNow() { return List.of(); }
            @Override public boolean isShutdown() { return false; }
            @Override public boolean isTerminated() { return false; }
            @Override public boolean awaitTermination(long timeout, TimeUnit unit) { return true; }
            @Override public void execute(Runnable command) { command.run(); }
        };
    }
}
