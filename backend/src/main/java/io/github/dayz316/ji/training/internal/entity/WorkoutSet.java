package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import java.math.BigDecimal;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;

@TableName("workout_set")
public class WorkoutSet {
    @TableId(type = IdType.INPUT) public UUID id;
    public UUID workoutExerciseId;
    public Integer position;
    public SetStatus status;
    public Integer targetReps;
    public BigDecimal targetWeight;
    public BigDecimal targetDurationSeconds;
    public BigDecimal targetDistanceMeters;
    public Integer reps;
    public BigDecimal weight;
    public BigDecimal durationSeconds;
    public BigDecimal distanceMeters;
    public Integer restSeconds;
    public Instant startedAt;
    public Instant completedAt;
    public UUID getId() { return id; }
    public UUID getWorkoutExerciseId() { return workoutExerciseId; }
    public Integer getPosition() { return position; }
    public SetStatus getStatus() { return status; }
    public Integer getTargetReps() { return targetReps; }
    public BigDecimal getTargetWeight() { return targetWeight; }
    public BigDecimal getTargetDurationSeconds() { return targetDurationSeconds; }
    public BigDecimal getTargetDistanceMeters() { return targetDistanceMeters; }
    public Integer getReps() { return reps; }
    public BigDecimal getWeight() { return weight; }
    public BigDecimal getDurationSeconds() { return durationSeconds; }
    public BigDecimal getDistanceMeters() { return distanceMeters; }
    public Integer getRestSeconds() { return restSeconds; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getCompletedAt() { return completedAt; }
}
