package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import java.math.BigDecimal;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;

@TableName("training_plan_set")
public class TrainingPlanSet {
    @TableId(type = IdType.INPUT) public UUID id;
    public UUID planExerciseId;
    public Integer position;
    public Integer reps;
    public BigDecimal weight;
    public BigDecimal durationSeconds;
    public BigDecimal distanceMeters;
    public Integer restSeconds;
    public UUID getId() { return id; }
    public UUID getPlanExerciseId() { return planExerciseId; }
    public Integer getPosition() { return position; }
    public Integer getReps() { return reps; }
    public BigDecimal getWeight() { return weight; }
    public BigDecimal getDurationSeconds() { return durationSeconds; }
    public BigDecimal getDistanceMeters() { return distanceMeters; }
    public Integer getRestSeconds() { return restSeconds; }
}
