package io.github.dayz316.ji.nutrition.api;

import com.baomidou.mybatisplus.annotation.EnumValue;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class NutritionModels {
    private NutritionModels() {
    }

    public enum NutritionGoal {
        CUT(0), MAINTAIN(1), BULK(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        NutritionGoal(int code) {
            this.code = code;
        }
    }

    public enum MealType {
        BREAKFAST(0), LUNCH(1), DINNER(2), SNACK(3), POST_WORKOUT(4);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        MealType(int code) {
            this.code = code;
        }
    }

    public enum OilLevel {
        LIGHT(0, new BigDecimal("0.85")),
        NORMAL(1, BigDecimal.ONE),
        HEAVY(2, new BigDecimal("1.20"));

        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;
        private final BigDecimal factor;

        OilLevel(int code, BigDecimal factor) {
            this.code = code;
            this.factor = factor;
        }

        public BigDecimal factor() {
            return factor;
        }
    }

    public enum MealEntrySource {
        MANUAL(0), AI_TEXT(1), AI_IMAGE(2), TEMPLATE(3), POST_WORKOUT_PRESET(4);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        MealEntrySource(int code) {
            this.code = code;
        }
    }

    public enum NutritionConfidence {
        LOW(0), MEDIUM(1), HIGH(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        NutritionConfidence(int code) {
            this.code = code;
        }
    }

    public record Targets(
        @Min(0) @Max(20000) int caloriesKcal,
        @DecimalMin("0") @DecimalMax("2000") BigDecimal proteinG,
        @DecimalMin("0") @DecimalMax("2000") BigDecimal carbsG,
        @DecimalMin("0") @DecimalMax("2000") BigDecimal fatG) {
        public static Targets zero() {
            return new Targets(0, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);
        }
    }

    public record ProfileView(NutritionGoal goal, int targetCaloriesKcal, BigDecimal targetProteinG,
                              BigDecimal targetCarbsG, BigDecimal targetFatG, boolean trainingDayBonusEnabled,
                              long version, Targets recommendation) {
    }

    public record ProfileInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @NotNull NutritionGoal goal,
        @Min(800) @Max(10000) int targetCaloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("1000") BigDecimal targetProteinG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal targetCarbsG,
        @NotNull @DecimalMin("0") @DecimalMax("1000") BigDecimal targetFatG,
        boolean trainingDayBonusEnabled,
        @Min(0) long version) {
    }

    public record Mutation(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @Min(0) long version) {
    }

    public record MealItemInput(
        @NotBlank @Size(max = 100) String name,
        @DecimalMin("0") @DecimalMax("5000") BigDecimal estimatedGrams,
        @Size(max = 40) String portionLabel,
        @NotNull @DecimalMin("0") @DecimalMax("20000") BigDecimal caloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal proteinG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal carbsG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal fatG,
        @DecimalMin("0") @DecimalMax("20000") BigDecimal baseCaloriesKcal,
        @DecimalMin("0") @DecimalMax("2000") BigDecimal baseFatG) {
    }

    public record MealItemView(UUID id, String name, BigDecimal estimatedGrams, String portionLabel,
                               BigDecimal caloriesKcal, BigDecimal proteinG, BigDecimal carbsG, BigDecimal fatG,
                               BigDecimal baseCaloriesKcal, BigDecimal baseFatG) {
    }

    public record MealInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @NotNull LocalDate mealDate,
        @NotNull MealType mealType,
        @NotBlank @Size(max = 100) String title,
        @NotNull OilLevel oilLevel,
        MealEntrySource source,
        NutritionConfidence confidence,
        @Size(max = 2000) String rawInputSnapshot,
        UUID workoutId,
        @NotEmpty @Size(max = 30) List<@NotNull @Valid MealItemInput> items,
        @Size(max = 500) String notes,
        @NotNull Instant eatenAt,
        boolean saveAsTemplate,
        @Size(max = 100) String templateName,
        @Min(0) long version) {
    }

    public record MealView(UUID id, LocalDate mealDate, MealType mealType, String title, OilLevel oilLevel,
                           MealEntrySource source, NutritionConfidence confidence, String rawInputSnapshot,
                           UUID workoutId, UUID templateId, Targets totals, String notes, Instant eatenAt,
                           long version, List<MealItemView> items) {
    }

    public record TrainingBonus(String level, int caloriesKcal, BigDecimal proteinG, BigDecimal carbsG,
                                BigDecimal fatG) {
        public static TrainingBonus none() {
            return new TrainingBonus("NONE", 0, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);
        }
    }

    public record DailyView(LocalDate date, String timeZone, Targets baseTargets, TrainingBonus bonus,
                            Targets effectiveTargets, Targets consumed, Targets remaining, List<MealView> meals) {
    }

    public record CalendarDay(LocalDate date, int mealCount, int caloriesKcal) {
    }

    public record CalendarView(String month, List<CalendarDay> days) {
    }

    public record TemplateView(UUID id, String name, MealType defaultMealType, OilLevel oilLevel, Targets totals,
                               int useCount, Instant lastUsedAt, long version, List<MealItemView> items) {
    }

    public record TemplateInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @NotBlank @Size(max = 100) String name,
        @NotNull MealType defaultMealType,
        @NotNull OilLevel oilLevel,
        @NotEmpty @Size(max = 30) List<@NotNull @Valid MealItemInput> items,
        @Min(0) long version) {
    }

    public record TemplateLogInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @NotNull LocalDate mealDate,
        @NotNull MealType mealType,
        @NotNull Instant eatenAt,
        boolean saveAsTemplate) {
    }

    public record PostWorkoutPreset(String code, String title, Targets totals, List<MealItemInput> items) {
    }

    public record PostWorkoutSuggestion(UUID workoutId, boolean recorded, Targets suggested,
                                        List<PostWorkoutPreset> presets) {
    }
}
