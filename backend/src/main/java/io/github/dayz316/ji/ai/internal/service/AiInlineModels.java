package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionConfidence;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;
import io.github.dayz316.ji.training.api.ExerciseModels;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.MesocycleWeekPhase;
import io.github.dayz316.ji.training.api.TrainingModels.ScheduleDayType;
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
import java.time.Instant;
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

    public enum MealLogStatus {
        PENDING
    }

    public record MealLogAcceptedResponse(
        UUID jobId,
        LocalDate date,
        MealLogStatus status,
        Instant submittedAt
    ) {
    }

    public record PendingMealLogItem(
        UUID jobId,
        LocalDate date,
        Instant submittedAt
    ) {
    }

    public record PendingMealLogsResponse(
        LocalDate date,
        List<PendingMealLogItem> items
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

    public record ProgramDraftRequest(
        @NotBlank @Size(max = 40) String goal,
        @Min(2) @Max(6) int daysPerWeek,
        @Min(4) @Max(8) int durationWeeks,
        boolean deloadFinalWeek,
        @Size(max = 15) List<@NotNull Muscle> focusMuscles,
        @Size(max = 300) String instruction
    ) {
    }

    public record ProgramDraftExercise(
        UUID exerciseId,
        String name,
        RecordType recordType,
        List<Muscle> primaryMuscles,
        int sets,
        Integer reps,
        BigDecimal weight,
        int restSeconds,
        String notes
    ) {
    }

    public record ProgramDraftPlan(
        String key,
        String name,
        String notes,
        List<ProgramDraftExercise> exercises
    ) {
    }

    public record ProgramDraftDay(
        int dayOfWeek,
        ScheduleDayType dayType,
        String planKey,
        String label
    ) {
    }

    public record ProgramDraftWeek(
        int weekNumber,
        MesocycleWeekPhase phase,
        BigDecimal targetRir,
        BigDecimal volumeMultiplier,
        BigDecimal intensityMultiplier,
        String notes
    ) {
    }

    public record ProgramDraftResponse(
        String scheduleName,
        String notes,
        String rationale,
        String goal,
        int durationWeeks,
        boolean deloadFinalWeek,
        List<ProgramDraftPlan> plans,
        List<ProgramDraftDay> days,
        List<ProgramDraftWeek> weeks
    ) {
    }

    record ProgramDraftAiExercise(
        @NotNull UUID exerciseId,
        @Min(1) @Max(12) int sets,
        @Min(1) @Max(100) Integer reps,
        @DecimalMin("0") @DecimalMax("500") BigDecimal weight,
        @Min(15) @Max(3600) Integer restSeconds,
        @Size(max = 200) String notes
    ) {
    }

    record ProgramDraftAiPlan(
        @NotBlank @Size(max = 40) String key,
        @NotBlank @Size(max = 60) String name,
        @Size(max = 300) String notes,
        @NotEmpty @Size(max = 12) List<@NotNull @Valid ProgramDraftAiExercise> exercises
    ) {
    }

    record ProgramDraftAiDay(
        @Min(1) @Max(7) int dayOfWeek,
        @NotNull ScheduleDayType dayType,
        @Size(max = 40) String planKey,
        @Size(max = 60) String label
    ) {
    }

    record ProgramDraftAiOutput(
        @NotBlank @Size(max = 80) String scheduleName,
        @Size(max = 400) String notes,
        @NotBlank @Size(max = 300) String rationale,
        @NotEmpty @Size(max = 7) List<@NotNull @Valid ProgramDraftAiPlan> plans,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid ProgramDraftAiDay> days
    ) {
    }
}
