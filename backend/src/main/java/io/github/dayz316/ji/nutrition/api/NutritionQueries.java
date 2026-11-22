package io.github.dayz316.ji.nutrition.api;

import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Owner-scoped nutrition facts used by AI meal parsing and cross-module summaries.
 */
public interface NutritionQueries {
    DailyContext dailyContext(UUID user, LocalDate date, String timeZone);

    record MealSummary(String title, MealType mealType, int caloriesKcal) {
    }

    record DailyContext(LocalDate date, String goal, int targetCaloriesKcal, int consumedCaloriesKcal,
                        BigDecimal targetProteinG, BigDecimal consumedProteinG,
                        BigDecimal targetCarbsG, BigDecimal consumedCarbsG,
                        BigDecimal targetFatG, BigDecimal consumedFatG,
                        List<MealSummary> recentMeals) {
    }
}
