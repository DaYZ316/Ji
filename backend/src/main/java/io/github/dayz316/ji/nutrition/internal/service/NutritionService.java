package io.github.dayz316.ji.nutrition.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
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
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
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
    private final NutritionOperations operations;
    private final TrainingProfileQueries trainingProfiles;
    private final TrainingStatusQueries trainingStatus;
    private final Clock clock;

    public NutritionService(NutritionProfileMapper profiles, PersonalMealTemplateMapper templates,
                            PersonalMealTemplateItemMapper templateItems, MealEntryMapper meals,
                            MealEntryItemMapper mealItems, NutritionOperations operations,
                            TrainingProfileQueries trainingProfiles, TrainingStatusQueries trainingStatus, Clock clock) {
        this.profiles = profiles;
        this.templates = templates;
        this.templateItems = templateItems;
        this.meals = meals;
        this.mealItems = mealItems;
        this.operations = operations;
        this.trainingProfiles = trainingProfiles;
        this.trainingStatus = trainingStatus;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ProfileView profile(UUID user) {
        var row = profiles.selectById(user);
        var body = trainingProfiles.trainingProfile(user);
        Targets recommended = recommendation(body);
        if (row == null) {
            var goal = defaultGoal(body);
            return new ProfileView(goal, recommended.caloriesKcal(), recommended.proteinG(), recommended.carbsG(),
                recommended.fatG(), true, 0, recommended);
        }
        return new ProfileView(row.goal, row.targetCaloriesKcal, row.targetProteinG, row.targetCarbsG, row.targetFatG,
            Boolean.TRUE.equals(row.trainingDayBonusEnabled), row.version, recommended);
    }

    @Transactional
    public ProfileView saveProfile(UUID user, ProfileInput input) {
        operations.lockUser(user);
        if (operations.replay(user, input.operationId(), "SAVE_PROFILE", input) != null) {
            return profile(user);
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
        return profile(user);
    }

    @Transactional(readOnly = true)
    public DailyView daily(UUID user, LocalDate date, String timeZone) {
        ZoneId zone = timeZone(timeZone);
        if (date == null) {
            throw invalid();
        }
        var profile = profiles.selectById(user);
        Targets base = profile == null ? recommendation(trainingProfiles.trainingProfile(user))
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
        return new DailyView(date, zone.getId(), base, bonus, effective, consumed, remaining, entries);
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

    @Override
    @Transactional(readOnly = true)
    public DailyContext dailyContext(UUID user, LocalDate date, String timeZone) {
        var daily = daily(user, date, timeZone);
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
