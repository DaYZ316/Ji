package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import io.github.dayz316.ji.training.api.ExerciseModels.*;

@TableName("exercise_equipment_catalog")
public class ExerciseEquipment {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID exerciseId;
    public Equipment equipment;

    public UUID getId() { return id; }
    public UUID getExerciseId() { return exerciseId; }
    public Equipment getEquipment() { return equipment; }
}
