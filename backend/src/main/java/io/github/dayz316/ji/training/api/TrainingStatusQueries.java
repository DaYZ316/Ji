package io.github.dayz316.ji.training.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import static io.github.dayz316.ji.training.api.TrainingModels.ExerciseStats;
import static io.github.dayz316.ji.training.api.TrainingModels.MuscleDistribution;
import static io.github.dayz316.ji.training.api.TrainingModels.WorkoutReport;
import static io.github.dayz316.ji.training.api.TrainingModels.WorkoutSummary;

public interface TrainingStatusQueries {
    DailyBrief dailyBrief(UUID user, String timeZone);

    WorkoutReport workoutReport(UUID user, UUID workoutId);

    DailyTrainingLoad dailyTrainingLoad(UUID user, LocalDate date, String timeZone);

    List<FinishedWorkoutSummary> finishedWorkoutsOnDate(UUID user, LocalDate date, String timeZone);

    List<RecentExercise> recentExercises(UUID user, int limit);

    MuscleDistribution muscleStats(UUID user, int days, String timeZone);

    ExerciseStats exerciseStats(UUID user, UUID exerciseId, int days, String timeZone);

    record FinishedWorkoutSummary(
        UUID workoutId,
        String name,
        TrainingModels.WorkoutStatus status,
        Instant startedAt,
        Instant endedAt,
        int completedSets,
        int effectiveSets
    ) {
    }

    record RecentExercise(UUID id, String name, RecordType recordType) {
    }

    enum RecoveryStatus {
        FRESH, RECOVERING, FATIGUED
    }

    enum LoadLevel {
        NONE, LIGHT, MODERATE, HIGH
    }

    record DailyTrainingLoad(LocalDate date, LoadLevel level, int effectiveSets, BigDecimal volumeKg,
                             long activeSeconds, List<Muscle> muscles) {
    }

    record MuscleRecovery(Muscle muscle, int setsLast7Days, Integer hoursSinceLastTrained, RecoveryStatus status) {
    }

    record RecommendedPlan(UUID id, String name, long version, int exerciseCount,
                           List<Muscle> targetMuscles, String reasonCode) {
    }

    record TodaySchedule(
        String scheduleName,
        int todayDayOfWeek,
        TrainingModels.ScheduleDayType dayType,
        String dayLabel,
        String dayNotes,
        boolean completedToday,
        boolean planMissing,
        int plannedTrainingDays,
        int completedTrainingDays,
        Integer nextTrainingDayOfWeek,
        String nextTrainingPlanName) {
    }

    record DailyBrief(WorkoutSummary activeWorkout, Integer daysSinceLastWorkout, Instant lastWorkoutAt,
                      String lastWorkoutName, List<MuscleRecovery> muscleRecovery,
                      RecommendedPlan recommendedPlan, String briefText, TodaySchedule todaySchedule) {
        public DailyBrief(WorkoutSummary activeWorkout, Integer daysSinceLastWorkout, Instant lastWorkoutAt,
                          String lastWorkoutName, List<MuscleRecovery> muscleRecovery,
                          RecommendedPlan recommendedPlan, String briefText) {
            this(activeWorkout, daysSinceLastWorkout, lastWorkoutAt, lastWorkoutName, muscleRecovery,
                recommendedPlan, briefText, null);
        }
    }
}
