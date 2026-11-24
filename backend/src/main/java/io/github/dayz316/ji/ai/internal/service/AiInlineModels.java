package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionConfidence;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;
import io.github.dayz316.ji.training.api.ExerciseModels;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AiInlineModels {
    private AiInlineModels() {
    }

    public record SubstituteRequest(
        @NotNull UUID workoutId,
        @NotNull UUID workoutExerciseId,
        @Size(max = 200) String reason,
        @Size(max = 20) List<@NotNull Equipment> availableEquipment
    ) {
    }

    public record SubstituteOption(
        UUID exerciseId,
        String name,
        RecordType recordType,
        BigDecimal suggestedWeight,
        Integer suggestedReps,
        String reason,
        ExerciseModels.Detail snapshot
    ) {
    }

    public record SubstituteResponse(List<SubstituteOption> options) {
    }

    public record SetAdjustmentRequest(
        @NotNull UUID workoutId,
        @NotNull UUID workoutExerciseId,
        @NotNull UUID completedSetId
    ) {
    }

    public record SetAdjustmentResponse(
        boolean applicable,
        @DecimalMin("0") @DecimalMax("100000") BigDecimal suggestedWeight,
        @Min(1) @Max(100000) Integer suggestedReps,
        @Min(0) @Max(3600) Integer suggestedRestSeconds,
        @Size(max = 40) String reason
    ) {
    }

    public record WorkoutRecapRequest(@NotNull UUID workoutId) {
    }

    public record WorkoutRecapResponse(@NotBlank @Size(max = 30) String recap) {
    }

    record SubstituteAiCandidate(
        @NotNull UUID exerciseId,
        @DecimalMin("0") @DecimalMax("100000") BigDecimal suggestedWeight,
        @Min(1) @Max(100000) Integer suggestedReps,
        @NotBlank @Size(max = 20) String reason
    ) {
    }

    record SubstituteAiOutput(
        @NotEmpty @Size(min = 1, max = 3) List<@NotNull @Valid SubstituteAiCandidate> options
    ) {
    }

    record SetAdjustmentAiOutput(
        @NotNull Boolean applicable,
        @DecimalMin("0") @DecimalMax("100000") BigDecimal suggestedWeight,
        @Min(1) @Max(100000) Integer suggestedReps,
        @Min(0) @Max(3600) Integer suggestedRestSeconds,
        @Size(max = 40) String reason
    ) {
    }

    record WorkoutRecapAiOutput(@NotBlank String recap) {
    }

    public record MealParseRequest(
        @Size(max = 500) String text,
        @Size(max = 3_000_000) String imageDataUrl,
        MealType mealTypeHint,
        @NotNull LocalDate date,
        @NotNull @Size(max = 64) String timeZone
    ) {
    }

    public record ParsedMealItem(
        String name,
        BigDecimal estimatedGrams,
        String portionLabel,
        BigDecimal caloriesKcal,
        BigDecimal proteinG,
        BigDecimal carbsG,
        BigDecimal fatG
    ) {
    }

    public record MealParseResponse(
        String title,
        String description,
        MealType mealType,
        OilLevel oilLevel,
        NutritionConfidence confidence,
        List<ParsedMealItem> items,
        String note
    ) {
    }

    public record MealRefineTurn(
        @NotBlank @Size(max = 300) String instruction,
        @Size(max = 200) String summary
    ) {
    }

    public record MealRefineItemInput(
        @NotBlank @Size(max = 100) String name,
        @DecimalMin("0") @DecimalMax("5000") BigDecimal estimatedGrams,
        @Size(max = 40) String portionLabel,
        @NotNull @DecimalMin("0") @DecimalMax("20000") BigDecimal caloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal proteinG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal carbsG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal fatG
    ) {
    }

    public record MealRefineRequest(
        @NotBlank @Size(max = 100) String currentTitle,
        @NotBlank @Size(max = 800) String currentDescription,
        @NotNull MealType currentMealType,
        @NotNull OilLevel currentOilLevel,
        @Size(max = 30) List<@NotNull @Valid MealRefineItemInput> currentItems,
        @Size(max = 300) String instruction,
        @Size(max = 6) List<@NotNull @Valid MealRefineTurn> history,
        @NotNull LocalDate date,
        @NotNull @Size(max = 64) String timeZone
    ) {
    }

    public record MealRefineResponse(
        String title,
        String description,
        MealType mealType,
        OilLevel oilLevel,
        NutritionConfidence confidence,
        List<ParsedMealItem> items,
        String note,
        String changeSummary
    ) {
    }

    record MealParseAiItem(
        @NotBlank @Size(max = 100) String name,
        @DecimalMin("0") @DecimalMax("5000") BigDecimal grams,
        @Size(max = 40) String portion,
        @NotNull @DecimalMin("0") @DecimalMax("20000") BigDecimal calories,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal protein,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal carbs,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal fat
    ) {
    }

    record MealParseAiOutput(
        @NotNull MealType mealType,
        @NotNull OilLevel oilLevel,
        @NotNull NutritionConfidence confidence,
        @NotBlank @Size(max = 100) String title,
        @Size(max = 500) String description,
        @NotEmpty @Size(max = 30) List<@NotNull @Valid MealParseAiItem> items,
        @Size(max = 200) String note
    ) {
    }

    record MealRefineAiOutput(
        @NotNull MealType mealType,
        @NotNull OilLevel oilLevel,
        @NotNull NutritionConfidence confidence,
        @NotBlank @Size(max = 100) String title,
        @NotBlank @Size(max = 500) String description,
        @NotEmpty @Size(max = 30) List<@NotNull @Valid MealParseAiItem> items,
        @Size(max = 200) String note,
        @Size(max = 120) String changeSummary
    ) {
    }
}
