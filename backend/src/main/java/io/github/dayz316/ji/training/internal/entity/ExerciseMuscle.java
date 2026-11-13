package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;

import java.util.UUID;

@TableName("exercise_muscle_catalog")
public class ExerciseMuscle {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID exerciseId;
    public Muscle muscle;
    public Boolean isPrimary;

    public UUID getId() {
        return id;
    }

    public UUID getExerciseId() {
        return exerciseId;
    }

    public Muscle getMuscle() {
        return muscle;
    }

    public Boolean getIsPrimary() {
        return isPrimary;
    }
}
