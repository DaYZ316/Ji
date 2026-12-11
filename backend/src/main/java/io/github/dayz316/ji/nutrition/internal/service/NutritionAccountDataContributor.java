package io.github.dayz316.ji.nutrition.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.AccountDataExporter;
import io.github.dayz316.ji.identity.api.AccountDataPurger;
import io.github.dayz316.ji.nutrition.internal.entity.BodyWeightEntry;
import io.github.dayz316.ji.nutrition.internal.entity.MealEntry;
import io.github.dayz316.ji.nutrition.internal.entity.MealEntryItem;
import io.github.dayz316.ji.nutrition.internal.entity.NutritionOperation;
import io.github.dayz316.ji.nutrition.internal.entity.NutritionProfile;
import io.github.dayz316.ji.nutrition.internal.entity.NutritionWeeklyReport;
import io.github.dayz316.ji.nutrition.internal.entity.PersonalMealTemplate;
import io.github.dayz316.ji.nutrition.internal.entity.PersonalMealTemplateItem;
import io.github.dayz316.ji.nutrition.internal.mapper.BodyWeightEntryMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.MealEntryItemMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.MealEntryMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.NutritionOperationMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.NutritionProfileMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.NutritionWeeklyReportMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.PersonalMealTemplateItemMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.PersonalMealTemplateMapper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Exports nutrition data and deletes all nutrition rows owned by a user during account deletion.
 */
@Component
public class NutritionAccountDataContributor implements AccountDataExporter, AccountDataPurger {
    private final NutritionProfileMapper profiles;
    private final PersonalMealTemplateMapper templates;
    private final PersonalMealTemplateItemMapper templateItems;
    private final MealEntryMapper meals;
    private final MealEntryItemMapper mealItems;
    private final BodyWeightEntryMapper bodyWeights;
    private final NutritionWeeklyReportMapper weeklyReports;
    private final NutritionOperationMapper operations;

    public NutritionAccountDataContributor(NutritionProfileMapper profiles,
                                           PersonalMealTemplateMapper templates,
                                           PersonalMealTemplateItemMapper templateItems,
                                           MealEntryMapper meals,
                                           MealEntryItemMapper mealItems,
                                           BodyWeightEntryMapper bodyWeights,
                                           NutritionWeeklyReportMapper weeklyReports,
                                           NutritionOperationMapper operations) {
        this.profiles = profiles;
        this.templates = templates;
        this.templateItems = templateItems;
        this.meals = meals;
        this.mealItems = mealItems;
        this.bodyWeights = bodyWeights;
        this.weeklyReports = weeklyReports;
        this.operations = operations;
    }

    @Override
    public String section() {
        return "nutrition";
    }

    @Override
    public int order() {
        return 200;
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportData(UUID userId) {
        var result = new LinkedHashMap<String, Object>();
        NutritionProfile profile = profiles.selectById(userId);
        result.put("profile", profile == null ? null : exportProfile(profile));

        List<PersonalMealTemplate> templateList = templates.selectList(
            Wrappers.lambdaQuery(PersonalMealTemplate.class)
                .eq(PersonalMealTemplate::getUserId, userId)
                .orderByAsc(PersonalMealTemplate::getCreatedAt, PersonalMealTemplate::getId));
        Map<UUID, List<Map<String, Object>>> templateItemsById = new LinkedHashMap<>();
        if (!templateList.isEmpty()) {
            List<UUID> templateIds = templateList.stream().map(PersonalMealTemplate::getId).toList();
            for (PersonalMealTemplateItem item : templateItems.selectList(
                Wrappers.lambdaQuery(PersonalMealTemplateItem.class)
                    .in(PersonalMealTemplateItem::getTemplateId, templateIds)
                    .orderByAsc(PersonalMealTemplateItem::getPosition))) {
                templateItemsById.computeIfAbsent(item.templateId, ignored -> new ArrayList<>())
                    .add(exportTemplateItem(item));
            }
        }
        result.put("mealTemplates", templateList.stream().map(t -> {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", t.id);
            row.put("name", t.name);
            row.put("defaultMealType", t.defaultMealType);
            row.put("oilLevel", t.oilLevel);
            row.put("caloriesKcal", t.caloriesKcal);
            row.put("proteinG", t.proteinG);
            row.put("carbsG", t.carbsG);
            row.put("fatG", t.fatG);
            row.put("useCount", t.useCount);
            row.put("lastUsedAt", t.lastUsedAt);
            row.put("createdAt", t.createdAt);
            row.put("updatedAt", t.updatedAt);
            row.put("items", templateItemsById.getOrDefault(t.id, List.of()));
            return row;
        }).toList());

        List<MealEntry> mealList = meals.selectList(
            Wrappers.lambdaQuery(MealEntry.class)
                .eq(MealEntry::getUserId, userId)
                .orderByAsc(MealEntry::getMealDate, MealEntry::getEatenAt, MealEntry::getId));
        Map<UUID, List<Map<String, Object>>> mealItemsById = new LinkedHashMap<>();
        if (!mealList.isEmpty()) {
            List<UUID> mealIds = mealList.stream().map(MealEntry::getId).toList();
            for (MealEntryItem item : mealItems.selectList(
                Wrappers.lambdaQuery(MealEntryItem.class)
                    .in(MealEntryItem::getMealEntryId, mealIds)
                    .orderByAsc(MealEntryItem::getPosition))) {
                mealItemsById.computeIfAbsent(item.mealEntryId, ignored -> new ArrayList<>())
                    .add(exportMealItem(item));
            }
        }
        result.put("meals", mealList.stream().map(m -> {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", m.id);
            row.put("mealDate", m.mealDate);
            row.put("mealType", m.mealType);
            row.put("title", m.title);
            row.put("oilLevel", m.oilLevel);
            row.put("source", m.source);
            row.put("confidence", m.confidence);
            row.put("rawInputSnapshot", m.rawInputSnapshot);
            row.put("workoutId", m.workoutId);
            row.put("templateId", m.templateId);
            row.put("caloriesKcal", m.caloriesKcal);
            row.put("proteinG", m.proteinG);
            row.put("carbsG", m.carbsG);
            row.put("fatG", m.fatG);
            row.put("notes", m.notes);
            row.put("eatenAt", m.eatenAt);
            row.put("createdAt", m.createdAt);
            row.put("updatedAt", m.updatedAt);
            row.put("items", mealItemsById.getOrDefault(m.id, List.of()));
            return row;
        }).toList());

        result.put("bodyWeights", bodyWeights.selectList(
                Wrappers.lambdaQuery(BodyWeightEntry.class)
                    .eq(BodyWeightEntry::getUserId, userId)
                    .orderByAsc(BodyWeightEntry::getEntryDate))
            .stream()
            .map(w -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", w.id);
                row.put("entryDate", w.entryDate);
                row.put("weightKg", w.weightKg);
                row.put("bodyFatPct", w.bodyFatPct);
                row.put("chestCm", w.chestCm);
                row.put("waistCm", w.waistCm);
                row.put("hipCm", w.hipCm);
                row.put("armCm", w.armCm);
                row.put("thighCm", w.thighCm);
                row.put("notes", w.notes);
                row.put("createdAt", w.createdAt);
                row.put("updatedAt", w.updatedAt);
                return row;
            }).toList());

        result.put("weeklyReports", weeklyReports.selectList(
                Wrappers.lambdaQuery(NutritionWeeklyReport.class)
                    .eq(NutritionWeeklyReport::getUserId, userId)
                    .orderByDesc(NutritionWeeklyReport::getWeekStartDate))
            .stream()
            .map(r -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", r.id);
                row.put("weekStartDate", r.weekStartDate);
                row.put("timeZone", r.timeZone);
                row.put("status", r.status);
                row.put("previousTdeeKcal", r.previousTdeeKcal);
                row.put("currentTdeeKcal", r.currentTdeeKcal);
                row.put("formulaTdeeKcal", r.formulaTdeeKcal);
                row.put("averageIntakeKcal", r.averageIntakeKcal);
                row.put("trendWeightStartKg", r.trendWeightStartKg);
                row.put("trendWeightEndKg", r.trendWeightEndKg);
                row.put("weeklyRateKg", r.weeklyRateKg);
                row.put("goal", r.goal);
                row.put("recommendedCaloriesKcal", r.recommendedCaloriesKcal);
                row.put("recommendedProteinG", r.recommendedProteinG);
                row.put("recommendedCarbsG", r.recommendedCarbsG);
                row.put("recommendedFatG", r.recommendedFatG);
                row.put("summaryText", r.summaryText);
                row.put("appliedAt", r.appliedAt);
                row.put("dismissedAt", r.dismissedAt);
                row.put("createdAt", r.createdAt);
                return row;
            }).toList());

        return result;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void purgeUserData(UUID userId) {
        meals.delete(Wrappers.lambdaQuery(MealEntry.class).eq(MealEntry::getUserId, userId));
        templates.delete(Wrappers.lambdaQuery(PersonalMealTemplate.class).eq(PersonalMealTemplate::getUserId, userId));
        bodyWeights.delete(Wrappers.lambdaQuery(BodyWeightEntry.class).eq(BodyWeightEntry::getUserId, userId));
        weeklyReports.delete(Wrappers.lambdaQuery(NutritionWeeklyReport.class).eq(NutritionWeeklyReport::getUserId, userId));
        profiles.delete(Wrappers.lambdaQuery(NutritionProfile.class).eq(NutritionProfile::getUserId, userId));
        operations.delete(Wrappers.lambdaQuery(NutritionOperation.class).eq(NutritionOperation::getUserId, userId));
    }

    private static Map<String, Object> exportProfile(NutritionProfile p) {
        var row = new LinkedHashMap<String, Object>();
        row.put("goal", p.goal);
        row.put("targetCaloriesKcal", p.targetCaloriesKcal);
        row.put("targetProteinG", p.targetProteinG);
        row.put("targetCarbsG", p.targetCarbsG);
        row.put("targetFatG", p.targetFatG);
        row.put("trainingDayBonusEnabled", p.trainingDayBonusEnabled);
        row.put("createdAt", p.createdAt);
        row.put("updatedAt", p.updatedAt);
        return row;
    }

    private static Map<String, Object> exportTemplateItem(PersonalMealTemplateItem item) {
        var row = new LinkedHashMap<String, Object>();
        row.put("id", item.id);
        row.put("position", item.position);
        row.put("name", item.name);
        row.put("estimatedGrams", item.estimatedGrams);
        row.put("portionLabel", item.portionLabel);
        row.put("caloriesKcal", item.caloriesKcal);
        row.put("proteinG", item.proteinG);
        row.put("carbsG", item.carbsG);
        row.put("fatG", item.fatG);
        row.put("baseCaloriesKcal", item.baseCaloriesKcal);
        row.put("baseFatG", item.baseFatG);
        return row;
    }

    private static Map<String, Object> exportMealItem(MealEntryItem item) {
        var row = new LinkedHashMap<String, Object>();
        row.put("id", item.id);
        row.put("position", item.position);
        row.put("name", item.name);
        row.put("estimatedGrams", item.estimatedGrams);
        row.put("portionLabel", item.portionLabel);
        row.put("caloriesKcal", item.caloriesKcal);
        row.put("proteinG", item.proteinG);
        row.put("carbsG", item.carbsG);
        row.put("fatG", item.fatG);
        row.put("baseCaloriesKcal", item.baseCaloriesKcal);
        row.put("baseFatG", item.baseFatG);
        return row;
    }
}
