package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import io.github.dayz316.ji.training.api.ExerciseModels.*;

@TableName("exercise_alias_catalog")
public class ExerciseAlias {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID exerciseId;
    public String name;
    public String normalizedName;

    public UUID getId() { return id; }
    public UUID getExerciseId() { return exerciseId; }
    public String getName() { return name; }
    public String getNormalizedName() { return normalizedName; }
}
