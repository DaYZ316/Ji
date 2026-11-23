package io.github.dayz316.ji.nutrition.internal.service;

import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.nutrition.api.NutritionModels.*;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.LoadLevel;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Stateless nutrition calculations shared by profile, meal and template use cases.
 */
final class NutritionRules {
    static final BigDecimal NINE = new BigDecimal("9");
    static final int ADAPTIVE_WINDOW_DAYS = 28;
    private static final BigDecimal FALLBACK_CALORIES = new BigDecimal("2000");
    private static final BigDecimal FALLBACK_PROTEIN_G = new BigDecimal("120");
    private static final BigDecimal FALLBACK_CARBS_G = new BigDecimal("220");
    private static final BigDecimal FALLBACK_FAT_G = new BigDecimal("65");
    private static final BigDecimal EMA_ALPHA = new BigDecimal("0.20");
    private static final BigDecimal KCAL_PER_KG = new BigDecimal("7700");
    private static final int MIN_VALID_MEAL_KCAL = 800;
    private static final int REQUIRED_MEAL_DAYS = 14;
    private static final int REQUIRED_WEIGHT_ENTRIES = 4;
    private static final int REQUIRED_SPAN_DAYS = 10;
    private static final int HIGH_MEAL_DAYS = 21;
    private static final int HIGH_WEIGHT_ENTRIES = 10;
    private static final int HIGH_SPAN_DAYS = 18;
    private static final int CALIBRATION_THRESHOLD_KCAL = 100;

    private NutritionRules() {
    }

    static BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    static BigDecimal round1(BigDecimal value) {
        return value.setScale(1, RoundingMode.HALF_UP);
    }

    static BigDecimal round0(BigDecimal value) {
        return value.setScale(0, RoundingMode.HALF_UP);
    }

    static BigDecimal round2(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    static ZoneId timeZone(String value) {
        if (value == null || !ZoneId.getAvailableZoneIds().contains(value)) {
            throw invalid();
        }
        return ZoneId.of(value);
    }

    static String clean(String value) {
        return value == null ? "" : value.strip();
    }

    static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    static NormalizedItem normalize(MealItemInput input, OilLevel oilLevel) {
        BigDecimal baseFat = input.baseFatG() != null ? input.baseFatG() : nz(input.fatG());
        BigDecimal baseCalories = input.baseCaloriesKcal() != null ? input.baseCaloriesKcal() : nz(input.caloriesKcal());
        BigDecimal fat = round1(baseFat.multiply(oilLevel.factor()));
        BigDecimal calories = round0(baseCalories.add(fat.subtract(baseFat).multiply(NINE)));
        if (calories.signum() < 0) {
            calories = BigDecimal.ZERO;
        }
        return new NormalizedItem(clean(input.name()), nz(input.estimatedGrams()), blankToNull(input.portionLabel()),
            calories, nz(input.proteinG()), nz(input.carbsG()), fat, round1(baseCalories), round1(baseFat));
    }

    static List<NormalizedItem> normalize(List<MealItemInput> items, OilLevel oilLevel) {
        return items.stream().map(item -> normalize(item, oilLevel)).toList();
    }

    static Targets sum(List<NormalizedItem> items) {
        BigDecimal calories = BigDecimal.ZERO;
        BigDecimal protein = BigDecimal.ZERO;
        BigDecimal carbs = BigDecimal.ZERO;
        BigDecimal fat = BigDecimal.ZERO;
        for (var item : items) {
            calories = calories.add(item.caloriesKcal());
            protein = protein.add(item.proteinG());
            carbs = carbs.add(item.carbsG());
            fat = fat.add(item.fatG());
        }
        return new Targets(calories.setScale(0, RoundingMode.HALF_UP).intValue(), round1(protein), round1(carbs), round1(fat));
    }

    static void validateTotals(Targets totals) {
        if (totals == null
            || totals.caloriesKcal() < 0 || totals.caloriesKcal() > 20000
            || outOfMacroRange(totals.proteinG())
            || outOfMacroRange(totals.carbsG())
            || outOfMacroRange(totals.fatG())) {
            throw invalid();
        }
    }

    private static boolean outOfMacroRange(BigDecimal value) {
        return value == null || value.signum() < 0 || value.compareTo(new BigDecimal("2000")) > 0;
    }

    static Targets add(Targets left, Targets right) {
        return new Targets(left.caloriesKcal() + right.caloriesKcal(),
            round1(left.proteinG().add(right.proteinG())),
            round1(left.carbsG().add(right.carbsG())),
            round1(left.fatG().add(right.fatG())));
    }

    static Targets subtract(Targets left, Targets right) {
        return new Targets(left.caloriesKcal() - right.caloriesKcal(),
            round1(left.proteinG().subtract(right.proteinG())),
            round1(left.carbsG().subtract(right.carbsG())),
            round1(left.fatG().subtract(right.fatG())));
    }

    /**
     * Mifflin-St Jeor baseline; missing body details fall back to a neutral maintenance profile.
     */
    static Targets recommendation(TrainingProfileQueries.Body body) {
        Double maintenance = maintenanceCalories(body);
        if (maintenance == null) {
            return new Targets(FALLBACK_CALORIES.intValue(), FALLBACK_PROTEIN_G, FALLBACK_CARBS_G, FALLBACK_FAT_G);
        }
        double weight = body.weightKg().doubleValue();
        String goal = body.trainingGoal() == null ? "" : body.trainingGoal().toLowerCase();
        boolean cut = containsAny(goal, "减脂", "减重", "瘦身", "塑形", "fat", "cut", "lose");
        boolean bulk = containsAny(goal, "增肌", "增重", "力量", "muscle", "bulk", "strength");
        double calories = cut ? maintenance * 0.85 : bulk ? maintenance * 1.10 : maintenance;
        calories = Math.clamp(calories, 1200, 6000);
        double protein = Math.max(60, weight * 1.8);
        double fat = Math.max(40, weight * 0.9);
        double carbs = Math.max(80, (calories - protein * 4 - fat * 9) / 4);
        return new Targets((int) Math.round(calories), round1(BigDecimal.valueOf(protein)),
            round1(BigDecimal.valueOf(carbs)), round1(BigDecimal.valueOf(fat)));
    }

    /**
     * Goal-neutral Mifflin-St Jeor maintenance prior used by the adaptive TDEE blend.
     */
    static int formulaTdeeKcal(TrainingProfileQueries.Body body) {
        Double maintenance = maintenanceCalories(body);
        return maintenance == null ? FALLBACK_CALORIES.intValue()
            : Math.clamp(Math.round(maintenance), 1200, 6000);
    }

    private static Double maintenanceCalories(TrainingProfileQueries.Body body) {
        if (body == null || body.weightKg() == null || body.heightCm() == null || body.age() == null) {
            return null;
        }
        double weight = body.weightKg().doubleValue();
        double height = body.heightCm().doubleValue();
        double age = body.age();
        double bmr = 10 * weight + 6.25 * height - 5 * age
            + ("FEMALE".equalsIgnoreCase(body.gender()) ? -161 : "MALE".equalsIgnoreCase(body.gender()) ? 5 : -78);
        return bmr * 1.45;
    }

    /**
     * Calendar-stepped EMA trend (alpha = 0.20): days without a measurement carry the previous
     * trend forward, so each new measurement applies alpha to the last trend value.
     * The running state keeps 6 decimal places and only emitted points are rounded to 1;
     * rounding the state itself would erase steps below 0.25 kg and stall the trend forever.
     * A non-null prior seed carries earlier history into the first window point.
     */
    static List<BigDecimal> computeEmaSeries(BigDecimal priorSeedWeight, List<RawWeight> entries) {
        List<BigDecimal> trend = new ArrayList<>();
        BigDecimal previous = priorSeedWeight;
        for (RawWeight entry : entries) {
            BigDecimal value = previous == null ? entry.weightKg()
                : EMA_ALPHA.multiply(entry.weightKg()).add(BigDecimal.ONE.subtract(EMA_ALPHA).multiply(previous));
            trend.add(round1(value));
            previous = value.setScale(6, RoundingMode.HALF_UP);
        }
        return trend;
    }

    /**
     * 28-day adaptive TDEE from valid logged intake and EMA trend change, blended with the formula prior.
     */
    static AdaptiveTdeeView computeAdaptiveTdee(List<DailyIntake> intakeDays, List<RawWeight> trendPoints,
                                                int formulaTdeeKcal, NutritionGoal goal, Targets baseTargets) {
        var validIntake = intakeDays.stream().filter(day -> day.caloriesKcal() >= MIN_VALID_MEAL_KCAL).toList();
        int mealDays = validIntake.size();
        int weightEntries = trendPoints.size();
        int spanDays = weightEntries < 2 ? 0
            : (int) ChronoUnit.DAYS.between(trendPoints.getFirst().date(), trendPoints.getLast().date());
        if (mealDays < REQUIRED_MEAL_DAYS || weightEntries < REQUIRED_WEIGHT_ENTRIES || spanDays < REQUIRED_SPAN_DAYS) {
            return new AdaptiveTdeeView(AdaptiveTdeeStatus.INSUFFICIENT_DATA, null, ADAPTIVE_WINDOW_DAYS,
                mealDays, REQUIRED_MEAL_DAYS, weightEntries, REQUIRED_WEIGHT_ENTRIES, spanDays, REQUIRED_SPAN_DAYS,
                null, null, null, formulaTdeeKcal, null, goal, baseTargets, null, null, false, null);
        }
        double averageIntake = validIntake.stream().mapToInt(DailyIntake::caloriesKcal).average().orElse(0);
        BigDecimal trendChange = trendPoints.getLast().weightKg().subtract(trendPoints.getFirst().weightKg());
        BigDecimal dailyChange = trendChange.divide(BigDecimal.valueOf(spanDays), 6, RoundingMode.HALF_UP);
        double observed = averageIntake - dailyChange.multiply(KCAL_PER_KG).doubleValue();
        double weight = Math.min(1.0, mealDays / (double) HIGH_MEAL_DAYS);
        int estimated = Math.clamp(Math.round(weight * observed + (1 - weight) * formulaTdeeKcal), 1000, 6500);
        NutritionConfidence confidence = mealDays >= HIGH_MEAL_DAYS && weightEntries >= HIGH_WEIGHT_ENTRIES
            && spanDays >= HIGH_SPAN_DAYS ? NutritionConfidence.HIGH : NutritionConfidence.MEDIUM;
        Targets recommended = adaptiveTargets(estimated, goal, trendPoints.getLast().weightKg());
        Map<NutritionGoal, Targets> recommendedByGoal = new EnumMap<>(NutritionGoal.class);
        for (NutritionGoal option : NutritionGoal.values()) {
            recommendedByGoal.put(option, adaptiveTargets(estimated, option, trendPoints.getLast().weightKg()));
        }
        int delta = recommended.caloriesKcal() - baseTargets.caloriesKcal();
        BigDecimal weeklyRate = round2(trendChange.multiply(BigDecimal.valueOf(7))
            .divide(BigDecimal.valueOf(spanDays), 6, RoundingMode.HALF_UP));
        return new AdaptiveTdeeView(AdaptiveTdeeStatus.READY, confidence, ADAPTIVE_WINDOW_DAYS,
            mealDays, REQUIRED_MEAL_DAYS, weightEntries, REQUIRED_WEIGHT_ENTRIES, spanDays, REQUIRED_SPAN_DAYS,
            (int) Math.round(averageIntake), round1(trendChange), weeklyRate, formulaTdeeKcal, estimated,
            goal, baseTargets, recommended, delta, Math.abs(delta) >= CALIBRATION_THRESHOLD_KCAL, recommendedByGoal);
    }

    private static Targets adaptiveTargets(int tdeeKcal, NutritionGoal goal, BigDecimal trendWeightKg) {
        double factor = goal == NutritionGoal.CUT ? 0.85 : goal == NutritionGoal.BULK ? 1.10 : 1.00;
        int calories = Math.clamp(Math.round(tdeeKcal * factor), 1200, 6000);
        double weight = trendWeightKg.doubleValue();
        double protein = Math.max(60, weight * 1.8);
        double fat = Math.max(40, weight * 0.9);
        double carbs = Math.max(80, (calories - protein * 4 - fat * 9) / 4);
        return new Targets(calories, round1(BigDecimal.valueOf(protein)),
            round1(BigDecimal.valueOf(carbs)), round1(BigDecimal.valueOf(fat)));
    }

    static NutritionGoal defaultGoal(TrainingProfileQueries.Body body) {
        String goal = body == null || body.trainingGoal() == null ? "" : body.trainingGoal().toLowerCase();
        if (containsAny(goal, "减脂", "减重", "瘦身", "塑形", "fat", "cut", "lose")) {
            return NutritionGoal.CUT;
        }
        if (containsAny(goal, "增肌", "增重", "力量", "muscle", "bulk", "strength")) {
            return NutritionGoal.BULK;
        }
        return NutritionGoal.MAINTAIN;
    }

    private static boolean containsAny(String value, String... keywords) {
        for (String keyword : keywords) {
            if (value.contains(keyword)) {
                return true;
            }
        }
        return false;
    }

    static TrainingBonus bonus(LoadLevel level) {
        return switch (level == null ? LoadLevel.NONE : level) {
            case HIGH -> new TrainingBonus("HIGH", 360, new BigDecimal("15"), new BigDecimal("75"), BigDecimal.ZERO);
            case MODERATE -> new TrainingBonus("MODERATE", 220, new BigDecimal("10"), new BigDecimal("45"), BigDecimal.ZERO);
            case LIGHT -> new TrainingBonus("LIGHT", 120, new BigDecimal("5"), new BigDecimal("25"), BigDecimal.ZERO);
            case NONE -> TrainingBonus.none();
        };
    }

    static Targets postWorkoutSuggestion(LoadLevel level, Targets base) {
        double protein = switch (level == null ? LoadLevel.NONE : level) {
            case HIGH -> 35;
            case MODERATE -> 30;
            case LIGHT -> 25;
            case NONE -> 24;
        };
        double carbs = switch (level == null ? LoadLevel.NONE : level) {
            case HIGH -> 60;
            case MODERATE -> 45;
            case LIGHT -> 30;
            case NONE -> 20;
        };
        double fat = switch (level == null ? LoadLevel.NONE : level) {
            case HIGH -> 5;
            case MODERATE -> 4;
            case LIGHT -> 3;
            case NONE -> 2;
        };
        double rawCalories = protein * 4 + carbs * 4 + fat * 9;
        if (base != null && base.caloriesKcal() > 0) {
            double maxCalories = Math.max(120, base.caloriesKcal() * 0.30);
            if (rawCalories > maxCalories) {
                double ratio = maxCalories / rawCalories;
                protein = protein * ratio;
                carbs = carbs * ratio;
                fat = fat * ratio;
            }
        }
        BigDecimal p = round1(BigDecimal.valueOf(protein));
        BigDecimal c = round1(BigDecimal.valueOf(carbs));
        BigDecimal f = round1(BigDecimal.valueOf(fat));
        int calories = round0(p.multiply(new BigDecimal("4"))
            .add(c.multiply(new BigDecimal("4")))
            .add(f.multiply(NINE))).intValue();
        return new Targets(calories, p, c, f);
    }

    static List<PostWorkoutPreset> postWorkoutPresets(LoadLevel level) {
        var whey = presetItem("乳清蛋白粉", "30", "1 勺", "120", "24", "3", "1.5");
        var banana = presetItem("香蕉", "120", "1 根", "105", "1.3", "27", "0.4");
        var wheyOnly = buildPreset("WHEY_ONLY", "1 勺乳清蛋白", List.of(whey));
        var wheyBanana = buildPreset("WHEY_BANANA", "乳清蛋白 + 香蕉", List.of(whey, banana));
        if (level == LoadLevel.HIGH || level == LoadLevel.MODERATE) {
            var wheyLarge = presetItem("乳清蛋白粉", "45", "1.5 勺", "180", "36", "4.5", "2.3");
            var oats = presetItem("即食燕麦", "70", "1 碗", "266", "9", "46", "4.5");
            var wheyOats = buildPreset("WHEY_OATS", "乳清蛋白 + 燕麦快碳", List.of(wheyLarge, oats));
            return List.of(wheyBanana, wheyOats, wheyOnly);
        }
        return List.of(wheyBanana, wheyOnly);
    }

    private static PostWorkoutPreset buildPreset(String code, String title, List<MealItemInput> items) {
        Targets totals = sum(normalize(items, OilLevel.NORMAL));
        return new PostWorkoutPreset(code, title, totals, items);
    }

    private static MealItemInput presetItem(String name, String grams, String portion, String calories,
                                            String protein, String carbs, String fat) {
        BigDecimal cal = new BigDecimal(calories);
        BigDecimal f = new BigDecimal(fat);
        return new MealItemInput(name, new BigDecimal(grams), portion, cal,
            new BigDecimal(protein), new BigDecimal(carbs), f, cal, f);
    }

    static ApiProblem missing() {
        return new ApiProblem(404, "NUTRITION_NOT_FOUND", "problem.nutritionNotFound");
    }

    static ApiProblem invalid() {
        return new ApiProblem(400, "NUTRITION_INVALID", "problem.nutritionInvalid");
    }

    static ApiProblem conflict(String code, String key) {
        return new ApiProblem(409, code, key);
    }

    record NormalizedItem(String name, BigDecimal estimatedGrams, String portionLabel, BigDecimal caloriesKcal,
                          BigDecimal proteinG, BigDecimal carbsG, BigDecimal fatG, BigDecimal baseCaloriesKcal,
                          BigDecimal baseFatG) {
    }

    record RawWeight(LocalDate date, BigDecimal weightKg) {
    }

    record DailyIntake(LocalDate date, int caloriesKcal) {
    }
}
