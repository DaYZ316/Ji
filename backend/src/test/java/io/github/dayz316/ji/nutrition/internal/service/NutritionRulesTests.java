package io.github.dayz316.ji.nutrition.internal.service;

import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.nutrition.api.NutritionModels.AdaptiveTdeeStatus;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealItemInput;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionConfidence;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionGoal;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;
import io.github.dayz316.ji.nutrition.api.NutritionModels.Targets;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.LoadLevel;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;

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

    @Test
    void emaTrendSmoothsDailyFluctuationsAndCarriesPriorSeed() {
        var entries = List.of(
            new NutritionRules.RawWeight(LocalDate.of(2026, 11, 1), new BigDecimal("70.0")),
            new NutritionRules.RawWeight(LocalDate.of(2026, 11, 2), new BigDecimal("71.0")),
            new NutritionRules.RawWeight(LocalDate.of(2026, 11, 3), new BigDecimal("70.2")),
            new NutritionRules.RawWeight(LocalDate.of(2026, 11, 5), new BigDecimal("69.8")));

        var trend = NutritionRules.computeEmaSeries(null, entries);
        assertEquals(List.of(new BigDecimal("70.0"), new BigDecimal("70.2"),
            new BigDecimal("70.2"), new BigDecimal("70.1")), trend);

        var seeded = NutritionRules.computeEmaSeries(new BigDecimal("69.0"), entries);
        assertEquals(List.of(new BigDecimal("69.2"), new BigDecimal("69.6"),
            new BigDecimal("69.7"), new BigDecimal("69.7")), seeded);

        assertTrue(NutritionRules.computeEmaSeries(null, List.of()).isEmpty());
    }

    @Test
    void emaTrendConvergesThroughSmallChangesWithoutRoundingDeadband() {
        var start = LocalDate.of(2026, 11, 1);
        var entries = new java.util.ArrayList<NutritionRules.RawWeight>();
        entries.add(new NutritionRules.RawWeight(start, new BigDecimal("70.0")));
        for (int day = 1; day <= 30; day++) {
            entries.add(new NutritionRules.RawWeight(start.plusDays(day), new BigDecimal("70.2")));
        }
        var trend = NutritionRules.computeEmaSeries(null, entries);
        // Each +0.2 kg step rounds to zero on display, but the precise state must keep moving:
        // state(n) = 70.2 - 0.2 * 0.8^n, so day 6 still shows 70.1 and day 7 reaches 70.2.
        assertEquals(new BigDecimal("70.0"), trend.get(1));
        assertEquals(new BigDecimal("70.1"), trend.get(6));
        assertEquals(new BigDecimal("70.2"), trend.get(7));
        assertEquals(new BigDecimal("70.2"), trend.getLast());
    }

    @Test
    void adaptiveTdeeStaysInsufficientUntilAllMilestonesMet() {
        var base = new Targets(2000, new BigDecimal("120"), new BigDecimal("220"), new BigDecimal("65"));
        var weights = trendPoints(4, 12, "70.0", "69.6");

        var tooFewMeals = NutritionRules.computeAdaptiveTdee(mealDays(13, 2000), weights, 2400,
            NutritionGoal.MAINTAIN, base);
        assertEquals(AdaptiveTdeeStatus.INSUFFICIENT_DATA, tooFewMeals.status());
        assertNull(tooFewMeals.estimatedTdeeKcal());
        assertNull(tooFewMeals.recommendedTargets());
        assertFalse(tooFewMeals.calibrationSuggested());
        assertEquals(2400, tooFewMeals.formulaTdeeKcal());

        var tooFewWeights = NutritionRules.computeAdaptiveTdee(mealDays(14, 2000),
            trendPoints(3, 12, "70.0", "69.7"), 2400, NutritionGoal.MAINTAIN, base);
        assertEquals(AdaptiveTdeeStatus.INSUFFICIENT_DATA, tooFewWeights.status());

        var tooShortSpan = NutritionRules.computeAdaptiveTdee(mealDays(14, 2000),
            trendPoints(4, 9, "70.0", "69.7"), 2400, NutritionGoal.MAINTAIN, base);
        assertEquals(AdaptiveTdeeStatus.INSUFFICIENT_DATA, tooShortSpan.status());

        var tinyMeals = NutritionRules.computeAdaptiveTdee(mealDays(21, 799), weights, 2400,
            NutritionGoal.MAINTAIN, base);
        assertEquals(AdaptiveTdeeStatus.INSUFFICIENT_DATA, tinyMeals.status());
        assertEquals(0, tinyMeals.loggedMealDays());
    }

    @Test
    void adaptiveTdeeBlendsObservedIntakeWithFormulaPriorAndFlagsCalibration() {
        var base = new Targets(2000, new BigDecimal("120"), new BigDecimal("220"), new BigDecimal("65"));

        var high = NutritionRules.computeAdaptiveTdee(mealDays(21, 2000),
            trendPoints(12, 20, "70.0", "69.0"), 2400, NutritionGoal.MAINTAIN, base);
        assertEquals(AdaptiveTdeeStatus.READY, high.status());
        assertEquals(NutritionConfidence.HIGH, high.confidence());
        assertEquals(2000, high.averageIntakeKcal());
        assertEquals(new BigDecimal("-1.0"), high.trendChangeKg());
        assertEquals(new BigDecimal("-0.35"), high.weeklyRateKg());
        assertEquals(2385, high.estimatedTdeeKcal());
        assertEquals(2385, high.recommendedTargets().caloriesKcal());
        assertEquals(new BigDecimal("124.2"), high.recommendedTargets().proteinG());
        assertEquals(385, high.targetDeltaKcal());
        assertTrue(high.calibrationSuggested());

        var medium = NutritionRules.computeAdaptiveTdee(mealDays(14, 1800),
            trendPoints(5, 12, "70.0", "70.6"), 2400, NutritionGoal.CUT,
            new Targets(1800, new BigDecimal("120"), new BigDecimal("180"), new BigDecimal("60")));
        assertEquals(AdaptiveTdeeStatus.READY, medium.status());
        assertEquals(NutritionConfidence.MEDIUM, medium.confidence());
        assertEquals(1743, medium.estimatedTdeeKcal());
        assertEquals(1482, medium.recommendedTargets().caloriesKcal());
        assertEquals(-318, medium.targetDeltaKcal());
        assertTrue(medium.calibrationSuggested());

        var clampedHigh = NutritionRules.computeAdaptiveTdee(mealDays(21, 6500),
            trendPoints(12, 20, "70.0", "69.0"), 2400, NutritionGoal.MAINTAIN, base);
        assertEquals(6500, clampedHigh.estimatedTdeeKcal());

        var clampedLow = NutritionRules.computeAdaptiveTdee(mealDays(21, 900),
            trendPoints(12, 20, "70.0", "71.0"), 2400, NutritionGoal.MAINTAIN, base);
        assertEquals(1000, clampedLow.estimatedTdeeKcal());
        assertEquals(1200, clampedLow.recommendedTargets().caloriesKcal());

        var aligned = NutritionRules.computeAdaptiveTdee(mealDays(21, 2000),
            trendPoints(12, 20, "70.0", "70.0"), 2000, NutritionGoal.MAINTAIN, base);
        assertEquals(2000, aligned.estimatedTdeeKcal());
        assertEquals(0, aligned.targetDeltaKcal());
        assertFalse(aligned.calibrationSuggested());
    }

    private static List<NutritionRules.DailyIntake> mealDays(int count, int kcal) {
        var start = LocalDate.of(2026, 10, 1);
        return IntStream.range(0, count)
            .mapToObj(i -> new NutritionRules.DailyIntake(start.plusDays(i), kcal)).toList();
    }

    private static List<NutritionRules.RawWeight> trendPoints(int count, int spanDays, String first, String last) {
        var start = LocalDate.of(2026, 10, 1);
        var from = new BigDecimal(first);
        var to = new BigDecimal(last);
        return IntStream.range(0, count).mapToObj(i -> {
            long day = Math.round((double) i * spanDays / (count - 1));
            var value = from.add(to.subtract(from).multiply(BigDecimal.valueOf(day))
                .divide(BigDecimal.valueOf(spanDays), 1, RoundingMode.HALF_UP));
            return new NutritionRules.RawWeight(start.plusDays(day), value);
        }).toList();
    }

    private static void assertMacroCaloriesMatch(Targets targets) {
        long computed = Math.round(targets.proteinG().doubleValue() * 4
            + targets.carbsG().doubleValue() * 4
            + targets.fatG().doubleValue() * 9);
        assertEquals(computed, targets.caloriesKcal());
    }
}
