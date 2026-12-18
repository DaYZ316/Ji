package io.github.dayz316.ji.training.api;

import com.baomidou.mybatisplus.annotation.EnumValue;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import static io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import java.util.Map;

public final class TrainingModels {
    private TrainingModels() {
    }

    public enum WorkoutStatus {
        IN_PROGRESS(0), PAUSED(1), COMPLETED(2), ENDED_EARLY(3), ABANDONED(4);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        WorkoutStatus(int code) {
            this.code = code;
        }

        public boolean open() {
            return this == IN_PROGRESS || this == PAUSED;
        }
    }

    public enum SetStatus {
        PENDING(0), RUNNING(1), COMPLETED(2), SKIPPED(3), UNFINISHED(4);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        SetStatus(int code) {
            this.code = code;
        }
    }

    public enum SetType {
        NORMAL(0), WARMUP(1), DROP(2), FAILURE(3);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        SetType(int code) {
            this.code = code;
        }
    }

    public enum ScheduleDayType {
        TRAINING(0), REST(1);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        ScheduleDayType(int code) {
            this.code = code;
        }
    }

    public enum MesocycleStatus {
        ACTIVE(0), COMPLETED(1), ARCHIVED(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        MesocycleStatus(int code) {
            this.code = code;
        }
    }

    public enum MesocycleWeekPhase {
        ACCUMULATION(0), INTENSIFICATION(1), DELOAD(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        MesocycleWeekPhase(int code) {
            this.code = code;
        }
    }

    public enum VolumeZone {
        UNDER, OPTIMAL, HIGH
    }

    public enum ProgressionStatus {
        PENDING(0), APPLIED(1), DISMISSED(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        ProgressionStatus(int code) {
            this.code = code;
        }
    }

    public enum ProgressionAction {
        INCREASE_WEIGHT, INCREASE_REPS, HOLD, DELOAD
    }

    public enum RecordKind {
        MAX_WEIGHT, MAX_E1RM, MAX_SET_VOLUME
    }

    public enum SoundPreset {
        CHIME(0), BEEP(1), BELL(2), SOFT(3);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        SoundPreset(int code) {
            this.code = code;
        }
    }

    public enum RestAlertMode {
        ONCE(0), INTERVAL(1), LOOP(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        RestAlertMode(int code) {
            this.code = code;
        }
    }

    public enum Action {
        START_SET, COMPLETE_SET, SKIP_SET, SKIP_EXERCISE, ADD_EXERCISE, ADD_SET, REMOVE_SET, REMOVE_EXERCISE,
        PAUSE, RESUME, FINISH, END_EARLY, ABANDON, NOTES,
        SET_TYPE, SET_RPE, ADJUST_REMAINING_SETS, REPLACE_EXERCISE
    }

    public record Values(
        @Min(1) @Max(100000) Integer reps,
        @DecimalMin("0") @DecimalMax("100000") @Digits(integer = 6, fraction = 3) BigDecimal weight,
        @DecimalMin("0.001") @DecimalMax("604800") @Digits(integer = 6, fraction = 3) BigDecimal durationSeconds,
        @DecimalMin("0.001") @DecimalMax("10000000") @Digits(integer = 8, fraction = 3) BigDecimal distanceMeters) {
    }

    public record Target(@Valid Values values, @Min(0) @Max(3600) Integer restSeconds, SetType setType,
                         @DecimalMin("5.0") @DecimalMax("10.0") @Digits(integer = 2, fraction = 1) BigDecimal rpe) {
        public Target(Values values, Integer restSeconds) {
            this(values, restSeconds, SetType.NORMAL, null);
        }
    }

    public record PlanItemInput(@NotNull UUID exerciseId, @NotNull RecordType recordType,
                                @Min(0) @Max(3600) int restSeconds, @Size(max = 1000) String notes,
                                @NotEmpty @Size(max = 30) List<@NotNull @Valid Target> sets) {
    }

    public record PlanInput(@NotNull UUID operationId, @NotNull Instant occurredAt,
                            @Min(0) long version, @NotBlank @Size(max = 100) String name,
                            @Size(max = 2000) String notes,
                            @NotNull @Size(max = 50) List<@NotNull @Valid PlanItemInput> exercises) {
    }

    public record Mutation(@NotNull UUID operationId, @NotNull Instant occurredAt, @Min(0) long version) {
    }

    public record SetCorrection(@NotNull UUID setId, @Valid Values values, SetType setType,
                                @DecimalMin("5.0") @DecimalMax("10.0") @Digits(integer = 2, fraction = 1) BigDecimal rpe) {
    }

    public record RecordCorrection(@NotNull UUID operationId, @NotNull Instant occurredAt, @Min(0) long version,
                                   @Size(max = 2000) String notes,
                                   @Size(max = 300) List<@NotNull @Valid SetCorrection> sets,
                                   LocalDate date, @Size(max = 60) String timeZone) {
        public RecordCorrection(UUID operationId, Instant occurredAt, long version, String notes,
                                List<SetCorrection> sets) {
            this(operationId, occurredAt, version, notes, sets, null, null);
        }
    }

    public record QuickLogInput(@NotNull UUID operationId, @NotNull Instant occurredAt, @NotNull UUID planId,
                                @Min(0) long planVersion, @NotNull LocalDate date,
                                @NotBlank @Size(max = 60) String timeZone) {
    }

    public record WorkoutDateInput(@NotNull UUID operationId, @NotNull Instant occurredAt, @Min(0) long version,
                                   @NotNull LocalDate date, @NotBlank @Size(max = 60) String timeZone) {
    }

    public record StartInput(@NotNull UUID operationId, @NotNull Instant occurredAt, @NotNull UUID planId,
                             @Min(0) long planVersion) {
    }

    public record Command(@NotNull UUID operationId, @NotNull Instant occurredAt, @Min(0) long version,
                          @NotNull Action action, UUID setId, UUID exerciseId, @Valid Values values,
                          @Valid PlanItemInput exercise, @Valid Target target, @Size(max = 2000) String notes,
                          SetType setType,
                          @DecimalMin("5.0") @DecimalMax("10.0") @Digits(integer = 2, fraction = 1) BigDecimal rpe) {
        public Command(UUID operationId, Instant occurredAt, long version, Action action, UUID setId,
                       UUID exerciseId, Values values, PlanItemInput exercise, Target target, String notes) {
            this(operationId, occurredAt, version, action, setId, exerciseId, values, exercise, target, notes, null, null);
        }
    }

    public record CommandBatch(@NotEmpty @Size(max = 50) List<@NotNull @Valid Command> commands) {
    }

    public record PlanItem(UUID id, UUID exerciseId, String name, RecordType recordType,
                           int restSeconds, String notes, Detail snapshot, List<Target> sets) {
    }

    public record Plan(UUID id, String name, String notes, long version, Instant updatedAt, List<PlanItem> exercises) {
    }

    public record PlanSummary(UUID id, String name, String notes, long version, Instant updatedAt, int exerciseCount) {
    }

    public record PreviousSet(Values values, BigDecimal rpe, Instant completedAt) {
    }

    public record SetView(UUID id, int position, SetStatus status, Values target, Values actual,
                          int restSeconds, Instant startedAt, Instant completedAt,
                          SetType setType, BigDecimal rpe, PreviousSet previous) {
        public SetView(UUID id, int position, SetStatus status, Values target, Values actual,
                       int restSeconds, Instant startedAt, Instant completedAt) {
            this(id, position, status, target, actual, restSeconds, startedAt, completedAt, SetType.NORMAL, null, null);
        }
    }

    public record WorkoutItem(UUID id, UUID exerciseId, String name, RecordType recordType,
                              int restSeconds, String notes, Detail snapshot, List<SetView> sets) {
    }

    public record Rest(UUID id, UUID afterSetId, UUID beforeSetId, int targetSeconds,
                       Instant startedAt, Instant endedAt, BigDecimal actualSeconds) {
    }

    public record Pause(UUID id, Instant startedAt, Instant endedAt) {
    }

    public record Session(UUID id, UUID planId, String name, String notes, WorkoutStatus status, long version,
                          Instant startedAt, Instant endedAt, Instant serverNow, List<WorkoutItem> exercises,
                          List<Rest> rests, List<Pause> pauses, boolean quickLogged) {
        public Session(UUID id, UUID planId, String name, String notes, WorkoutStatus status, long version,
                       Instant startedAt, Instant endedAt, Instant serverNow, List<WorkoutItem> exercises,
                       List<Rest> rests, List<Pause> pauses) {
            this(id, planId, name, notes, status, version, startedAt, endedAt, serverNow, exercises, rests, pauses, false);
        }
    }

    public record WorkoutSummary(UUID id, String name, WorkoutStatus status, Instant startedAt, Instant endedAt,
                                 int completedSets, int totalSets, boolean quickLogged) {
        public WorkoutSummary(UUID id, String name, WorkoutStatus status, Instant startedAt, Instant endedAt,
                              int completedSets, int totalSets) {
            this(id, name, status, startedAt, endedAt, completedSets, totalSets, false);
        }
    }

    public record History(List<WorkoutSummary> items, int page, int size, long totalElements, int totalPages) {
    }

    public record CalendarDay(String date, long recordCount, long completed, long endedEarly, long abandoned,
                              long completedSets) {
    }

    public record HistoryCalendar(String month, String timeZone, List<CalendarDay> days) {
    }

    public record PersonalRecord(UUID exerciseId, String exerciseName, RecordKind kind,
                                 BigDecimal previousValue, BigDecimal newValue, UUID setId) {
    }

    public record MuscleSetCount(Muscle muscle, int primarySets, int secondarySets) {
    }

    public record WorkoutReport(UUID workoutId, WorkoutStatus status, Instant startedAt, Instant endedAt,
                                long totalSeconds, long activeSeconds, int completedSets, int effectiveSets,
                                int skippedSets, int unfinishedSets, BigDecimal totalVolumeKg,
                                List<PersonalRecord> prs, List<MuscleSetCount> muscleSets, boolean quickLogged) {
        public WorkoutReport(UUID workoutId, WorkoutStatus status, Instant startedAt, Instant endedAt,
                             long totalSeconds, long activeSeconds, int completedSets, int effectiveSets,
                             int skippedSets, int unfinishedSets, BigDecimal totalVolumeKg,
                             List<PersonalRecord> prs, List<MuscleSetCount> muscleSets) {
            this(workoutId, status, startedAt, endedAt, totalSeconds, activeSeconds, completedSets, effectiveSets,
                skippedSets, unfinishedSets, totalVolumeKg, prs, muscleSets, false);
        }
    }

    public record E1rmPoint(String date, Instant workoutAt, UUID workoutId, BigDecimal weight, int reps,
                            BigDecimal e1rm) {
    }

    public record RecentSetPoint(Instant workoutAt, int position, SetType setType, Values actual, BigDecimal rpe) {
    }

    public record ExerciseStats(UUID exerciseId, RecordType recordType, BigDecimal bestWeight,
                                BigDecimal bestE1rm, BigDecimal bestSetVolume, int totalEffectiveSets,
                                List<E1rmPoint> e1rmTrend, List<RecentSetPoint> recentSets) {
    }

    public record MuscleDistribution(int days, int totalEffectiveSets, int workoutCount, List<MuscleSetCount> muscles) {
    }

    public record ScheduleDayInput(
        @Min(1) @Max(7) int dayOfWeek,
        @NotNull ScheduleDayType dayType,
        UUID planId,
        @Size(max = 60) String label,
        @Size(max = 500) String notes) {
    }

    public record WeeklyScheduleInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @Min(0) long version,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid ScheduleDayInput> days) {
    }

    public record WeeklyScheduleDayView(
        int dayOfWeek,
        ScheduleDayType dayType,
        UUID planId,
        String planName,
        Long planVersion,
        Integer planExerciseCount,
        List<Muscle> targetMuscles,
        boolean planMissing,
        String label,
        String notes,
        boolean isToday,
        boolean completedThisWeek,
        UUID completedWorkoutId,
        String completedWorkoutName) {
    }

    public record MuscleVolumeSummary(
        Muscle muscle,
        int effectiveSets,
        VolumeZone zone,
        int minOptimalSets,
        int maxOptimalSets) {
    }

    public record MesocycleWeekInput(
        @Min(1) @Max(8) int weekNumber,
        @NotNull MesocycleWeekPhase phase,
        @NotNull @DecimalMin("0.0") @DecimalMax("5.0") BigDecimal targetRir,
        @NotNull @DecimalMin("0.40") @DecimalMax("1.25") BigDecimal volumeMultiplier,
        @NotNull @DecimalMin("0.50") @DecimalMax("1.15") BigDecimal intensityMultiplier,
        @Size(max = 500) String notes) {
    }

    public record MesocycleInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Size(max = 40) String goal,
        @Min(4) @Max(8) int durationWeeks,
        LocalDate startDate,
        @Size(max = 60) String timeZone,
        boolean deloadFinalWeek,
        UUID scheduleId,
        @Size(max = 2000) String notes,
        @Size(max = 8) List<@NotNull @Valid MesocycleWeekInput> weeks) {
    }

    public record MesocycleWeekView(
        int weekNumber,
        MesocycleWeekPhase phase,
        BigDecimal targetRir,
        BigDecimal volumeMultiplier,
        BigDecimal intensityMultiplier,
        String notes) {
    }

    public record MesocycleView(
        UUID id,
        UUID scheduleId,
        String name,
        String goal,
        MesocycleStatus status,
        int durationWeeks,
        LocalDate startDate,
        String timeZone,
        boolean deloadFinalWeek,
        int currentWeekNumber,
        MesocycleWeekView currentWeek,
        List<MesocycleWeekView> weeks,
        String notes,
        long version,
        Instant createdAt,
        Instant updatedAt) {
    }

    public record ProgressionItem(
        UUID planId,
        String planName,
        UUID exerciseId,
        String exerciseName,
        ProgressionAction action,
        BigDecimal currentWeight,
        BigDecimal suggestedWeight,
        Integer currentReps,
        Integer suggestedReps,
        BigDecimal averageRpe,
        String reason) {
    }

    public record WeeklyProgressionView(
        UUID id,
        LocalDate weekStartDate,
        UUID mesocycleId,
        ProgressionStatus status,
        String summaryText,
        List<ProgressionItem> items,
        Instant appliedAt,
        Instant dismissedAt,
        long version,
        Instant createdAt) {
    }

    public record WeeklyScheduleView(
        boolean exists,
        UUID id,
        String name,
        String notes,
        long version,
        Instant updatedAt,
        String timeZone,
        String weekStartDate,
        int todayDayOfWeek,
        int plannedTrainingDays,
        int completedTrainingDays,
        int totalWorkoutsThisWeek,
        List<WeeklyScheduleDayView> days,
        List<MuscleVolumeSummary> plannedMuscleVolumes,
        MesocycleView activeMesocycle) {
        public WeeklyScheduleView(
            boolean exists,
            UUID id,
            String name,
            String notes,
            long version,
            Instant updatedAt,
            String timeZone,
            String weekStartDate,
            int todayDayOfWeek,
            int plannedTrainingDays,
            int completedTrainingDays,
            int totalWorkoutsThisWeek,
            List<WeeklyScheduleDayView> days) {
            this(exists, id, name, notes, version, updatedAt, timeZone, weekStartDate, todayDayOfWeek,
                plannedTrainingDays, completedTrainingDays, totalWorkoutsThisWeek, days, List.of(), null);
        }
    }

    public record WeeklyNewPlanDraft(
        @NotBlank @Size(max = 40) String key,
        @NotNull @Valid TrainingPlanning.Draft draft) {
    }

    public record WeeklyDayDraft(
        @Min(1) @Max(7) int dayOfWeek,
        @NotNull ScheduleDayType dayType,
        @Size(max = 40) String planKey,
        UUID existingPlanId,
        @Size(max = 60) String label,
        @Size(max = 500) String notes) {
    }

    public record WeeklyPlanDraft(
        @Min(0) long scheduleVersion,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(max = 7) List<@NotNull @Valid WeeklyNewPlanDraft> newPlans,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid WeeklyDayDraft> days) {
    }

    public record WeeklyPlanApplyInput(
        @NotNull UUID operationId,
        @NotNull Instant occurredAt,
        @NotNull @Valid WeeklyPlanDraft draft) {
    }

    public record WeeklyTemplateExercisePreview(
        UUID exerciseId,
        String name,
        RecordType recordType,
        int restSeconds,
        String notes,
        List<Muscle> primaryMuscles,
        List<Target> sets) {
    }

    public record WeeklyTemplatePreview(
        String key,
        String name,
        String notes,
        List<WeeklyTemplateExercisePreview> exercises) {
    }

    public record WeeklyScheduleDayPreview(
        int dayOfWeek,
        ScheduleDayType dayType,
        String source,
        String planKey,
        UUID existingPlanId,
        String planName,
        int exerciseCount,
        int totalSets,
        List<Muscle> targetMuscles,
        String label,
        String notes) {
    }

    public record WeeklyPlanPreview(
        String name,
        String notes,
        int plannedTrainingDays,
        int restDays,
        int newPlanCount,
        int reusedPlanCount,
        List<WeeklyTemplatePreview> newPlans,
        List<WeeklyScheduleDayPreview> days,
        List<MuscleSetCount> weeklyMuscleSets) {
    }

    public record WeeklyPlanApplyResult(
        UUID id,
        WeeklyScheduleView schedule,
        List<PlanSummary> createdPlans) {
    }

    public record SoundPreferences(
        @NotNull Boolean enabled,
        @NotNull SoundPreset preset,
        @NotNull @Min(10) @Max(100) Integer volume,
        @NotNull Boolean restEndEnabled,
        @NotNull Boolean countdownEnabled,
        @NotNull Boolean setCompleteEnabled,
        @NotNull Boolean workoutCompleteEnabled,
        @NotNull Boolean vibrationEnabled,
        RestAlertMode restAlertMode,
        Integer restAlertDurationSeconds) {
        public static final int DEFAULT_ALERT_DURATION_SECONDS = 15;

        public static SoundPreferences defaults() {
            return new SoundPreferences(
                true, SoundPreset.CHIME, 75, true, true, true, true, true,
                RestAlertMode.ONCE, DEFAULT_ALERT_DURATION_SECONDS);
        }
    }

    public record TrainingPreferencesView(
        long version,
        SoundPreferences sound) {
    }

    public record TrainingPreferencesInput(
        @NotNull UUID operationId,
        @NotNull @Min(0) Long version,
        @NotNull @Valid SoundPreferences sound) {
    }

    public record SubstituteOption(UUID exerciseId, String name, ExerciseModels.Origin origin,
                                   RecordType recordType, List<Muscle> primaryMuscles,
                                   List<ExerciseModels.Equipment> equipment, ExerciseModels.Category category,
                                   BigDecimal suggestedWeight, Integer suggestedReps, boolean hasHistory, String reason) {
    }

    public record WorkoutSubstitutes(Map<UUID, List<SubstituteOption>> exercises) {
    }

    public record ExerciseSubstitutes(UUID workoutExerciseId, List<SubstituteOption> options) {
    }
}
