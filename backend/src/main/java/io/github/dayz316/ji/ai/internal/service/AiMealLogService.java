package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealLogAcceptedResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealLogStatus;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.PendingMealLogItem;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.PendingMealLogsResponse;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.nutrition.api.NutritionAgentAccess;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealEntrySource;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealInput;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealItemInput;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealView;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.shared.api.RequestIds;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.i18n.LocaleContext;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Asynchronous background AI meal parsing and automatic persistence using the long task timeout.
 */
@Service
public class AiMealLogService {
    private static final Logger log = LoggerFactory.getLogger(AiMealLogService.class);
    private static final int MAX_PENDING_PER_USER = 5;
    private static final int MAX_RAW_SNAPSHOT_LENGTH = 2000;

    private final AiInlineService inline;
    private final AiService ai;
    private final AiProperties properties;
    private final NutritionAgentAccess nutritionAccess;
    private final ChatUpdates chatUpdates;
    private final UserDirectory users;
    private final Clock clock;
    private final ExecutorService taskExecutor;
    private final ConcurrentHashMap<UUID, PendingJob> pending = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, AtomicInteger> pendingCounts = new ConcurrentHashMap<>();

    public AiMealLogService(AiInlineService inline,
                            AiService ai,
                            AiProperties properties,
                            NutritionAgentAccess nutritionAccess,
                            ChatUpdates chatUpdates,
                            UserDirectory users,
                            Clock clock,
                            @Qualifier("aiTaskExecutor") ExecutorService taskExecutor) {
        this.inline = inline;
        this.ai = ai;
        this.properties = properties;
        this.nutritionAccess = nutritionAccess;
        this.chatUpdates = chatUpdates;
        this.users = users;
        this.clock = clock;
        this.taskExecutor = taskExecutor;
    }

    public MealLogAcceptedResponse submit(UUID user, MealParseRequest request) {
        Target target = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
        if (target.source() == Source.BUILTIN) {
            var plan = ai.plan(user);
            if (plan.usesPoints() && !plan.admin() && (plan.totalPoints() == null || plan.totalPoints() < 1)) {
                throw problem(429, "AI_QUOTA_EXCEEDED");
            }
        }
        String text = request.text() == null ? "" : request.text().strip();
        var image = inline.decodeImagePart(request.imageDataUrl());
        if (text.isBlank() && image == null) {
            throw problem(400, "AI_INVALID");
        }
        if (image != null) {
            ai.requireVision(user, target);
        }
        ZoneId zone = inline.parseTimeZone(request.timeZone());
        if (!tryAcquireSlot(user)) {
            throw problem(503, "AI_UPSTREAM_BUSY").retryAfter(5);
        }

        UUID jobId = UUID.randomUUID();
        Instant submittedAt = clock.instant();
        Locale jobLocale = resolveLocale(user);
        LocalDate date = request.date();
        MealType mealTypeHint = request.mealTypeHint();
        pending.put(jobId, new PendingJob(jobId, user, date, submittedAt));
        try {
            taskExecutor.submit(RequestIds.wrap(
                () -> runJob(jobId, user, target, text, image, mealTypeHint, date, zone, submittedAt, jobLocale)));
        } catch (RejectedExecutionException ex) {
            pending.remove(jobId);
            releaseSlot(user);
            throw problem(503, "AI_UPSTREAM_BUSY").retryAfter(5);
        }
        return new MealLogAcceptedResponse(jobId, date, MealLogStatus.PENDING, submittedAt);
    }

    public PendingMealLogsResponse pending(UUID user, LocalDate date) {
        var items = pending.values().stream()
            .filter(job -> job.userId().equals(user) && (date == null || job.date().equals(date)))
            .sorted(Comparator.comparing(PendingJob::submittedAt).thenComparing(PendingJob::jobId))
            .map(job -> new PendingMealLogItem(job.jobId(), job.date(), job.submittedAt()))
            .toList();
        return new PendingMealLogsResponse(date, items);
    }

    private void runJob(UUID jobId, UUID user, Target target, String text, AiUpstream.ImagePart image,
                        MealType mealTypeHint, LocalDate date, ZoneId zone, Instant submittedAt, Locale jobLocale) {
        LocaleContext previousLocale = LocaleContextHolder.getLocaleContext();
        LocaleContextHolder.setLocale(jobLocale);
        try {
            var messages = inline.buildMealParseMessages(user, text, image, mealTypeHint, date, zone);
            long deadline = System.nanoTime() + properties.tasks().activeTimeout().toNanos();
            MealParseResponse parsed = ai.generateFast(user, target, messages, deadline, inline::decodeMealParseResponse);
            MealInput input = toMealInput(jobId, text, image != null, mealTypeHint, date, submittedAt, parsed);
            MealView created = nutritionAccess.createMeal(user, input);
            notifySafely(user, jobId, created.id(), created.mealDate(), created.title(),
                created.totals().caloriesKcal(), true, null);
        } catch (RuntimeException ex) {
            String code = ex instanceof ApiProblem p ? p.code : "AI_GENERATION_FAILED";
            log.warn("Background meal log failed for jobId={}, date={}, code={}", jobId, date, code);
            notifySafely(user, jobId, null, date, null, null, false, code);
        } finally {
            pending.remove(jobId);
            releaseSlot(user);
            if (previousLocale == null) {
                LocaleContextHolder.resetLocaleContext();
            } else {
                LocaleContextHolder.setLocaleContext(previousLocale);
            }
        }
    }

    private MealInput toMealInput(UUID jobId, String text, boolean hasImage, MealType mealTypeHint, LocalDate date,
                                  Instant submittedAt, MealParseResponse parsed) {
        var items = parsed.items().stream()
            .map(item -> new MealItemInput(
                item.name(),
                item.estimatedGrams(),
                item.portionLabel(),
                item.caloriesKcal(),
                item.proteinG(),
                item.carbsG(),
                item.fatG(),
                item.caloriesKcal(),
                item.fatG()))
            .toList();
        return new MealInput(
            jobId,
            clock.instant(),
            date,
            mealTypeHint != null ? mealTypeHint : parsed.mealType(),
            parsed.title(),
            parsed.oilLevel(),
            hasImage ? MealEntrySource.AI_IMAGE : MealEntrySource.AI_TEXT,
            parsed.confidence(),
            snapshot(parsed.description(), text),
            null,
            items,
            "",
            submittedAt,
            false,
            "",
            0L);
    }

    private static String snapshot(String description, String text) {
        String preferred = description == null ? "" : description.strip();
        String source = preferred.isEmpty() ? (text == null ? "" : text.strip()) : preferred;
        if (source.isEmpty()) {
            return null;
        }
        return source.length() <= MAX_RAW_SNAPSHOT_LENGTH ? source : source.substring(0, MAX_RAW_SNAPSHOT_LENGTH);
    }

    private boolean tryAcquireSlot(UUID user) {
        var acquired = new AtomicBoolean(false);
        pendingCounts.compute(user, (ignored, count) -> {
            if (count == null) {
                acquired.set(true);
                return new AtomicInteger(1);
            }
            if (count.get() < MAX_PENDING_PER_USER) {
                count.incrementAndGet();
                acquired.set(true);
            }
            return count;
        });
        return acquired.get();
    }

    private void releaseSlot(UUID user) {
        pendingCounts.computeIfPresent(user, (ignored, count) -> count.decrementAndGet() <= 0 ? null : count);
    }

    private Locale resolveLocale(UUID user) {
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

    private void notifySafely(UUID user, UUID operationId, UUID mealId, LocalDate mealDate, String mealTitle,
                              Integer caloriesKcal, boolean succeeded, String failureCode) {
        try {
            chatUpdates.mealLogNotice(user, operationId, mealId, mealDate, mealTitle, caloriesKcal, succeeded, failureCode);
        } catch (RuntimeException ex) {
            log.warn("Failed to emit meal log notification for operationId={}, error={}",
                operationId, ex.getClass().getSimpleName());
        }
    }

    private record PendingJob(UUID jobId, UUID userId, LocalDate date, Instant submittedAt) {
    }
}
