package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import java.math.BigDecimal;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;

@TableName("workout_exercise")
public class WorkoutExercise {
    @TableId(type = IdType.INPUT) public UUID id;
    public UUID workoutId;
    public UUID exerciseId;
    public Integer position;
    public String name;
    public RecordType recordType;
    public String snapshot;
    public Integer restSeconds;
    public String notes;
    public UUID getId() { return id; }
    public UUID getWorkoutId() { return workoutId; }
    public UUID getExerciseId() { return exerciseId; }
    public Integer getPosition() { return position; }
    public String getName() { return name; }
    public RecordType getRecordType() { return recordType; }
    public String getSnapshot() { return snapshot; }
    public Integer getRestSeconds() { return restSeconds; }
    public String getNotes() { return notes; }
}
