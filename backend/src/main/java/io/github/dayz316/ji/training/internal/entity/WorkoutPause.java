package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import java.math.BigDecimal;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;

@TableName("workout_pause")
public class WorkoutPause {
    @TableId(type = IdType.INPUT) public UUID id;
    public UUID workoutId;
    public Instant startedAt;
    public Instant endedAt;
    public UUID getId() { return id; }
    public UUID getWorkoutId() { return workoutId; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getEndedAt() { return endedAt; }
}
