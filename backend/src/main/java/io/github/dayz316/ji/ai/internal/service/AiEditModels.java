package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionGoal;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;
import io.github.dayz316.ji.training.api.TrainingModels.ScheduleDayType;
import io.github.dayz316.ji.training.api.TrainingModels.SetType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AiEditModels {
    private AiEditModels() {
    }

    public enum EditTargetType {
        TRAINING_PLAN(0),
        WEEKLY_SCHEDULE(1),
        ACTIVE_WORKOUT(2),
        WORKOUT_RECORD(3),
        MEAL(4),
        MEAL_TEMPLATE(5),
        NUTRITION_PROFILE(6);

        private final int code;

        EditTargetType(int code) {
            this.code = code;
        }

        public int code() {
            return code;
        }

        public static EditTargetType fromCode(int code) {
            for (var type : values()) {
                if (type.code == code) {
                    return type;
                }
            }
            throw new IllegalArgumentException("Unknown EditTargetType code: " + code);
        }
    }

    public enum EditProposalStatus {
        GENERATING(0),
        READY(1),
        FAILED(2);

        private final int code;

        EditProposalStatus(int code) {
            this.code = code;
        }

        public int code() {
            return code;
        }

        public static EditProposalStatus fromCode(int code) {
            for (var status : values()) {
                if (status.code == code) {
                    return status;
                }
            }
            throw new IllegalArgumentException("Unknown EditProposalStatus code: " + code);
        }
    }

    public enum DiffKind {
        CHANGED,
        ADDED,
        REMOVED
    }

    public record CreateEditRequest(
        @NotNull EditTargetType targetType,
        UUID targetId,
        @NotBlank @Size(max = 500) String instruction,
        @Size(max = 64) String timeZone) {
    }

    public record RefineEditRequest(
        @NotBlank @Size(max = 500) String instruction) {
    }

    public record EditTurnView(
        int turn,
        String instruction,
        String summary,
        Instant at) {
    }

    public record DiffItem(
        String group,
        String label,
        DiffKind kind,
        String before,
        String after,
        List<String> details) {
    }

    public record EditProposalView(
        UUID id,
        EditTargetType targetType,
        UUID targetId,
        String targetName,
        EditProposalStatus status,
        long baseVersion,
        int turnCount,
        int maxTurns,
        String summary,
        List<DiffItem> diffs,
        List<EditTurnView> turns,
        String failureCode,
        String routePath,
        Instant createdAt,
        Instant updatedAt,
        Instant expiresAt) {
    }

    public record ConfirmEditResponse(
        EditTargetType targetType,
        UUID targetId,
        String targetName,
        String routePath,
        List<String> notices) {
    }

    public record StopEditResponse(
        boolean stopped,
        EditProposalView proposal) {
    }

    // --- Structured AI Outputs (strict JSON) ---

    public record TargetValuesAi(
        @Min(1) @Max(100000) Integer reps,
        @DecimalMin("0") @DecimalMax("100000") @Digits(integer = 6, fraction = 3) BigDecimal weight,
        @DecimalMin("0.001") @DecimalMax("604800") @Digits(integer = 6, fraction = 3) BigDecimal durationSeconds,
        @DecimalMin("0.001") @DecimalMax("10000000") @Digits(integer = 8, fraction = 3) BigDecimal distanceMeters) {
    }

    public record PlanSetAi(
        @Valid TargetValuesAi values,
        @Min(0) @Max(3600) Integer restSeconds,
        SetType setType,
        @DecimalMin("5.0") @DecimalMax("10.0") @Digits(integer = 2, fraction = 1) BigDecimal rpe) {
    }

    public record PlanExerciseAi(
        @NotNull UUID exerciseId,
        @Min(0) @Max(3600) int restSeconds,
        @Size(max = 1000) String notes,
        @NotEmpty @Size(max = 30) List<@NotNull @Valid PlanSetAi> sets) {
    }

    public record PlanEditAiOutput(
        @NotBlank @Size(max = 400) String summary,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(max = 50) List<@NotNull @Valid PlanExerciseAi> exercises) {
    }

    public record ScheduleDayAi(
        @Min(1) @Max(7) int dayOfWeek,
        @NotNull ScheduleDayType dayType,
        UUID planId,
        @Size(max = 60) String label,
        @Size(max = 500) String notes) {
    }

    public record ScheduleEditAiOutput(
        @NotBlank @Size(max = 400) String summary,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid ScheduleDayAi> days) {
    }

    public record ActiveSetPatchAi(
        @NotNull UUID setId,
        @Valid TargetValuesAi values,
        @Min(0) @Max(3600) Integer restSeconds,
        SetType setType) {
    }

    public record ActiveExercisePatchAi(
        @NotNull UUID workoutExerciseId,
        @Min(0) @Max(3600) Integer restSeconds,
        @Size(max = 1000) String notes,
        @Valid PlanExerciseAi replaceWith,
        @Valid PlanSetAi remainingSetsTarget,
        @Size(max = 30) List<@NotNull @Valid ActiveSetPatchAi> setUpdates,
        @Size(max = 30) List<@NotNull @Valid PlanSetAi> addSets,
        @Size(max = 30) List<@NotNull UUID> removeSetIds) {
    }

    public record ActiveWorkoutEditAiOutput(
        @NotBlank @Size(max = 400) String summary,
        @Size(max = 2000) String workoutNotes,
        @Size(max = 50) List<@NotNull @Valid ActiveExercisePatchAi> updates,
        @Size(max = 50) List<@NotNull @Valid PlanExerciseAi> addExercises,
        @Size(max = 50) List<@NotNull UUID> removeExerciseIds) {
    }

    public record WorkoutSetCorrectionAi(
        @NotNull UUID setId,
        @Valid TargetValuesAi values,
        SetType setType,
        @DecimalMin("5.0") @DecimalMax("10.0") @Digits(integer = 2, fraction = 1) BigDecimal rpe) {
    }

    public record WorkoutRecordEditAiOutput(
        @NotBlank @Size(max = 400) String summary,
        @Size(max = 2000) String notes,
        LocalDate date,
        @Size(max = 300) List<@NotNull @Valid WorkoutSetCorrectionAi> sets) {
    }

    public record MealItemAi(
        @NotBlank @Size(max = 100) String name,
        @DecimalMin("0") @DecimalMax("5000") BigDecimal estimatedGrams,
        @Size(max = 40) String portionLabel,
        @NotNull @DecimalMin("0") @DecimalMax("20000") BigDecimal baseCaloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal proteinG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal carbsG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal baseFatG) {
    }

    public record MealEditAiOutput(
        @NotBlank @Size(max = 400) String summary,
        @NotBlank @Size(max = 100) String title,
        @NotNull MealType mealType,
        @NotNull OilLevel oilLevel,
        @NotNull LocalDate mealDate,
        @Size(max = 500) String notes,
        @NotEmpty @Size(max = 30) List<@NotNull @Valid MealItemAi> items) {
    }

    public record TemplateEditAiOutput(
        @NotBlank @Size(max = 400) String summary,
        @NotBlank @Size(max = 100) String name,
        @NotNull MealType defaultMealType,
        @NotNull OilLevel oilLevel,
        @NotEmpty @Size(max = 30) List<@NotNull @Valid MealItemAi> items) {
    }

    public record NutritionProfileEditAiOutput(
        @NotBlank @Size(max = 400) String summary,
        @NotNull NutritionGoal goal,
        @Min(800) @Max(10000) int targetCaloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("1000") BigDecimal targetProteinG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal targetCarbsG,
        @NotNull @DecimalMin("0") @DecimalMax("1000") BigDecimal targetFatG,
        boolean trainingDayBonusEnabled) {
    }
}
