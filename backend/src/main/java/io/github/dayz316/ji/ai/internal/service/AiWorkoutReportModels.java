package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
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

public final class AiWorkoutReportModels {
    private AiWorkoutReportModels() {
    }

    public enum ReportStatus {
        NONE, GENERATING, READY
    }

    public record GenerateWorkoutReportRequest(@Size(max = 64) String timeZone) {
    }

    public record NutritionOption(
        String title,
        int caloriesKcal,
        BigDecimal proteinG,
        BigDecimal carbsG,
        BigDecimal fatG,
        String note
    ) {
    }

    public record NutritionAdvice(
        int caloriesKcal,
        BigDecimal proteinG,
        BigDecimal carbsG,
        BigDecimal fatG,
        String timingTip,
        List<NutritionOption> options
    ) {
    }

    public record RecoveryAdvice(
        String restWindow,
        List<String> tips
    ) {
    }

    public record WorkoutAiReportView(
        UUID workoutId,
        String headline,
        String overallReview,
        List<String> highlights,
        List<String> improvements,
        NutritionAdvice nutrition,
        RecoveryAdvice recovery,
        Instant generatedAt
    ) {
    }

    public record WorkoutReportStateResponse(ReportStatus status, WorkoutAiReportView report) {
    }

    public record PendingWorkoutReportItem(
        UUID workoutId,
        String name,
        WorkoutStatus status,
        Instant startedAt,
        Instant endedAt,
        int completedSets,
        int effectiveSets
    ) {
    }

    public record PendingTodayReportsResponse(
        LocalDate date,
        List<PendingWorkoutReportItem> pending,
        int generatedCount
    ) {
    }

    record StoredReportPayload(
        String headline,
        String overallReview,
        List<String> highlights,
        List<String> improvements,
        NutritionAdvice nutrition,
        RecoveryAdvice recovery
    ) {
    }

    record NutritionOptionAiOutput(
        @NotBlank @Size(max = 80) String title,
        @Min(0) @Max(2000) int caloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("200") BigDecimal proteinG,
        @NotNull @DecimalMin("0") @DecimalMax("300") BigDecimal carbsG,
        @NotNull @DecimalMin("0") @DecimalMax("120") BigDecimal fatG,
        @NotBlank @Size(max = 140) String note
    ) {
    }

    record NutritionAdviceAiOutput(
        @Min(50) @Max(1500) int caloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("120") BigDecimal proteinG,
        @NotNull @DecimalMin("0") @DecimalMax("250") BigDecimal carbsG,
        @NotNull @DecimalMin("0") @DecimalMax("80") BigDecimal fatG,
        @NotBlank @Size(max = 240) String timingTip,
        @NotEmpty @Size(min = 2, max = 3) List<@NotNull @Valid NutritionOptionAiOutput> options
    ) {
    }

    record RecoveryAdviceAiOutput(
        @NotBlank @Size(max = 160) String restWindow,
        @NotEmpty @Size(min = 2, max = 3) List<@NotBlank @Size(max = 160) String> tips
    ) {
    }

    record WorkoutReportAiOutput(
        @NotBlank @Size(max = 80) String headline,
        @NotBlank @Size(max = 450) String overallReview,
        @NotEmpty @Size(min = 2, max = 4) List<@NotBlank @Size(max = 160) String> highlights,
        @NotEmpty @Size(min = 1, max = 3) List<@NotBlank @Size(max = 160) String> improvements,
        @NotNull @Valid NutritionAdviceAiOutput nutrition,
        @NotNull @Valid RecoveryAdviceAiOutput recovery
    ) {
    }
}
