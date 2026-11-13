package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;

import java.util.UUID;

@TableName("training_plan_exercise")
public class TrainingPlanExercise {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID planId;
    public UUID exerciseId;
    public Integer position;
    public String name;
    public RecordType recordType;
    public String snapshot;
    public Integer restSeconds;
    public String notes;

    public UUID getId() {
        return id;
    }

    public UUID getPlanId() {
        return planId;
    }

    public UUID getExerciseId() {
        return exerciseId;
    }

    public Integer getPosition() {
        return position;
    }

    public String getName() {
        return name;
    }

    public RecordType getRecordType() {
        return recordType;
    }

    public String getSnapshot() {
        return snapshot;
    }

    public Integer getRestSeconds() {
        return restSeconds;
    }

    public String getNotes() {
        return notes;
    }
}
