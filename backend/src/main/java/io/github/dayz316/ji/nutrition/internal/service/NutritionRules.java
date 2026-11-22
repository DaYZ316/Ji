package io.github.dayz316.ji.nutrition.internal.service;

import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.nutrition.api.NutritionModels.*;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.LoadLevel;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.ZoneId;
import java.util.List;

/**
 * Stateless nutrition calculations shared by profile, meal and template use cases.
 */
final class NutritionRules {
    static final BigDecimal NINE = new BigDecimal("9");
    private static final BigDecimal FALLBACK_CALORIES = new BigDecimal("2000");
    private static final BigDecimal FALLBACK_PROTEIN_G = new BigDecimal("120");
    private static final BigDecimal FALLBACK_CARBS_G = new BigDecimal("220");
    private static final BigDecimal FALLBACK_FAT_G = new BigDecimal("65");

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
        if (body == null || body.weightKg() == null || body.heightCm() == null || body.age() == null) {
            return new Targets(FALLBACK_CALORIES.intValue(), FALLBACK_PROTEIN_G, FALLBACK_CARBS_G, FALLBACK_FAT_G);
        }
        double weight = body.weightKg().doubleValue();
        double height = body.heightCm().doubleValue();
        double age = body.age();
        double bmr = 10 * weight + 6.25 * height - 5 * age
            + ("FEMALE".equalsIgnoreCase(body.gender()) ? -161 : "MALE".equalsIgnoreCase(body.gender()) ? 5 : -78);
        double maintenance = bmr * 1.45;
        String goal = body.trainingGoal() == null ? "" : body.trainingGoal().toLowerCase();
        boolean cut = containsAny(goal, "减脂", "减重", "瘦身", "塑形", "fat", "cut", "lose");
        boolean bulk = containsAny(goal, "增肌", "增重", "力量", "muscle", "bulk", "strength");
        double calories = cut ? maintenance * 0.85 : bulk ? maintenance * 1.10 : maintenance;
        calories = Math.max(1200, Math.min(6000, calories));
        double protein = Math.max(60, weight * 1.8);
        double fat = Math.max(40, weight * 0.9);
        double carbs = Math.max(80, (calories - protein * 4 - fat * 9) / 4);
        return new Targets((int) Math.round(calories), round1(BigDecimal.valueOf(protein)),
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
}
