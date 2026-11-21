package io.github.dayz316.ji.ai.internal.service;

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
}
