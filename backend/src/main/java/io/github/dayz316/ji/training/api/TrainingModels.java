package io.github.dayz316.ji.training.api;

import com.baomidou.mybatisplus.annotation.EnumValue;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;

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

    public enum Action {START_SET, COMPLETE_SET, SKIP_SET, SKIP_EXERCISE, ADD_EXERCISE, ADD_SET, REMOVE_SET, REMOVE_EXERCISE, PAUSE, RESUME, FINISH, END_EARLY, ABANDON, NOTES}

    public record Values(
        @Min(1) @Max(100000) Integer reps,
        @DecimalMin("0") @DecimalMax("100000") @Digits(integer = 6, fraction = 3) BigDecimal weight,
        @DecimalMin("0.001") @DecimalMax("604800") @Digits(integer = 6, fraction = 3) BigDecimal durationSeconds,
        @DecimalMin("0.001") @DecimalMax("10000000") @Digits(integer = 8, fraction = 3) BigDecimal distanceMeters) {
    }

    public record Target(@Valid Values values, @Min(0) @Max(3600) Integer restSeconds) {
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

    public record StartInput(@NotNull UUID operationId, @NotNull Instant occurredAt, @NotNull UUID planId,
                             @Min(0) long planVersion) {
    }

    public record Command(@NotNull UUID operationId, @NotNull Instant occurredAt, @Min(0) long version,
                          @NotNull Action action, UUID setId, UUID exerciseId, @Valid Values values,
                          @Valid PlanItemInput exercise, @Valid Target target, @Size(max = 2000) String notes) {
    }

    public record PlanItem(UUID id, UUID exerciseId, String name, RecordType recordType,
                           int restSeconds, String notes, Detail snapshot, List<Target> sets) {
    }

    public record Plan(UUID id, String name, String notes, long version, Instant updatedAt, List<PlanItem> exercises) {
    }

    public record PlanSummary(UUID id, String name, String notes, long version, Instant updatedAt, int exerciseCount) {
    }

    public record SetView(UUID id, int position, SetStatus status, Values target, Values actual,
                          int restSeconds, Instant startedAt, Instant completedAt) {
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
                          List<Rest> rests, List<Pause> pauses) {
    }

    public record WorkoutSummary(UUID id, String name, WorkoutStatus status, Instant startedAt, Instant endedAt,
                                 int completedSets, int totalSets) {
    }

    public record History(List<WorkoutSummary> items, int page, int size, long totalElements, int totalPages) {
    }

    public record CalendarDay(String date, long recordCount, long completed, long endedEarly, long abandoned,
                              long completedSets) {
    }

    public record HistoryCalendar(String month, String timeZone, List<CalendarDay> days) {
    }
}
