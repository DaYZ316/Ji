package io.github.dayz316.ji.training.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import static io.github.dayz316.ji.training.api.TrainingModels.*;

/**
 * Planning uses the same validation and writes as manual training plans.
 */
public interface TrainingPlanning {
    List<HistoryEntry> planningHistory(UUID user);

    Plan previewPlan(UUID user, Draft draft);

    Plan createPlan(UUID user, PlanInput input);

    WeeklyPlanPreview previewWeeklyPlan(UUID user, WeeklyPlanDraft draft);

    WeeklyPlanApplyResult applyWeeklyPlan(UUID user, WeeklyPlanApplyInput input);

    record Draft(@NotBlank @Size(max = 100) String name, @Size(max = 2000) String notes,
                 @NotEmpty @Size(max = 50) List<@NotNull @Valid PlanItemInput> exercises) {
    }

    record HistoryExercise(UUID exerciseId, String name, RecordType recordType, int completedSets,
                           int totalSets, Values latestActual, Instant completedAt) {
    }

    record HistoryEntry(UUID id, String name, WorkoutStatus status, Instant startedAt, Instant endedAt,
                        List<HistoryExercise> exercises) {
    }
}
