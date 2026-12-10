package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.mapper.AiWorkoutReportMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.NutritionAdvice;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.NutritionOption;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.RecoveryAdvice;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.StoredReportPayload;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries.Body;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.nutrition.api.NutritionQueries;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels.MuscleSetCount;
import io.github.dayz316.ji.training.api.TrainingModels.Session;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.SetView;
import io.github.dayz316.ji.training.api.TrainingModels.Values;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutItem;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutReport;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.DailyTrainingLoad;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.LoadLevel;
import jakarta.validation.Validator;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.AbstractExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AiWorkoutReportServiceLocaleTests {
    private static final Instant NOW = Instant.parse("2026-12-10T02:00:00Z");

    private final JsonMapper json = JsonMapper.builder().build();

    @AfterEach
    void resetLocaleContext() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    void startGenerateBindsSimplifiedChineseLocaleInWorkerAndRestoresPreviousLocale() {
        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
        var workerInitialLocale = new AtomicReference<>(Locale.US);
        var workerLocaleAfterRun = new AtomicReference<Locale>();
        var sessionLocale = new AtomicReference<Locale>();
        var reportLocale = new AtomicReference<Locale>();
        var capturedMessages = new AtomicReference<List<AiUpstream.Message>>();

        runReportGeneration(
            null,
            workerInitialLocale,
            workerLocaleAfterRun,
            sessionLocale,
            reportLocale,
            capturedMessages);

        assertEquals(Locale.SIMPLIFIED_CHINESE, sessionLocale.get());
        assertEquals(Locale.SIMPLIFIED_CHINESE, reportLocale.get());
        assertEquals(Locale.US, workerLocaleAfterRun.get());
        List<AiUpstream.Message> messages = capturedMessages.get();
        assertEquals(2, messages.size());
        assertEquals(AiInlinePrompts.WORKOUT_REPORT, messages.get(0).content());
        assertTrue(messages.get(1).content().contains("卷腹机"));
        assertFalse(messages.get(1).content().contains("Ab Crunch Machine"));
    }

    @Test
    void startGenerateBindsEnglishLocaleAndEnglishPromptWhenRequestIsEnglish() {
        LocaleContextHolder.setLocale(Locale.ENGLISH);
        var workerInitialLocale = new AtomicReference<Locale>(null);
        var workerLocaleAfterRun = new AtomicReference<Locale>();
        var sessionLocale = new AtomicReference<Locale>();
        var reportLocale = new AtomicReference<Locale>();
        var capturedMessages = new AtomicReference<List<AiUpstream.Message>>();

        var executor = runReportGeneration(
            "zh-CN",
            workerInitialLocale,
            workerLocaleAfterRun,
            sessionLocale,
            reportLocale,
            capturedMessages);

        assertEquals(Locale.ENGLISH, sessionLocale.get());
        assertEquals(Locale.ENGLISH, reportLocale.get());
        assertNull(executor.afterContext);
        List<AiUpstream.Message> messages = capturedMessages.get();
        assertEquals(2, messages.size());
        assertEquals(AiInlinePrompts.WORKOUT_REPORT_EN, messages.get(0).content());
        assertTrue(messages.get(1).content().contains("Ab Crunch Machine"));
    }

    @Test
    void startGenerateFallsBackToAccountLanguageWhenNoRequestLocale() {
        verifyAccountFallback("zh-CN", Locale.SIMPLIFIED_CHINESE, AiInlinePrompts.WORKOUT_REPORT);
        verifyAccountFallback("en-US", Locale.ENGLISH, AiInlinePrompts.WORKOUT_REPORT_EN);
        verifyAccountFallback(null, Locale.SIMPLIFIED_CHINESE, AiInlinePrompts.WORKOUT_REPORT);
    }

    private void verifyAccountFallback(String accountLanguage, Locale expectedLocale, String expectedPrompt) {
        LocaleContextHolder.resetLocaleContext();
        var workerInitialLocale = new AtomicReference<>(Locale.US);
        var workerLocaleAfterRun = new AtomicReference<Locale>();
        var sessionLocale = new AtomicReference<Locale>();
        var reportLocale = new AtomicReference<Locale>();
        var capturedMessages = new AtomicReference<List<AiUpstream.Message>>();

        runReportGeneration(
            accountLanguage,
            workerInitialLocale,
            workerLocaleAfterRun,
            sessionLocale,
            reportLocale,
            capturedMessages);

        assertEquals(expectedLocale, sessionLocale.get());
        assertEquals(expectedLocale, reportLocale.get());
        assertEquals(Locale.US, workerLocaleAfterRun.get());
        assertEquals(expectedPrompt, capturedMessages.get().get(0).content());
    }

    private WorkerThreadExecutor runReportGeneration(String accountLanguage,
                                                     AtomicReference<Locale> workerInitialLocale,
                                                     AtomicReference<Locale> workerLocaleAfterRun,
                                                     AtomicReference<Locale> sessionLocale,
                                                     AtomicReference<Locale> reportLocale,
                                                     AtomicReference<List<AiUpstream.Message>> capturedMessages) {
        UUID user = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID exerciseId = UUID.randomUUID();

        var ai = mock(AiService.class);
        var training = mock(TrainingAgentAccess.class);
        var statusQueries = mock(TrainingStatusQueries.class);
        var profiles = mock(TrainingProfileQueries.class);
        var nutrition = mock(NutritionQueries.class);
        var reports = mock(AiWorkoutReportMapper.class);
        var chatUpdates = mock(ChatUpdates.class);
        var users = mock(UserDirectory.class);
        var validator = mock(Validator.class);
        var txManager = mock(PlatformTransactionManager.class);
        var executor = new WorkerThreadExecutor(workerInitialLocale, workerLocaleAfterRun);

        when(validator.validate(any())).thenReturn(Set.of());
        when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        when(users.language(user)).thenReturn(accountLanguage);
        when(ai.selectedTarget(user, Workload.FAST_STRUCTURED)).thenReturn(new Target(Source.BUILTIN, null));
        when(ai.modelOf(eq(user), any())).thenReturn("test-model");
        when(reports.selectOne(any())).thenReturn(null);
        when(profiles.trainingProfile(user)).thenReturn(new Body(
            "MALE", 28, new BigDecimal("175"), new BigDecimal("70"), NOW,
            "HYPERTROPHY", "INTERMEDIATE", "GYM", null));
        when(statusQueries.dailyTrainingLoad(eq(user), any(LocalDate.class), eq("UTC")))
            .thenReturn(new DailyTrainingLoad(
                LocalDate.of(2026, 12, 10), LoadLevel.LIGHT, 3, new BigDecimal("1950"), 900, List.of(Muscle.CORE)));

        when(training.session(user, workoutId)).thenAnswer(inv -> {
            Locale current = LocaleContextHolder.getLocale();
            sessionLocale.set(current);
            String name = "zh".equalsIgnoreCase(current.getLanguage()) ? "卷腹机" : "Ab Crunch Machine";
            return new Session(
                workoutId,
                null,
                "核心训练",
                "",
                WorkoutStatus.COMPLETED,
                1L,
                NOW.minusSeconds(900),
                NOW,
                NOW,
                List.of(new WorkoutItem(
                    UUID.randomUUID(),
                    exerciseId,
                    name,
                    RecordType.WEIGHT_REPS,
                    60,
                    "",
                    null,
                    List.of(new SetView(
                        UUID.randomUUID(),
                        0,
                        SetStatus.COMPLETED,
                        new Values(10, new BigDecimal("65"), null, null),
                        new Values(10, new BigDecimal("65"), null, null),
                        60,
                        NOW.minusSeconds(600),
                        NOW.minusSeconds(540))))),
                List.of(),
                List.of());
        });

        when(statusQueries.workoutReport(user, workoutId)).thenAnswer(inv -> {
            Locale current = LocaleContextHolder.getLocale();
            reportLocale.set(current);
            return new WorkoutReport(
                workoutId,
                WorkoutStatus.COMPLETED,
                NOW.minusSeconds(900),
                NOW,
                900L,
                900L,
                1,
                1,
                0,
                0,
                new BigDecimal("650"),
                List.of(),
                List.of(new MuscleSetCount(Muscle.CORE, 1, 0)));
        });

        when(ai.generateFast(eq(user), any(), any(), anyLong(), any())).thenAnswer(inv -> {
            @SuppressWarnings("unchecked")
            List<AiUpstream.Message> messages = inv.getArgument(2);
            capturedMessages.set(new ArrayList<>(messages));
            return new StoredReportPayload(
                "Core session complete",
                "Completed core session.",
                List.of("Highlight 1", "Highlight 2"),
                List.of("Improvement 1"),
                new NutritionAdvice(
                    300,
                    new BigDecimal("25.0"),
                    new BigDecimal("35.0"),
                    new BigDecimal("5.0"),
                    "Refuel soon.",
                    List.of(
                        new NutritionOption("Option 1", 220, new BigDecimal("24.0"), new BigDecimal("25.0"),
                            new BigDecimal("2.0"), "Note 1"),
                        new NutritionOption("Option 2", 300, new BigDecimal("28.0"), new BigDecimal("32.0"),
                            new BigDecimal("5.0"), "Note 2"))),
                new RecoveryAdvice("48 hours", List.of("Tip 1", "Tip 2")));
        });

        var service = new AiWorkoutReportService(
            ai,
            training,
            statusQueries,
            profiles,
            nutrition,
            reports,
            chatUpdates,
            users,
            validator,
            json,
            Clock.fixed(NOW, ZoneOffset.UTC),
            txManager,
            executor);

        service.startGenerate(user, workoutId, "UTC");
        return executor;
    }

    private static final class WorkerThreadExecutor extends AbstractExecutorService {
        private final AtomicReference<Locale> initialLocale;
        private final AtomicReference<Locale> afterLocale;
        private volatile org.springframework.context.i18n.LocaleContext afterContext;

        private WorkerThreadExecutor(AtomicReference<Locale> initialLocale, AtomicReference<Locale> afterLocale) {
            this.initialLocale = initialLocale;
            this.afterLocale = afterLocale;
        }

        @Override
        public void execute(Runnable command) {
            Locale init = initialLocale.get();
            if (init == null) {
                LocaleContextHolder.resetLocaleContext();
            } else {
                LocaleContextHolder.setLocale(init);
            }
            try {
                command.run();
            } finally {
                afterContext = LocaleContextHolder.getLocaleContext();
                afterLocale.set(afterContext == null ? null : afterContext.getLocale());
                LocaleContextHolder.resetLocaleContext();
            }
        }

        @Override
        public void shutdown() {
        }

        @Override
        public List<Runnable> shutdownNow() {
            return List.of();
        }

        @Override
        public boolean isShutdown() {
            return false;
        }

        @Override
        public boolean isTerminated() {
            return false;
        }

        @Override
        public boolean awaitTermination(long timeout, TimeUnit unit) {
            return true;
        }
    }
}
