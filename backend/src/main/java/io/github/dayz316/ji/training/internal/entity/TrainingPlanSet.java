package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.TrainingModels.SetType;

import java.math.BigDecimal;
import java.util.UUID;

@TableName("training_plan_set")
public class TrainingPlanSet {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID planExerciseId;
    public Integer position;
    public Integer reps;
    public BigDecimal weight;
    public BigDecimal durationSeconds;
    public BigDecimal distanceMeters;
    public Integer restSeconds;
    public SetType setType;
    public BigDecimal rpe;

    public UUID getId() {
        return id;
    }

    public UUID getPlanExerciseId() {
        return planExerciseId;
    }

    public Integer getPosition() {
        return position;
    }

    public Integer getReps() {
        return reps;
    }

    public BigDecimal getWeight() {
        return weight;
    }

    public BigDecimal getDurationSeconds() {
        return durationSeconds;
    }

    public BigDecimal getDistanceMeters() {
        return distanceMeters;
    }

    public Integer getRestSeconds() {
        return restSeconds;
    }

    public SetType getSetType() {
        return setType;
    }

    public BigDecimal getRpe() {
        return rpe;
    }
}
