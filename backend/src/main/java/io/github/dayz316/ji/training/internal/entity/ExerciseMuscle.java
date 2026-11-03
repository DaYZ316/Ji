package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import io.github.dayz316.ji.training.api.ExerciseModels.*;

@TableName("exercise_muscle_catalog")
public class ExerciseMuscle {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID exerciseId;
    public Muscle muscle;
    public Boolean isPrimary;

    public UUID getId() { return id; }
    public UUID getExerciseId() { return exerciseId; }
    public Muscle getMuscle() { return muscle; }
    public Boolean getIsPrimary() { return isPrimary; }
}
