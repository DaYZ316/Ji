package io.github.dayz316.ji.training.api;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import static io.github.dayz316.ji.training.api.TrainingModels.WorkoutReport;
import static io.github.dayz316.ji.training.api.TrainingModels.WorkoutSummary;

public interface TrainingStatusQueries {
    DailyBrief dailyBrief(UUID user, String timeZone);

    WorkoutReport workoutReport(UUID user, UUID workoutId);

    enum RecoveryStatus {
        FRESH, RECOVERING, FATIGUED
    }

    record MuscleRecovery(Muscle muscle, int setsLast7Days, Integer hoursSinceLastTrained, RecoveryStatus status) {
    }

    record RecommendedPlan(UUID id, String name, long version, int exerciseCount,
                           List<Muscle> targetMuscles, String reasonCode) {
    }

    record DailyBrief(WorkoutSummary activeWorkout, Integer daysSinceLastWorkout, Instant lastWorkoutAt,
                      String lastWorkoutName, List<MuscleRecovery> muscleRecovery,
                      RecommendedPlan recommendedPlan, String briefText) {
    }
}
