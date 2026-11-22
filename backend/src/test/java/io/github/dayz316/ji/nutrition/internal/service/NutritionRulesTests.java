package io.github.dayz316.ji.nutrition.internal.service;

import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealItemInput;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionGoal;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;
import io.github.dayz316.ji.nutrition.api.NutritionModels.Targets;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.LoadLevel;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class NutritionRulesTests {
    private static MealItemInput item(String name, String calories, String protein, String carbs, String fat,
                                      String baseCalories, String baseFat) {
        return new MealItemInput(name, new BigDecimal("200"), "1 碗", new BigDecimal(calories),
            new BigDecimal(protein), new BigDecimal(carbs), new BigDecimal(fat),
            baseCalories == null ? null : new BigDecimal(baseCalories),
            baseFat == null ? null : new BigDecimal(baseFat));
    }

    @Test
    void oilLevelsAreLosslessAroundTheNormalBaseline() {
        var normal = NutritionRules.normalize(item("炒饭", "520", "18", "70", "20", "520", "20"), OilLevel.NORMAL);
        assertEquals(new BigDecimal("20.0"), normal.fatG());
        assertEquals(new BigDecimal("520"), normal.caloriesKcal());

        var light = NutritionRules.normalize(item("炒饭", "520", "18", "70", "20", "520", "20"), OilLevel.LIGHT);
        assertEquals(new BigDecimal("17.0"), light.fatG());
        assertEquals(new BigDecimal("493"), light.caloriesKcal());

        var heavy = NutritionRules.normalize(item("炒饭", "520", "18", "70", "20", "520", "20"), OilLevel.HEAVY);
        assertEquals(new BigDecimal("24.0"), heavy.fatG());
        assertEquals(new BigDecimal("556"), heavy.caloriesKcal());

        var back = NutritionRules.normalize(item("炒饭", "520", "18", "70", "20", "520", "20"), OilLevel.NORMAL);
        assertEquals(normal, back);
    }

    @Test
    void itemTotalsRoundToDisplayPrecision() {
        var items = NutritionRules.normalize(List.of(
            item("米饭", "232", "5", "51.6", "0.6", "232", "0.6"),
            item("炒菜", "420", "22", "18", "28", "420", "28")), OilLevel.NORMAL);
        var totals = NutritionRules.sum(items);
        assertEquals(652, totals.caloriesKcal());
        assertEquals(new BigDecimal("27.0"), totals.proteinG());
        assertEquals(new BigDecimal("69.6"), totals.carbsG());
        assertEquals(new BigDecimal("28.6"), totals.fatG());
    }

    @Test
    void trainingBonusMatchesTheAgreedTiers() {
        assertEquals(360, NutritionRules.bonus(LoadLevel.HIGH).caloriesKcal());
        assertEquals(220, NutritionRules.bonus(LoadLevel.MODERATE).caloriesKcal());
        assertEquals(120, NutritionRules.bonus(LoadLevel.LIGHT).caloriesKcal());
        assertEquals(0, NutritionRules.bonus(LoadLevel.NONE).caloriesKcal());
    }

    @Test
    void recommendationFallsBackWithoutBodyDetailsAndRespectsTheGoal() {
        var fallback = NutritionRules.recommendation(null);
        assertEquals(2000, fallback.caloriesKcal());
        assertEquals(NutritionGoal.MAINTAIN, NutritionRules.defaultGoal(null));

        var body = new TrainingProfileQueries.Body("MALE", 30, new BigDecimal("178"),
            new BigDecimal("75"), Instant.now(), "fat_loss", "REGULAR", "gym", "");
        var cut = NutritionRules.recommendation(body);
        assertEquals(NutritionGoal.CUT, NutritionRules.defaultGoal(body));
        assertTrue(cut.caloriesKcal() >= 1200 && cut.caloriesKcal() <= 3000);
        assertTrue(cut.proteinG().compareTo(new BigDecimal("100")) > 0);

        var cutCn = new TrainingProfileQueries.Body("FEMALE", 28, new BigDecimal("165"),
            new BigDecimal("60"), Instant.now(), "减脂塑形", "REGULAR", "gym", "");
        assertEquals(NutritionGoal.CUT, NutritionRules.defaultGoal(cutCn));
        var bulkCn = new TrainingProfileQueries.Body("MALE", 25, new BigDecimal("180"),
            new BigDecimal("72"), Instant.now(), "增肌力量", "REGULAR", "gym", "");
        assertEquals(NutritionGoal.BULK, NutritionRules.defaultGoal(bulkCn));
        assertTrue(NutritionRules.recommendation(bulkCn).caloriesKcal()
            > NutritionRules.recommendation(cutCn).caloriesKcal());
    }

    @Test
    void validateTotalsRejectsSumOverUpperBounds() {
        assertDoesNotThrow(() -> NutritionRules.validateTotals(
            new Targets(20000, new BigDecimal("2000"), new BigDecimal("2000"), new BigDecimal("2000"))));
        var overCalories = assertThrows(ApiProblem.class, () -> NutritionRules.validateTotals(
            new Targets(20001, new BigDecimal("100"), new BigDecimal("100"), new BigDecimal("100"))));
        assertEquals(400, overCalories.status);
        var overProtein = assertThrows(ApiProblem.class, () -> NutritionRules.validateTotals(
            new Targets(5000, new BigDecimal("2000.1"), new BigDecimal("100"), new BigDecimal("100"))));
        assertEquals(400, overProtein.status);
        var overCarbs = assertThrows(ApiProblem.class, () -> NutritionRules.validateTotals(
            new Targets(5000, new BigDecimal("100"), new BigDecimal("2000.1"), new BigDecimal("100"))));
        assertEquals(400, overCarbs.status);
        var overFat = assertThrows(ApiProblem.class, () -> NutritionRules.validateTotals(
            new Targets(5000, new BigDecimal("100"), new BigDecimal("100"), new BigDecimal("2000.1"))));
        assertEquals(400, overFat.status);
    }

    @Test
    void postWorkoutSuggestionStaysWithinThirtyPercentAndMatchesMacrosAndPresets() {
        var base = NutritionRules.recommendation(null);
        var high = NutritionRules.postWorkoutSuggestion(LoadLevel.HIGH, base);
        assertMacroCaloriesMatch(high);
        assertTrue(high.caloriesKcal() <= 600);
        var small = NutritionRules.postWorkoutSuggestion(LoadLevel.HIGH,
            new Targets(1000, new BigDecimal("60"), new BigDecimal("100"), new BigDecimal("30")));
        assertMacroCaloriesMatch(small);
        assertTrue(small.caloriesKcal() <= 305);

        var highPresets = NutritionRules.postWorkoutPresets(LoadLevel.HIGH);
        assertEquals(3, highPresets.size());
        assertEquals(3, NutritionRules.postWorkoutPresets(LoadLevel.MODERATE).size());
        assertEquals(2, NutritionRules.postWorkoutPresets(LoadLevel.LIGHT).size());
        assertEquals(2, NutritionRules.postWorkoutPresets(LoadLevel.NONE).size());
        for (var preset : highPresets) {
            var expected = NutritionRules.sum(NutritionRules.normalize(preset.items(), OilLevel.NORMAL));
            assertEquals(expected, preset.totals());
        }
    }

    private static void assertMacroCaloriesMatch(Targets targets) {
        long computed = Math.round(targets.proteinG().doubleValue() * 4
            + targets.carbsG().doubleValue() * 4
            + targets.fatG().doubleValue() * 9);
        assertEquals(computed, targets.caloriesKcal());
    }
}
