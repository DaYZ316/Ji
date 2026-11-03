package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;

@TableName("exercise_identity")
public class ExerciseIdentity {
    @TableId(type = IdType.INPUT) public UUID id;
    public Origin origin;
    public UUID ownerId;
    public UUID getId() { return id; }
}
