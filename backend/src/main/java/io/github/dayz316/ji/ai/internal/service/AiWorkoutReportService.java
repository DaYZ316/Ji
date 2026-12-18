package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.ai.internal.entity.AiWorkoutReport;
import io.github.dayz316.ji.ai.internal.mapper.AiWorkoutReportMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.NutritionAdvice;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.NutritionOption;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.PendingTodayReportsResponse;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.PendingWorkoutReportItem;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.RecoveryAdvice;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.ReportStatus;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.StoredReportPayload;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.WorkoutAiReportView;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.WorkoutReportAiOutput;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.WorkoutReportStateResponse;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.nutrition.api.NutritionQueries;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.shared.api.RequestIds;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels.Session;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import jakarta.validation.Validator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.i18n.LocaleContext;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

@Service
public class AiWorkoutReportService {
    private static final Logger log = LoggerFactory.getLogger(AiWorkoutReportService.class);
    private static final int SCHEMA_VERSION = 1;
    private static final long REPORT_DEADLINE_NANOS = 30_000_000_000L;
    private static final Pattern TRAILING_PUNCTUATION = Pattern.compile("[。.，,、；;：:\\s]+$");

    private final AiService ai;
    private final TrainingAgentAccess training;
    private final TrainingStatusQueries statusQueries;
    private final TrainingProfileQueries profiles;
    private final NutritionQueries nutrition;
    private final AiWorkoutReportMapper reports;
    private final ChatUpdates chatUpdates;
    private final UserDirectory users;
    private final Validator validator;
    private final JsonMapper json;
    private final JsonMapper strictJson;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final ExecutorService taskExecutor;
    private final Set<UUID> inFlight = ConcurrentHashMap.newKeySet();

    public AiWorkoutReportService(AiService ai,
                                  TrainingAgentAccess training,
                                  TrainingStatusQueries statusQueries,
                                  TrainingProfileQueries profiles,
                                  NutritionQueries nutrition,
                                  AiWorkoutReportMapper reports,
                                  ChatUpdates chatUpdates,
                                  UserDirectory users,
                                  Validator validator,
                                  JsonMapper json,
                                  Clock clock,
                                  PlatformTransactionManager manager,
                                  @Qualifier("aiTaskExecutor") ExecutorService taskExecutor) {
        this.ai = ai;
        this.training = training;
        this.statusQueries = statusQueries;
        this.profiles = profiles;
        this.nutrition = nutrition;
        this.reports = reports;
        this.chatUpdates = chatUpdates;
        this.users = users;
        this.validator = validator;
        this.json = json;
        this.strictJson = json.rebuild()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
        this.taskExecutor = taskExecutor;
    }

    public WorkoutReportStateResponse state(UUID user, UUID workoutId) {
        training.session(user, workoutId);
        var existing = findOwned(user, workoutId);
        if (existing != null) {
            return new WorkoutReportStateResponse(ReportStatus.READY, toView(existing));
        }
        if (inFlight.contains(workoutId)) {
            return new WorkoutReportStateResponse(ReportStatus.GENERATING, null);
        }
        return new WorkoutReportStateResponse(ReportStatus.NONE, null);
    }

    public WorkoutReportStateResponse startGenerate(UUID user, UUID workoutId, String rawTimeZone) {
        ZoneId zone = parseZone(rawTimeZone);
        var session = training.session(user, workoutId);
        if (!isReportEligible(session)) {
            throw problem(400, "AI_INVALID");
        }
        var existing = findOwned(user, workoutId);
        if (existing != null) {
            return new WorkoutReportStateResponse(ReportStatus.READY, toView(existing));
        }
        var target = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
        Locale reportLocale = resolveReportLocale(user);
        if (!inFlight.add(workoutId)) {
            return new WorkoutReportStateResponse(ReportStatus.GENERATING, null);
        }
        try {
            taskExecutor.submit(RequestIds.wrap(
                () -> runGenerate(user, workoutId, session.name(), target, zone, reportLocale)));
        } catch (RejectedExecutionException ex) {
            inFlight.remove(workoutId);
            throw problem(503, "AI_UPSTREAM_BUSY");
        }
        return new WorkoutReportStateResponse(ReportStatus.GENERATING, null);
    }

    public PendingTodayReportsResponse pendingToday(UUID user, String rawTimeZone) {
        ZoneId zone = parseZone(rawTimeZone);
        LocalDate today = clock.instant().atZone(zone).toLocalDate();
        var finished = statusQueries.finishedWorkoutsOnDate(user, today, zone.getId());
        if (finished.isEmpty()) {
            return new PendingTodayReportsResponse(today, List.of(), 0);
        }
        var ids = finished.stream().map(TrainingStatusQueries.FinishedWorkoutSummary::workoutId).toList();
        var existingIds = reports.selectList(Wrappers.lambdaQuery(AiWorkoutReport.class)
                .eq(AiWorkoutReport::getUserId, user)
                .in(AiWorkoutReport::getWorkoutId, ids))
            .stream().map(r -> r.workoutId).collect(Collectors.toSet());
        var pending = finished.stream()
            .filter(item -> !existingIds.contains(item.workoutId()) && !inFlight.contains(item.workoutId()))
            .map(item -> new PendingWorkoutReportItem(
                item.workoutId(), item.name(), item.status(), item.startedAt(), item.endedAt(),
                item.completedSets(), item.effectiveSets()))
            .toList();
        return new PendingTodayReportsResponse(today, pending, existingIds.size());
    }

    private void runGenerate(UUID user, UUID workoutId, String workoutName, Target target, ZoneId zone,
                             Locale reportLocale) {
        LocaleContext previousLocale = LocaleContextHolder.getLocaleContext();
        LocaleContextHolder.setLocale(reportLocale);
        try {
            var session = training.session(user, workoutId);
            if (!isReportEligible(session)) {
                return;
            }
            if (findOwned(user, workoutId) != null) {
                return;
            }
            var context = buildContext(user, session, zone);
            String modelName = safeModelName(user, target);
            String systemPrompt = "en".equals(reportLocale.getLanguage())
                ? AiInlinePrompts.WORKOUT_REPORT_EN
                : AiInlinePrompts.WORKOUT_REPORT;
            var messages = List.of(
                new AiUpstream.Message("system", systemPrompt),
                new AiUpstream.Message("user", json.writeValueAsString(context)));
            long deadline = System.nanoTime() + REPORT_DEADLINE_NANOS;
            StoredReportPayload generated = ai.generateFast(user, target, messages, deadline, this::decodeReport);

            boolean saved = Boolean.TRUE.equals(tx.execute(status -> {
                users.lockExisting(user);
                if (!workoutStillExists(user, workoutId)) {
                    return false;
                }
                if (findOwned(user, workoutId) != null) {
                    return false;
                }
                Instant now = clock.instant();
                var row = new AiWorkoutReport();
                row.workoutId = workoutId;
                row.userId = user;
                row.schemaVersion = SCHEMA_VERSION;
                row.payload = json.writeValueAsString(generated);
                row.source = target.source().code();
                row.model = modelName;
                row.generatedAt = now;
                row.updatedAt = now;
                reports.insert(row);
                return true;
            }));
            if (saved) {
                notifySafely(user, workoutId, workoutName, true, null);
            }
        } catch (RuntimeException ex) {
            String code = ex instanceof ApiProblem problem ? problem.code : "AI_GENERATION_FAILED";
            log.warn("Workout report generation failed for workoutId={}, code={}", workoutId, code);
            if (workoutStillExists(user, workoutId) && findOwned(user, workoutId) == null) {
                notifySafely(user, workoutId, workoutName, false, code);
            }
        } finally {
            if (previousLocale == null) {
                LocaleContextHolder.resetLocaleContext();
            } else {
                LocaleContextHolder.setLocaleContext(previousLocale);
            }
            inFlight.remove(workoutId);
        }
    }

    private Locale resolveReportLocale(UUID user) {
        LocaleContext requestContext = LocaleContextHolder.getLocaleContext();
        if (requestContext != null && requestContext.getLocale() != null) {
            return "en".equalsIgnoreCase(requestContext.getLocale().getLanguage())
                ? Locale.ENGLISH
                : Locale.SIMPLIFIED_CHINESE;
        }
        String accountLanguage = users.language(user);
        if (accountLanguage != null && accountLanguage.strip().toLowerCase(Locale.ROOT).startsWith("en")) {
            return Locale.ENGLISH;
        }
        return Locale.SIMPLIFIED_CHINESE;
    }

    private void notifySafely(UUID user, UUID workoutId, String workoutName, boolean succeeded, String failureCode) {
        try {
            chatUpdates.workoutReportNotice(user, workoutId, workoutName, succeeded, failureCode);
        } catch (RuntimeException ex) {
            log.warn("Failed to emit workout report notification for workoutId={}, error={}",
                workoutId, ex.getClass().getSimpleName());
        }
    }

    private boolean workoutStillExists(UUID user, UUID workoutId) {
        try {
            training.session(user, workoutId);
            return true;
        } catch (ApiProblem ex) {
            if (ex.status == 404) {
                return false;
            }
            throw ex;
        }
    }

    private LinkedHashMap<String, Object> buildContext(UUID user, Session session, ZoneId zone) {
        var report = statusQueries.workoutReport(user, session.id());
        var profile = profiles.trainingProfile(user);
        LocalDate workoutDate = session.startedAt().atZone(zone).toLocalDate();
        LocalDate today = clock.instant().atZone(zone).toLocalDate();
        var load = statusQueries.dailyTrainingLoad(user, workoutDate, zone.getId());
        NutritionQueries.DailyContext dailyNutrition = null;
        try {
            dailyNutrition = nutrition.dailyContext(user, today, zone.getId());
        } catch (RuntimeException ignored) {
            // Optional nutrition context falls back cleanly when unavailable.
        }

        var exercises = session.exercises().stream().map(item -> {
            var completedSets = item.sets().stream()
                .filter(s -> s.status() == SetStatus.COMPLETED)
                .map(s -> {
                    var setMap = new LinkedHashMap<String, Object>();
                    setMap.put("setType", s.setType());
                    setMap.put("actual", s.actual());
                    setMap.put("target", s.target());
                    if (s.rpe() != null) {
                        setMap.put("rpe", s.rpe());
                    }
                    if (s.previous() != null) {
                        setMap.put("previous", s.previous().values());
                    }
                    return setMap;
                })
                .toList();
            var skippedCount = item.sets().stream().filter(s -> s.status() == SetStatus.SKIPPED).count();
            var unfinishedCount = item.sets().stream().filter(s -> s.status() == SetStatus.UNFINISHED).count();

            var entry = new LinkedHashMap<String, Object>();
            entry.put("name", item.name());
            entry.put("recordType", item.recordType());
            if (item.notes() != null && !item.notes().isBlank()) {
                entry.put("notes", item.notes());
            }
            entry.put("completedSets", completedSets);
            entry.put("skippedSets", skippedCount);
            entry.put("unfinishedSets", unfinishedCount);
            return entry;
        }).toList();

        var actualRests = session.rests().stream()
            .filter(r -> r.actualSeconds() != null && r.actualSeconds().signum() >= 0)
            .toList();
        BigDecimal avgRestSeconds = actualRests.isEmpty()
            ? null
            : actualRests.stream()
                .map(r -> r.actualSeconds())
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(actualRests.size()), 1, RoundingMode.HALF_UP);

        var workoutMeta = new LinkedHashMap<String, Object>();
        workoutMeta.put("name", session.name());
        workoutMeta.put("status", session.status());
        workoutMeta.put("endedEarly", session.status() == WorkoutStatus.ENDED_EARLY);
        if (session.notes() != null && !session.notes().isBlank()) {
            workoutMeta.put("notes", session.notes());
        }
        workoutMeta.put("restCount", actualRests.size());
        if (avgRestSeconds != null) {
            workoutMeta.put("averageRestSeconds", avgRestSeconds);
        }

        var context = new LinkedHashMap<String, Object>();
        context.put("timeZone", zone.getId());
        context.put("workoutDate", workoutDate);
        context.put("todayDate", today);
        context.put("workout", workoutMeta);
        context.put("report", report);
        context.put("exercises", exercises);
        context.put("profile", profile);
        context.put("dailyTrainingLoad", load);
        if (dailyNutrition != null) {
            var nutritionMap = new LinkedHashMap<String, Object>();
            nutritionMap.put("goal", dailyNutrition.goal());
            nutritionMap.put("targetCaloriesKcal", dailyNutrition.targetCaloriesKcal());
            nutritionMap.put("consumedCaloriesKcal", dailyNutrition.consumedCaloriesKcal());
            nutritionMap.put("remainingCaloriesKcal",
                dailyNutrition.targetCaloriesKcal() - dailyNutrition.consumedCaloriesKcal());
            nutritionMap.put("targetProteinG", dailyNutrition.targetProteinG());
            nutritionMap.put("consumedProteinG", dailyNutrition.consumedProteinG());
            nutritionMap.put("remainingProteinG",
                dailyNutrition.targetProteinG().subtract(dailyNutrition.consumedProteinG()));
            nutritionMap.put("targetCarbsG", dailyNutrition.targetCarbsG());
            nutritionMap.put("consumedCarbsG", dailyNutrition.consumedCarbsG());
            nutritionMap.put("targetFatG", dailyNutrition.targetFatG());
            nutritionMap.put("consumedFatG", dailyNutrition.consumedFatG());
            nutritionMap.put("recentMeals", dailyNutrition.recentMeals());
            context.put("nutritionToday", nutritionMap);
        }
        return context;
    }

    private StoredReportPayload decodeReport(String content) {
        var output = strictDecode(content, WorkoutReportAiOutput.class);
        String headline = cleanLine(output.headline(), true);
        String overallReview = cleanLine(output.overallReview(), false);
        List<String> highlights = output.highlights().stream()
            .map(item -> cleanLine(item, false))
            .filter(s -> !s.isBlank())
            .toList();
        List<String> improvements = output.improvements().stream()
            .map(item -> cleanLine(item, false))
            .filter(s -> !s.isBlank())
            .toList();
        var rawNutrition = output.nutrition();
        String timingTip = cleanLine(rawNutrition.timingTip(), false);
        var options = rawNutrition.options().stream()
            .map(opt -> new NutritionOption(
                cleanLine(opt.title(), true),
                opt.caloriesKcal(),
                scale1(opt.proteinG()),
                scale1(opt.carbsG()),
                scale1(opt.fatG()),
                cleanLine(opt.note(), false)))
            .toList();
        var rawRecovery = output.recovery();
        String restWindow = cleanLine(rawRecovery.restWindow(), false);
        List<String> tips = rawRecovery.tips().stream()
            .map(item -> cleanLine(item, false))
            .filter(s -> !s.isBlank())
            .toList();
        if (headline.isBlank() || overallReview.isBlank() || highlights.size() < 2
            || improvements.isEmpty() || timingTip.isBlank() || options.size() < 2
            || restWindow.isBlank() || tips.size() < 2) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        for (var opt : options) {
            if (opt.title().isBlank() || opt.note().isBlank()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
        }
        var nutritionAdvice = new NutritionAdvice(
            rawNutrition.caloriesKcal(),
            scale1(rawNutrition.proteinG()),
            scale1(rawNutrition.carbsG()),
            scale1(rawNutrition.fatG()),
            timingTip,
            options);
        var recoveryAdvice = new RecoveryAdvice(restWindow, tips);
        return new StoredReportPayload(headline, overallReview, highlights, improvements, nutritionAdvice, recoveryAdvice);
    }

    private <T> T strictDecode(String content, Class<T> type) {
        if (content == null) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        try {
            String value = content.strip();
            if (value.startsWith("```")) {
                int start = value.indexOf('\n');
                if (start < 0 || !value.endsWith("```")) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                value = value.substring(start + 1, value.length() - 3).strip();
            }
            var result = strictJson.readValue(value, type);
            if (result == null || !validator.validate(result).isEmpty()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            return result;
        } catch (RuntimeException e) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    private AiWorkoutReport findOwned(UUID user, UUID workoutId) {
        return reports.selectOne(Wrappers.lambdaQuery(AiWorkoutReport.class)
            .eq(AiWorkoutReport::getWorkoutId, workoutId)
            .eq(AiWorkoutReport::getUserId, user));
    }

    private WorkoutAiReportView toView(AiWorkoutReport row) {
        var payload = json.readValue(row.payload, StoredReportPayload.class);
        return new WorkoutAiReportView(
            row.workoutId,
            payload.headline(),
            payload.overallReview(),
            payload.highlights(),
            payload.improvements(),
            payload.nutrition(),
            payload.recovery(),
            row.generatedAt);
    }

    private String safeModelName(UUID user, Target target) {
        try {
            String model = ai.modelOf(user, target);
            if (model != null && !model.isBlank()) {
                String clean = model.strip();
                return clean.length() > 160 ? clean.substring(0, 160) : clean;
            }
        } catch (RuntimeException ignored) {
            // Fall back to sentinel below so persistence never fails on model display metadata.
        }
        return "default";
    }

    private static boolean isReportEligible(Session session) {
        if (session.quickLogged() || session.status().open() || session.status() == WorkoutStatus.ABANDONED) {
            return false;
        }
        return session.exercises().stream()
            .flatMap(e -> e.sets().stream())
            .anyMatch(s -> s.status() == SetStatus.COMPLETED);
    }

    private static ZoneId parseZone(String rawTimeZone) {
        String text = rawTimeZone == null || rawTimeZone.isBlank() ? "UTC" : rawTimeZone.strip();
        try {
            return ZoneId.of(text);
        } catch (DateTimeException ex) {
            throw problem(400, "AI_INVALID");
        }
    }

    private static String cleanLine(String raw, boolean stripTrailingPunctuation) {
        if (raw == null) {
            return "";
        }
        String text = raw.strip();
        return stripTrailingPunctuation ? TRAILING_PUNCTUATION.matcher(text).replaceAll("").strip() : text;
    }

    private static BigDecimal scale1(BigDecimal value) {
        return value.setScale(1, RoundingMode.HALF_UP);
    }
}
