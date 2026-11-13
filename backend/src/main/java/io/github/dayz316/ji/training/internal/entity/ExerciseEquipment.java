package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;

import java.util.UUID;

@TableName("exercise_equipment_catalog")
public class ExerciseEquipment {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID exerciseId;
    public Equipment equipment;

    public UUID getId() {
        return id;
    }

    public UUID getExerciseId() {
        return exerciseId;
    }

    public Equipment getEquipment() {
        return equipment;
    }
}
