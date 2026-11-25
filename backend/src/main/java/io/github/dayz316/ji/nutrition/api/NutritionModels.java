package io.github.dayz316.ji.nutrition.api;

import com.baomidou.mybatisplus.annotation.EnumValue;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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

    public enum AdaptiveTdeeStatus {
        INSUFFICIENT_DATA, READY
    }

    public enum WeeklyReportStatus {
        READY(0), INSUFFICIENT_DATA(1);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        WeeklyReportStatus(int code) {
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
                              long version, Targets recommendation, AdaptiveTdeeView adaptiveTdee) {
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
                            Targets effectiveTargets, Targets consumed, Targets remaining, List<MealView> meals,
                            WeightEntryView weightEntry, BigDecimal latestTrendWeightKg,
                            BigDecimal profileWeightKg) {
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

    public record WeightInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @DecimalMin("20.0") @DecimalMax("500.0") BigDecimal weightKg,
        @DecimalMin("3.0") @DecimalMax("70.0") BigDecimal bodyFatPct,
        @DecimalMin("40.0") @DecimalMax("200.0") BigDecimal chestCm,
        @DecimalMin("35.0") @DecimalMax("200.0") BigDecimal waistCm,
        @DecimalMin("45.0") @DecimalMax("200.0") BigDecimal hipCm,
        @DecimalMin("12.0") @DecimalMax("80.0") BigDecimal armCm,
        @DecimalMin("25.0") @DecimalMax("120.0") BigDecimal thighCm,
        @Size(max = 200) String notes,
        @Min(0) long version) {
        public WeightInput(UUID operationId, Instant occurredAt, BigDecimal weightKg, String notes, long version) {
            this(operationId, occurredAt, weightKg, null, null, null, null, null, null, notes, version);
        }
    }

    public record WeightEntryView(UUID id, LocalDate date, BigDecimal weightKg, BigDecimal trendWeightKg,
                                  BigDecimal bodyFatPct, BigDecimal chestCm, BigDecimal waistCm,
                                  BigDecimal hipCm, BigDecimal armCm, BigDecimal thighCm,
                                  String notes, long version, Instant updatedAt) {
        public WeightEntryView(UUID id, LocalDate date, BigDecimal weightKg, BigDecimal trendWeightKg,
                               String notes, long version, Instant updatedAt) {
            this(id, date, weightKg, trendWeightKg, null, null, null, null, null, null, notes, version, updatedAt);
        }
    }

    public record WeightPointView(LocalDate date, BigDecimal weightKg, BigDecimal trendWeightKg,
                                  BigDecimal bodyFatPct, BigDecimal chestCm, BigDecimal waistCm,
                                  BigDecimal hipCm, BigDecimal armCm, BigDecimal thighCm,
                                  String notes, long version) {
        public WeightPointView(LocalDate date, BigDecimal weightKg, BigDecimal trendWeightKg,
                               String notes, long version) {
            this(date, weightKg, trendWeightKg, null, null, null, null, null, null, notes, version);
        }
    }

    public record MeasurementMetricSummary(BigDecimal latest, LocalDate latestDate, BigDecimal change) {
    }

    public record BodyMeasurementsSummary(
        MeasurementMetricSummary bodyFatPct,
        MeasurementMetricSummary chestCm,
        MeasurementMetricSummary waistCm,
        MeasurementMetricSummary hipCm,
        MeasurementMetricSummary armCm,
        MeasurementMetricSummary thighCm) {
    }

    public record WeeklyMetabolismReportView(
        UUID id,
        LocalDate weekStartDate,
        String timeZone,
        WeeklyReportStatus status,
        Integer previousTdeeKcal,
        Integer currentTdeeKcal,
        int formulaTdeeKcal,
        Integer averageIntakeKcal,
        BigDecimal trendWeightStartKg,
        BigDecimal trendWeightEndKg,
        BigDecimal weeklyRateKg,
        NutritionGoal goal,
        Targets recommendedTargets,
        Integer targetDeltaKcal,
        String summaryText,
        Instant appliedAt,
        Instant dismissedAt,
        long version,
        Instant createdAt) {
    }

    public record AdaptiveTdeeView(
        AdaptiveTdeeStatus status,
        NutritionConfidence confidence,
        int windowDays,
        int loggedMealDays,
        int requiredMealDays,
        int weightEntries,
        int requiredWeightEntries,
        int spanDays,
        int requiredSpanDays,
        Integer averageIntakeKcal,
        BigDecimal trendChangeKg,
        BigDecimal weeklyRateKg,
        int formulaTdeeKcal,
        Integer estimatedTdeeKcal,
        NutritionGoal goal,
        Targets currentBaseTargets,
        Targets recommendedTargets,
        Integer targetDeltaKcal,
        boolean calibrationSuggested,
        Map<NutritionGoal, Targets> recommendedByGoal) {
    }

    public record WeightTrendView(
        int days,
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal profileWeightKg,
        WeightEntryView todayEntry,
        WeightEntryView latestEntry,
        BigDecimal startTrendWeightKg,
        BigDecimal latestTrendWeightKg,
        BigDecimal changeKg,
        BigDecimal trendChangeKg,
        BigDecimal weeklyRateKg,
        BigDecimal lowestWeightKg,
        BigDecimal highestWeightKg,
        List<WeightPointView> points,
        AdaptiveTdeeView adaptiveTdee,
        BodyMeasurementsSummary latestMeasurements) {
        public WeightTrendView(
            int days,
            LocalDate startDate,
            LocalDate endDate,
            BigDecimal profileWeightKg,
            WeightEntryView todayEntry,
            WeightEntryView latestEntry,
            BigDecimal startTrendWeightKg,
            BigDecimal latestTrendWeightKg,
            BigDecimal changeKg,
            BigDecimal trendChangeKg,
            BigDecimal weeklyRateKg,
            BigDecimal lowestWeightKg,
            BigDecimal highestWeightKg,
            List<WeightPointView> points,
            AdaptiveTdeeView adaptiveTdee) {
            this(days, startDate, endDate, profileWeightKg, todayEntry, latestEntry, startTrendWeightKg,
                latestTrendWeightKg, changeKg, trendChangeKg, weeklyRateKg, lowestWeightKg, highestWeightKg,
                points, adaptiveTdee, null);
        }
    }
}
