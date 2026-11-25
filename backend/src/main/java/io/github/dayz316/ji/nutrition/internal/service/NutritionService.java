package io.github.dayz316.ji.nutrition.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.TrainingProfileUpdates;
import io.github.dayz316.ji.nutrition.api.NutritionModels.*;
import io.github.dayz316.ji.nutrition.api.NutritionQueries;
import io.github.dayz316.ji.nutrition.internal.entity.*;
import io.github.dayz316.ji.nutrition.internal.mapper.*;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.LoadLevel;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.nutrition.internal.service.NutritionRules.*;

@Service
public class NutritionService implements NutritionQueries {
    private static final int MAX_TEMPLATES = 50;
    private static final int MAX_ITEMS = 30;

    private final NutritionProfileMapper profiles;
    private final PersonalMealTemplateMapper templates;
    private final PersonalMealTemplateItemMapper templateItems;
    private final MealEntryMapper meals;
    private final MealEntryItemMapper mealItems;
    private final BodyWeightEntryMapper weights;
    private final NutritionOperations operations;
    private final TrainingProfileQueries trainingProfiles;
    private final TrainingProfileUpdates trainingProfileUpdates;
    private final TrainingStatusQueries trainingStatus;
    private final Clock clock;

    public NutritionService(NutritionProfileMapper profiles, PersonalMealTemplateMapper templates,
                            PersonalMealTemplateItemMapper templateItems, MealEntryMapper meals,
                            MealEntryItemMapper mealItems, BodyWeightEntryMapper weights,
                            NutritionOperations operations, TrainingProfileQueries trainingProfiles,
                            TrainingProfileUpdates trainingProfileUpdates, TrainingStatusQueries trainingStatus,
                            Clock clock) {
        this.profiles = profiles;
        this.templates = templates;
        this.templateItems = templateItems;
        this.meals = meals;
        this.mealItems = mealItems;
        this.weights = weights;
        this.operations = operations;
        this.trainingProfiles = trainingProfiles;
        this.trainingProfileUpdates = trainingProfileUpdates;
        this.trainingStatus = trainingStatus;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ProfileView profile(UUID user, String timeZone) {
        ZoneId zone = timeZone(timeZone);
        var row = profiles.selectById(user);
        var body = trainingProfiles.trainingProfile(user);
        Targets recommended = recommendation(body);
        AdaptiveTdeeView adaptive = adaptiveTdee(user, LocalDate.now(clock.withZone(zone)), body, row);
        if (row == null) {
            var goal = defaultGoal(body);
            return new ProfileView(goal, recommended.caloriesKcal(), recommended.proteinG(), recommended.carbsG(),
                recommended.fatG(), true, 0, recommended, adaptive);
        }
        return new ProfileView(row.goal, row.targetCaloriesKcal, row.targetProteinG, row.targetCarbsG, row.targetFatG,
            Boolean.TRUE.equals(row.trainingDayBonusEnabled), row.version, recommended, adaptive);
    }

    @Transactional
    public ProfileView saveProfile(UUID user, ProfileInput input, String timeZone) {
        operations.lockUser(user);
        if (operations.replay(user, input.operationId(), "SAVE_PROFILE", input) != null) {
            return profile(user, timeZone);
        }
        var existing = profiles.selectById(user);
        operations.eventTime(input.occurredAt(), null);
        operations.version(existing == null ? 0 : existing.version, input.version());
        Instant now = clock.instant();
        var row = existing == null ? new NutritionProfile() : existing;
        row.userId = user;
        row.goal = input.goal();
        row.targetCaloriesKcal = input.targetCaloriesKcal();
        row.targetProteinG = round1(input.targetProteinG());
        row.targetCarbsG = round1(input.targetCarbsG());
        row.targetFatG = round1(input.targetFatG());
        row.trainingDayBonusEnabled = input.trainingDayBonusEnabled();
        row.version = existing == null ? 1L : existing.version + 1;
        row.updatedAt = now;
        if (existing == null) {
            row.createdAt = now;
            profiles.insert(row);
        } else {
            profiles.updateById(row);
        }
        operations.remember(user, input.operationId(), "SAVE_PROFILE", input, user, input.occurredAt());
        return profile(user, timeZone);
    }

    @Transactional(readOnly = true)
    public DailyView daily(UUID user, LocalDate date, String timeZone) {
        return dailyInternal(user, date, timeZone, true);
    }

    private DailyView dailyInternal(UUID user, LocalDate date, String timeZone, boolean includeWeight) {
        ZoneId zone = timeZone(timeZone);
        if (date == null) {
            throw invalid();
        }
        var profile = profiles.selectById(user);
        var body = profile == null || includeWeight ? trainingProfiles.trainingProfile(user) : null;
        Targets base = profile == null ? recommendation(body)
            : new Targets(profile.targetCaloriesKcal,
            profile.targetProteinG, profile.targetCarbsG, profile.targetFatG);
        boolean bonusEnabled = profile == null || Boolean.TRUE.equals(profile.trainingDayBonusEnabled);
        LoadLevel level = bonusEnabled
            ? trainingStatus.dailyTrainingLoad(user, date, timeZone).level()
            : LoadLevel.NONE;
        TrainingBonus bonus = bonusEnabled ? bonus(level) : TrainingBonus.none();
        Targets effective = add(base, new Targets(bonus.caloriesKcal(), bonus.proteinG(), bonus.carbsG(), bonus.fatG()));
        List<MealView> entries = mealsFor(user, date);
        Targets consumed = entries.stream().map(MealView::totals)
            .reduce(Targets.zero(), NutritionRules::add);
        Targets remaining = subtract(effective, consumed);
        WeightEntryView weightEntry = null;
        BigDecimal latestTrend = null;
        BigDecimal profileWeightKg = null;
        if (includeWeight) {
            List<BodyWeightEntry> history = weightHistory(user, date);
            List<BodyWeightEntry> weighed = weighedOnly(history);
            List<BigDecimal> series = computeEmaSeries(null, samples(weighed));
            latestTrend = series.isEmpty() ? null : series.getLast();
            if (!history.isEmpty() && history.getLast().entryDate.equals(date)) {
                var row = history.getLast();
                weightEntry = entryView(row, row.weightKg == null ? null : latestTrend);
            }
            profileWeightKg = body == null ? null : body.weightKg();
        }
        return new DailyView(date, zone.getId(), base, bonus, effective, consumed, remaining, entries,
            weightEntry, latestTrend, profileWeightKg);
    }

    @Transactional(readOnly = true)
    public CalendarView calendar(UUID user, String month) {
        YearMonth value;
        try {
            value = YearMonth.parse(month);
        } catch (RuntimeException ex) {
            throw invalid();
        }
        LocalDate start = value.atDay(1);
        LocalDate end = value.plusMonths(1).atDay(1);
        var days = meals.calendar(user, start, end).stream()
            .map(row -> new CalendarDay(row.mealDate(), row.mealCount(), row.caloriesKcal()))
            .toList();
        return new CalendarView(value.toString(), days);
    }

    @Transactional
    public MealView createMeal(UUID user, MealInput input) {
        operations.lockUser(user);
        var replay = operations.replay(user, input.operationId(), "CREATE_MEAL", input);
        if (replay != null) {
            return mealView(ownedMeal(user, replay.resourceId), normalizedItems(replay.resourceId));
        }
        operations.eventTime(input.occurredAt(), null);
        requireItems(input.items());
        requireWorkout(user, input.workoutId());
        var normalized = normalize(input.items(), input.oilLevel());
        Targets totals = sum(normalized);
        validateTotals(totals);
        Instant now = clock.instant();
        UUID templateId = null;
        if (input.saveAsTemplate()) {
            templateId = insertTemplate(user, templateName(input), input.mealType(), input.oilLevel(), normalized);
        }
        var entry = new MealEntry();
        entry.id = UUID.randomUUID();
        entry.userId = user;
        entry.mealDate = input.mealDate();
        entry.mealType = input.mealType();
        entry.title = clean(input.title());
        entry.oilLevel = input.oilLevel();
        entry.source = input.source() == null ? MealEntrySource.MANUAL : input.source();
        entry.confidence = input.confidence();
        entry.rawInputSnapshot = blankToNull(input.rawInputSnapshot());
        entry.workoutId = input.workoutId();
        entry.templateId = templateId;
        entry.caloriesKcal = BigDecimal.valueOf(totals.caloriesKcal());
        entry.proteinG = totals.proteinG();
        entry.carbsG = totals.carbsG();
        entry.fatG = totals.fatG();
        entry.notes = clean(input.notes());
        entry.version = 1L;
        entry.eatenAt = input.eatenAt();
        entry.createdAt = now;
        entry.updatedAt = now;
        meals.insert(entry);
        insertMealItems(entry.id, normalized);
        operations.remember(user, input.operationId(), "CREATE_MEAL", input, entry.id, input.occurredAt());
        return mealView(entry, normalizedItems(entry.id));
    }

    @Transactional
    public MealView updateMeal(UUID user, UUID id, MealInput input) {
        operations.lockUser(user);
        String operationKind = "UPDATE_MEAL:" + id;
        if (operations.replay(user, input.operationId(), operationKind, input) != null) {
            return mealView(ownedMeal(user, id), normalizedItems(id));
        }
        var entry = ownedMeal(user, id);
        operations.eventTime(input.occurredAt(), null);
        operations.version(entry.version, input.version());
        requireItems(input.items());
        requireWorkout(user, input.workoutId());
        var normalized = normalize(input.items(), input.oilLevel());
        Targets totals = sum(normalized);
        validateTotals(totals);
        UUID templateId = entry.templateId;
        if (input.saveAsTemplate()) {
            templateId = insertTemplate(user, templateName(input), input.mealType(), input.oilLevel(), normalized);
        }
        entry.mealDate = input.mealDate();
        entry.mealType = input.mealType();
        entry.title = clean(input.title());
        entry.oilLevel = input.oilLevel();
        entry.source = input.source() == null ? entry.source : input.source();
        entry.confidence = input.confidence();
        entry.rawInputSnapshot = blankToNull(input.rawInputSnapshot());
        entry.workoutId = input.workoutId();
        entry.templateId = templateId;
        entry.caloriesKcal = BigDecimal.valueOf(totals.caloriesKcal());
        entry.proteinG = totals.proteinG();
        entry.carbsG = totals.carbsG();
        entry.fatG = totals.fatG();
        entry.notes = clean(input.notes());
        entry.eatenAt = input.eatenAt();
        entry.version = entry.version + 1;
        entry.updatedAt = clock.instant();
        meals.updateById(entry);
        mealItems.delete(Wrappers.lambdaQuery(MealEntryItem.class).eq(MealEntryItem::getMealEntryId, id));
        insertMealItems(id, normalized);
        operations.remember(user, input.operationId(), operationKind, input, id, input.occurredAt());
        return mealView(entry, normalizedItems(id));
    }

    @Transactional
    public void deleteMeal(UUID user, UUID id, Mutation input) {
        operations.lockUser(user);
        String operationKind = "DELETE_MEAL:" + id;
        if (operations.replay(user, input.operationId(), operationKind, input) != null) {
            return;
        }
        var entry = ownedMeal(user, id);
        operations.eventTime(input.occurredAt(), null);
        operations.version(entry.version, input.version());
        meals.deleteById(id);
        operations.remember(user, input.operationId(), operationKind, input, id, input.occurredAt());
    }

    @Transactional(readOnly = true)
    public List<TemplateView> templates(UUID user) {
        var rows = templates.selectList(Wrappers.lambdaQuery(PersonalMealTemplate.class)
            .eq(PersonalMealTemplate::getUserId, user)
            .last("ORDER BY last_used_at DESC NULLS LAST, updated_at DESC, id LIMIT " + MAX_TEMPLATES));
        if (rows.isEmpty()) {
            return List.of();
        }
        var itemsByTemplate = templateItems.selectList(Wrappers.lambdaQuery(PersonalMealTemplateItem.class)
                .in(PersonalMealTemplateItem::getTemplateId, rows.stream().map(t -> t.id).toList())
                .orderByAsc(PersonalMealTemplateItem::getPosition))
            .stream().collect(Collectors.groupingBy(item -> item.templateId));
        return rows.stream().map(row -> templateView(row, itemsByTemplate.getOrDefault(row.id, List.of()))).toList();
    }

    @Transactional
    public TemplateView createTemplate(UUID user, TemplateInput input) {
        operations.lockUser(user);
        var replay = operations.replay(user, input.operationId(), "CREATE_TEMPLATE", input);
        if (replay != null) {
            return templateView(ownedTemplate(user, replay.resourceId), normalizedTemplateItems(replay.resourceId));
        }
        operations.eventTime(input.occurredAt(), null);
        requireItems(input.items());
        var normalized = normalize(input.items(), input.oilLevel());
        UUID id = insertTemplate(user, clean(input.name()), input.defaultMealType(), input.oilLevel(), normalized);
        operations.remember(user, input.operationId(), "CREATE_TEMPLATE", input, id, input.occurredAt());
        return templateView(templates.selectById(id), templateItems.selectList(Wrappers.lambdaQuery(PersonalMealTemplateItem.class)
            .eq(PersonalMealTemplateItem::getTemplateId, id)
            .orderByAsc(PersonalMealTemplateItem::getPosition)));
    }

    @Transactional
    public TemplateView updateTemplate(UUID user, UUID id, TemplateInput input) {
        operations.lockUser(user);
        String operationKind = "UPDATE_TEMPLATE:" + id;
        if (operations.replay(user, input.operationId(), operationKind, input) != null) {
            return templateView(ownedTemplate(user, id), normalizedTemplateItems(id));
        }
        var row = ownedTemplate(user, id);
        operations.eventTime(input.occurredAt(), null);
        operations.version(row.version, input.version());
        requireItems(input.items());
        var normalized = normalize(input.items(), input.oilLevel());
        Targets totals = sum(normalized);
        validateTotals(totals);
        row.name = clean(input.name());
        row.defaultMealType = input.defaultMealType();
        row.oilLevel = input.oilLevel();
        row.caloriesKcal = BigDecimal.valueOf(totals.caloriesKcal());
        row.proteinG = totals.proteinG();
        row.carbsG = totals.carbsG();
        row.fatG = totals.fatG();
        row.version = row.version + 1;
        row.updatedAt = clock.instant();
        templates.updateById(row);
        templateItems.delete(Wrappers.lambdaQuery(PersonalMealTemplateItem.class)
            .eq(PersonalMealTemplateItem::getTemplateId, id));
        insertTemplateItems(id, normalized);
        operations.remember(user, input.operationId(), operationKind, input, id, input.occurredAt());
        return templateView(row, normalizedTemplateItems(id));
    }

    @Transactional
    public void deleteTemplate(UUID user, UUID id, Mutation input) {
        operations.lockUser(user);
        String operationKind = "DELETE_TEMPLATE:" + id;
        if (operations.replay(user, input.operationId(), operationKind, input) != null) {
            return;
        }
        var row = ownedTemplate(user, id);
        operations.eventTime(input.occurredAt(), null);
        operations.version(row.version, input.version());
        templates.deleteById(id);
        operations.remember(user, input.operationId(), operationKind, input, id, input.occurredAt());
    }

    @Transactional
    public MealView logTemplate(UUID user, UUID id, TemplateLogInput input) {
        operations.lockUser(user);
        String operationKind = "LOG_TEMPLATE:" + id;
        var replay = operations.replay(user, input.operationId(), operationKind, input);
        if (replay != null) {
            return mealView(ownedMeal(user, replay.resourceId), normalizedItems(replay.resourceId));
        }
        operations.eventTime(input.occurredAt(), null);
        var row = ownedTemplate(user, id);
        var items = normalizedTemplateItems(id);
        var normalized = items.stream()
            .map(item -> new NormalizedItem(item.name, item.estimatedGrams, item.portionLabel,
                item.caloriesKcal, item.proteinG, item.carbsG, item.fatG, item.baseCaloriesKcal, item.baseFatG))
            .toList();
        Targets totals = sum(normalized);
        Instant now = clock.instant();
        var entry = new MealEntry();
        entry.id = UUID.randomUUID();
        entry.userId = user;
        entry.mealDate = input.mealDate();
        entry.mealType = input.mealType();
        entry.title = row.name;
        entry.oilLevel = row.oilLevel;
        entry.source = MealEntrySource.TEMPLATE;
        entry.templateId = row.id;
        entry.caloriesKcal = BigDecimal.valueOf(totals.caloriesKcal());
        entry.proteinG = totals.proteinG();
        entry.carbsG = totals.carbsG();
        entry.fatG = totals.fatG();
        entry.notes = "";
        entry.version = 1L;
        entry.eatenAt = input.eatenAt();
        entry.createdAt = now;
        entry.updatedAt = now;
        meals.insert(entry);
        insertMealItems(entry.id, normalized);
        row.useCount = row.useCount + 1;
        row.lastUsedAt = input.eatenAt();
        row.version = row.version + 1;
        row.updatedAt = now;
        templates.updateById(row);
        operations.remember(user, input.operationId(), "LOG_TEMPLATE:" + id, input, entry.id, input.occurredAt());
        return mealView(entry, normalizedItems(entry.id));
    }

    @Transactional(readOnly = true)
    public PostWorkoutSuggestion postWorkoutSuggestion(UUID user, UUID workoutId, String timeZone) {
        ZoneId zone = timeZone(timeZone);
        var report = trainingStatus.workoutReport(user, workoutId);
        if (report.status().open() || report.status() == WorkoutStatus.ABANDONED) {
            throw invalid();
        }
        LocalDate date = report.startedAt().atZone(zone).toLocalDate();
        var load = trainingStatus.dailyTrainingLoad(user, date, timeZone);
        var profile = profiles.selectById(user);
        Targets base = profile == null ? recommendation(trainingProfiles.trainingProfile(user))
            : new Targets(profile.targetCaloriesKcal, profile.targetProteinG, profile.targetCarbsG, profile.targetFatG);
        boolean recorded = meals.selectCount(Wrappers.lambdaQuery(MealEntry.class)
            .eq(MealEntry::getUserId, user).eq(MealEntry::getWorkoutId, workoutId)) > 0;
        return new PostWorkoutSuggestion(workoutId, recorded, NutritionRules.postWorkoutSuggestion(load.level(), base),
            NutritionRules.postWorkoutPresets(load.level()));
    }

    @Transactional(readOnly = true)
    public WeightTrendView weightTrend(UUID user, int days, String timeZone) {
        ZoneId zone = timeZone(timeZone);
        if (days < 7 || days > 365) {
            throw invalid();
        }
        LocalDate today = LocalDate.now(clock.withZone(zone));
        LocalDate start = today.minusDays(days - 1L);
        var body = trainingProfiles.trainingProfile(user);
        List<BodyWeightEntry> history = weightHistory(user, today);
        List<BodyWeightEntry> weighed = weighedOnly(history);
        List<BigDecimal> series = computeEmaSeries(null, samples(weighed));
        Map<LocalDate, BigDecimal> trendByDate = new HashMap<>();
        for (int i = 0; i < weighed.size(); i++) {
            trendByDate.put(weighed.get(i).entryDate, series.get(i));
        }
        List<WeightPointView> points = new ArrayList<>();
        for (var row : history) {
            if (!row.entryDate.isBefore(start)) {
                points.add(new WeightPointView(row.entryDate, row.weightKg,
                    row.weightKg == null ? null : trendByDate.get(row.entryDate),
                    row.bodyFatPct, row.chestCm, row.waistCm, row.hipCm, row.armCm, row.thighCm,
                    row.notes, row.version));
            }
        }
        WeightEntryView todayEntry = null;
        if (!history.isEmpty() && history.getLast().entryDate.equals(today)) {
            var row = history.getLast();
            todayEntry = entryView(row, row.weightKg == null ? null : trendByDate.get(today));
        }
        var latest = latestWeight(user);
        WeightEntryView latestEntry = null;
        if (latest != null) {
            BigDecimal latestEntryTrend = !latest.entryDate.isAfter(today) && !series.isEmpty()
                ? series.getLast() : null;
            latestEntry = entryView(latest, latestEntryTrend);
        }
        List<WeightPointView> weighedPoints = points.stream()
            .filter(p -> p.weightKg() != null && p.trendWeightKg() != null)
            .toList();
        BigDecimal startTrend = weighedPoints.isEmpty() ? null : weighedPoints.getFirst().trendWeightKg();
        BigDecimal latestTrend = weighedPoints.isEmpty() ? null : weighedPoints.getLast().trendWeightKg();
        BigDecimal changeKg = null;
        BigDecimal trendChangeKg = null;
        BigDecimal weeklyRateKg = null;
        BigDecimal lowest = null;
        BigDecimal highest = null;
        if (!weighedPoints.isEmpty()) {
            var first = weighedPoints.getFirst();
            var last = weighedPoints.getLast();
            changeKg = round1(last.weightKg().subtract(first.weightKg()));
            trendChangeKg = round1(last.trendWeightKg().subtract(first.trendWeightKg()));
            long span = ChronoUnit.DAYS.between(first.date(), last.date());
            if (span >= 7) {
                weeklyRateKg = round2(trendChangeKg.multiply(BigDecimal.valueOf(7))
                    .divide(BigDecimal.valueOf(span), 6, RoundingMode.HALF_UP));
            }
            for (var point : weighedPoints) {
                if (lowest == null || point.weightKg().compareTo(lowest) < 0) {
                    lowest = point.weightKg();
                }
                if (highest == null || point.weightKg().compareTo(highest) > 0) {
                    highest = point.weightKg();
                }
            }
        }
        AdaptiveTdeeView adaptive = adaptiveTdee(user, today, body, profiles.selectById(user), weighed, series);
        BodyMeasurementsSummary measurements = summarizeMeasurements(history, start);
        return new WeightTrendView(days, start, today, body == null ? null : body.weightKg(),
            todayEntry, latestEntry, startTrend, latestTrend, changeKg, trendChangeKg, weeklyRateKg,
            lowest, highest, points, adaptive, measurements);
    }

    @Transactional
    public WeightEntryView saveWeight(UUID user, LocalDate date, WeightInput input, String timeZone) {
        ZoneId zone = timeZone(timeZone);
        operations.lockUser(user);
        String kind = "SAVE_WEIGHT:" + date;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return weightEntryView(user, ownedWeight(user, date));
        }
        requireWeightDate(date, zone);
        if (input.weightKg() == null && input.bodyFatPct() == null && input.chestCm() == null
            && input.waistCm() == null && input.hipCm() == null && input.armCm() == null
            && input.thighCm() == null) {
            throw invalid();
        }
        operations.eventTime(input.occurredAt(), null);
        var existing = weights.selectOne(Wrappers.lambdaQuery(BodyWeightEntry.class)
            .eq(BodyWeightEntry::getUserId, user).eq(BodyWeightEntry::getEntryDate, date));
        operations.version(existing == null ? 0 : existing.version, input.version());
        Instant now = clock.instant();
        BigDecimal weightKg = roundOptional(input.weightKg());
        BigDecimal bodyFatPct = roundOptional(input.bodyFatPct());
        BigDecimal chestCm = roundOptional(input.chestCm());
        BigDecimal waistCm = roundOptional(input.waistCm());
        BigDecimal hipCm = roundOptional(input.hipCm());
        BigDecimal armCm = roundOptional(input.armCm());
        BigDecimal thighCm = roundOptional(input.thighCm());
        String notes = blankToNull(input.notes());
        var row = existing == null ? new BodyWeightEntry() : existing;
        row.weightKg = weightKg;
        row.bodyFatPct = bodyFatPct;
        row.chestCm = chestCm;
        row.waistCm = waistCm;
        row.hipCm = hipCm;
        row.armCm = armCm;
        row.thighCm = thighCm;
        row.notes = notes;
        row.version = existing == null ? 1L : existing.version + 1;
        row.updatedAt = now;
        if (existing == null) {
            row.id = UUID.randomUUID();
            row.userId = user;
            row.entryDate = date;
            row.createdAt = now;
            weights.insert(row);
        } else {
            weights.update(null, Wrappers.lambdaUpdate(BodyWeightEntry.class)
                .eq(BodyWeightEntry::getId, existing.id)
                .set(BodyWeightEntry::getWeightKg, weightKg)
                .set(BodyWeightEntry::getBodyFatPct, bodyFatPct)
                .set(BodyWeightEntry::getChestCm, chestCm)
                .set(BodyWeightEntry::getWaistCm, waistCm)
                .set(BodyWeightEntry::getHipCm, hipCm)
                .set(BodyWeightEntry::getArmCm, armCm)
                .set(BodyWeightEntry::getThighCm, thighCm)
                .set(BodyWeightEntry::getNotes, notes)
                .set(BodyWeightEntry::getVersion, row.version)
                .set(BodyWeightEntry::getUpdatedAt, now));
        }
        var latest = latestWeight(user);
        if (latest != null && !date.isBefore(latest.entryDate)) {
            trainingProfileUpdates.syncLatestWeightKg(user, latest.weightKg);
        } else if (latest != null && existing != null && existing.weightKg != null && weightKg == null) {
            trainingProfileUpdates.syncLatestWeightKg(user, latest.weightKg);
        }
        operations.remember(user, input.operationId(), kind, input, row.id, input.occurredAt());
        return weightEntryView(user, row);
    }

    @Transactional
    public void deleteWeight(UUID user, LocalDate date, Mutation input) {
        operations.lockUser(user);
        String kind = "DELETE_WEIGHT:" + date;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return;
        }
        var row = ownedWeight(user, date);
        operations.eventTime(input.occurredAt(), null);
        operations.version(row.version, input.version());
        weights.deleteById(row.id);
        var latest = latestWeight(user);
        if (latest != null && !date.isBefore(latest.entryDate)) {
            trainingProfileUpdates.syncLatestWeightKg(user, latest.weightKg);
        }
        operations.remember(user, input.operationId(), kind, input, row.id, input.occurredAt());
    }

    @Override
    @Transactional(readOnly = true)
    public DailyContext dailyContext(UUID user, LocalDate date, String timeZone) {
        // AI meal parsing only needs targets and meal summaries; skip the weight history entirely.
        var daily = dailyInternal(user, date, timeZone, false);
        return new DailyContext(date, goalOf(user).name(),
            daily.effectiveTargets().caloriesKcal(), daily.consumed().caloriesKcal(),
            daily.effectiveTargets().proteinG(), daily.consumed().proteinG(),
            daily.effectiveTargets().carbsG(), daily.consumed().carbsG(),
            daily.effectiveTargets().fatG(), daily.consumed().fatG(),
            daily.meals().stream().map(meal -> new MealSummary(meal.title(), meal.mealType(),
                meal.totals().caloriesKcal())).toList());
    }

    private NutritionGoal goalOf(UUID user) {
        var row = profiles.selectById(user);
        return row == null ? defaultGoal(trainingProfiles.trainingProfile(user)) : row.goal;
    }

    private List<BodyWeightEntry> weightHistory(UUID user, LocalDate end) {
        return weights.selectList(Wrappers.lambdaQuery(BodyWeightEntry.class)
            .eq(BodyWeightEntry::getUserId, user)
            .le(BodyWeightEntry::getEntryDate, end)
            .orderByAsc(BodyWeightEntry::getEntryDate));
    }

    private static List<BodyWeightEntry> weighedOnly(List<BodyWeightEntry> rows) {
        return rows.stream().filter(row -> row.weightKg != null).toList();
    }

    private static List<RawWeight> samples(List<BodyWeightEntry> rows) {
        return rows.stream()
            .filter(row -> row.weightKg != null)
            .map(row -> new RawWeight(row.entryDate, row.weightKg))
            .toList();
    }

    private BodyWeightEntry latestWeight(UUID user) {
        return weights.selectOne(Wrappers.lambdaQuery(BodyWeightEntry.class)
            .eq(BodyWeightEntry::getUserId, user)
            .isNotNull(BodyWeightEntry::getWeightKg)
            .orderByDesc(BodyWeightEntry::getEntryDate)
            .last("LIMIT 1"));
    }

    private BodyWeightEntry ownedWeight(UUID user, LocalDate date) {
        var row = weights.selectOne(Wrappers.lambdaQuery(BodyWeightEntry.class)
            .eq(BodyWeightEntry::getUserId, user).eq(BodyWeightEntry::getEntryDate, date));
        if (row == null) {
            throw missing();
        }
        return row;
    }

    private void requireWeightDate(LocalDate date, ZoneId zone) {
        LocalDate today = LocalDate.now(clock.withZone(zone));
        if (date.isBefore(LocalDate.of(2000, 1, 1)) || date.isAfter(today.plusDays(1))) {
            throw invalid();
        }
    }

    private static BigDecimal roundOptional(BigDecimal value) {
        return value == null ? null : round1(value);
    }

    private static WeightEntryView entryView(BodyWeightEntry row, BigDecimal trendWeightKg) {
        return new WeightEntryView(row.id, row.entryDate, row.weightKg, trendWeightKg,
            row.bodyFatPct, row.chestCm, row.waistCm, row.hipCm, row.armCm, row.thighCm,
            row.notes, row.version, row.updatedAt);
    }

    private WeightEntryView weightEntryView(UUID user, BodyWeightEntry row) {
        if (row.weightKg == null) {
            return entryView(row, null);
        }
        List<BigDecimal> series = computeEmaSeries(null, samples(weightHistory(user, row.entryDate)));
        return entryView(row, series.isEmpty() ? null : series.getLast());
    }

    private static BodyMeasurementsSummary summarizeMeasurements(List<BodyWeightEntry> history, LocalDate start) {
        return new BodyMeasurementsSummary(
            summarizeMetric(history, start, BodyWeightEntry::getBodyFatPct),
            summarizeMetric(history, start, BodyWeightEntry::getChestCm),
            summarizeMetric(history, start, BodyWeightEntry::getWaistCm),
            summarizeMetric(history, start, BodyWeightEntry::getHipCm),
            summarizeMetric(history, start, BodyWeightEntry::getArmCm),
            summarizeMetric(history, start, BodyWeightEntry::getThighCm));
    }

    private static MeasurementMetricSummary summarizeMetric(List<BodyWeightEntry> history, LocalDate start,
                                                          java.util.function.Function<BodyWeightEntry, BigDecimal> getter) {
        BodyWeightEntry firstInWindow = null;
        BodyWeightEntry latest = null;
        for (var row : history) {
            BigDecimal value = getter.apply(row);
            if (value == null) {
                continue;
            }
            latest = row;
            if (!row.entryDate.isBefore(start) && firstInWindow == null) {
                firstInWindow = row;
            }
        }
        if (latest == null) {
            return null;
        }
        BigDecimal latestValue = getter.apply(latest);
        BigDecimal change = firstInWindow != null && !firstInWindow.entryDate.equals(latest.entryDate)
            ? round1(latestValue.subtract(getter.apply(firstInWindow)))
            : null;
        return new MeasurementMetricSummary(latestValue, latest.entryDate, change);
    }

    AdaptiveTdeeSnapshot adaptiveTdeeSnapshot(UUID user, LocalDate asOfDate) {
        var body = trainingProfiles.trainingProfile(user);
        var row = profiles.selectById(user);
        List<BodyWeightEntry> weighed = weighedOnly(weightHistory(user, asOfDate));
        List<BigDecimal> series = computeEmaSeries(null, samples(weighed));
        var view = adaptiveTdee(user, asOfDate, body, row, weighed, series);
        LocalDate start = asOfDate.minusDays(ADAPTIVE_WINDOW_DAYS - 1L);
        BigDecimal trendStart = null;
        BigDecimal trendEnd = null;
        for (int i = 0; i < weighed.size(); i++) {
            if (!weighed.get(i).entryDate.isBefore(start)) {
                if (trendStart == null) {
                    trendStart = series.get(i);
                }
                trendEnd = series.get(i);
            }
        }
        return new AdaptiveTdeeSnapshot(view, trendStart, trendEnd);
    }

    record AdaptiveTdeeSnapshot(AdaptiveTdeeView view, BigDecimal trendWeightStartKg, BigDecimal trendWeightEndKg) {
    }

    private AdaptiveTdeeView adaptiveTdee(UUID user, LocalDate today, TrainingProfileQueries.Body body,
                                          NutritionProfile row) {
        List<BodyWeightEntry> weighed = weighedOnly(weightHistory(user, today));
        return adaptiveTdee(user, today, body, row, weighed, computeEmaSeries(null, samples(weighed)));
    }

    private AdaptiveTdeeView adaptiveTdee(UUID user, LocalDate today, TrainingProfileQueries.Body body,
                                          NutritionProfile row, List<BodyWeightEntry> weighedHistory,
                                          List<BigDecimal> series) {
        LocalDate start = today.minusDays(ADAPTIVE_WINDOW_DAYS - 1L);
        List<RawWeight> trendPoints = new ArrayList<>();
        for (int i = 0; i < weighedHistory.size(); i++) {
            if (!weighedHistory.get(i).entryDate.isBefore(start)) {
                trendPoints.add(new RawWeight(weighedHistory.get(i).entryDate, series.get(i)));
            }
        }
        List<DailyIntake> intake = meals.calendar(user, start, today.plusDays(1)).stream()
            .map(day -> new DailyIntake(day.mealDate(), day.caloriesKcal())).toList();
        Targets base = row == null ? recommendation(body)
            : new Targets(row.targetCaloriesKcal, row.targetProteinG, row.targetCarbsG, row.targetFatG);
        NutritionGoal goal = row == null ? defaultGoal(body) : row.goal;
        return computeAdaptiveTdee(intake, trendPoints, formulaTdeeKcal(body), goal, base);
    }

    private List<MealView> mealsFor(UUID user, LocalDate date) {
        var rows = meals.selectList(Wrappers.lambdaQuery(MealEntry.class)
            .eq(MealEntry::getUserId, user)
            .eq(MealEntry::getMealDate, date)
            .orderByAsc(MealEntry::getEatenAt)
            .orderByAsc(MealEntry::getId));
        if (rows.isEmpty()) {
            return List.of();
        }
        var grouped = mealItems.selectList(Wrappers.lambdaQuery(MealEntryItem.class)
                .in(MealEntryItem::getMealEntryId, rows.stream().map(m -> m.id).toList())
                .orderByAsc(MealEntryItem::getPosition))
            .stream().collect(Collectors.groupingBy(item -> item.mealEntryId));
        return rows.stream().map(row -> mealView(row, grouped.getOrDefault(row.id, List.of()))).toList();
    }

    private UUID insertTemplate(UUID user, String name, MealType mealType, OilLevel oilLevel,
                                List<NormalizedItem> items) {
        long count = templates.selectCount(Wrappers.lambdaQuery(PersonalMealTemplate.class)
            .eq(PersonalMealTemplate::getUserId, user));
        if (count >= MAX_TEMPLATES) {
            throw conflict("NUTRITION_TEMPLATE_LIMIT", "problem.nutritionTemplateLimit");
        }
        Targets totals = sum(items);
        validateTotals(totals);
        Instant now = clock.instant();
        var row = new PersonalMealTemplate();
        row.id = UUID.randomUUID();
        row.userId = user;
        row.name = name;
        row.defaultMealType = mealType;
        row.oilLevel = oilLevel;
        row.caloriesKcal = BigDecimal.valueOf(totals.caloriesKcal());
        row.proteinG = totals.proteinG();
        row.carbsG = totals.carbsG();
        row.fatG = totals.fatG();
        row.useCount = 0;
        row.version = 1L;
        row.createdAt = now;
        row.updatedAt = now;
        templates.insert(row);
        insertTemplateItems(row.id, items);
        return row.id;
    }

    private void insertTemplateItems(UUID templateId, List<NormalizedItem> items) {
        for (int position = 0; position < items.size(); position++) {
            var source = items.get(position);
            var item = new PersonalMealTemplateItem();
            item.id = UUID.randomUUID();
            item.templateId = templateId;
            item.position = position;
            apply(item, source);
            templateItems.insert(item);
        }
    }

    private void insertMealItems(UUID mealEntryId, List<NormalizedItem> items) {
        for (int position = 0; position < items.size(); position++) {
            var source = items.get(position);
            var item = new MealEntryItem();
            item.id = UUID.randomUUID();
            item.mealEntryId = mealEntryId;
            item.position = position;
            apply(item, source);
            mealItems.insert(item);
        }
    }

    private static void apply(MealEntryItem item, NormalizedItem source) {
        item.name = source.name();
        item.estimatedGrams = source.estimatedGrams();
        item.portionLabel = source.portionLabel();
        item.caloriesKcal = source.caloriesKcal();
        item.proteinG = source.proteinG();
        item.carbsG = source.carbsG();
        item.fatG = source.fatG();
        item.baseCaloriesKcal = source.baseCaloriesKcal();
        item.baseFatG = source.baseFatG();
    }

    private static void apply(PersonalMealTemplateItem item, NormalizedItem source) {
        item.name = source.name();
        item.estimatedGrams = source.estimatedGrams();
        item.portionLabel = source.portionLabel();
        item.caloriesKcal = source.caloriesKcal();
        item.proteinG = source.proteinG();
        item.carbsG = source.carbsG();
        item.fatG = source.fatG();
        item.baseCaloriesKcal = source.baseCaloriesKcal();
        item.baseFatG = source.baseFatG();
    }

    private static void requireItems(List<MealItemInput> items) {
        if (items == null || items.isEmpty() || items.size() > MAX_ITEMS) {
            throw invalid();
        }
    }

    private void requireWorkout(UUID user, UUID workoutId) {
        if (workoutId != null) {
            trainingStatus.workoutReport(user, workoutId);
        }
    }

    private static String templateName(MealInput input) {
        String name = clean(input.templateName());
        return name.isBlank() ? clean(input.title()) : name;
    }

    private MealEntry ownedMeal(UUID user, UUID id) {
        var row = meals.selectOne(Wrappers.lambdaQuery(MealEntry.class)
            .eq(MealEntry::getId, id).eq(MealEntry::getUserId, user));
        if (row == null) {
            throw missing();
        }
        return row;
    }

    private PersonalMealTemplate ownedTemplate(UUID user, UUID id) {
        var row = templates.selectOne(Wrappers.lambdaQuery(PersonalMealTemplate.class)
            .eq(PersonalMealTemplate::getId, id).eq(PersonalMealTemplate::getUserId, user));
        if (row == null) {
            throw missing();
        }
        return row;
    }

    private List<MealEntryItem> normalizedItems(UUID mealEntryId) {
        return mealItems.selectList(Wrappers.lambdaQuery(MealEntryItem.class)
            .eq(MealEntryItem::getMealEntryId, mealEntryId)
            .orderByAsc(MealEntryItem::getPosition));
    }

    private List<PersonalMealTemplateItem> normalizedTemplateItems(UUID templateId) {
        return templateItems.selectList(Wrappers.lambdaQuery(PersonalMealTemplateItem.class)
            .eq(PersonalMealTemplateItem::getTemplateId, templateId)
            .orderByAsc(PersonalMealTemplateItem::getPosition));
    }

    private MealView mealView(MealEntry row, List<MealEntryItem> items) {
        List<MealItemView> views = items.stream().map(value -> new MealItemView(value.id, value.name,
            value.estimatedGrams, value.portionLabel, value.caloriesKcal, value.proteinG, value.carbsG, value.fatG,
            value.baseCaloriesKcal, value.baseFatG)).toList();
        return new MealView(row.id, row.mealDate, row.mealType, row.title, row.oilLevel, row.source, row.confidence,
            row.rawInputSnapshot, row.workoutId, row.templateId,
            new Targets(row.caloriesKcal.setScale(0, java.math.RoundingMode.HALF_UP).intValue(), row.proteinG,
                row.carbsG, row.fatG),
            row.notes, row.eatenAt, row.version, views);
    }

    private TemplateView templateView(PersonalMealTemplate row, List<PersonalMealTemplateItem> items) {
        List<MealItemView> views = items.stream().map(value -> new MealItemView(value.id, value.name,
            value.estimatedGrams, value.portionLabel, value.caloriesKcal, value.proteinG, value.carbsG, value.fatG,
            value.baseCaloriesKcal, value.baseFatG)).toList();
        return new TemplateView(row.id, row.name, row.defaultMealType, row.oilLevel,
            new Targets(row.caloriesKcal.setScale(0, java.math.RoundingMode.HALF_UP).intValue(), row.proteinG,
                row.carbsG, row.fatG),
            row.useCount, row.lastUsedAt, row.version, views);
    }

    private Targets recommendation(TrainingProfileQueries.Body body) {
        return NutritionRules.recommendation(body);
    }

    private NutritionGoal defaultGoal(TrainingProfileQueries.Body body) {
        return NutritionRules.defaultGoal(body);
    }
}
