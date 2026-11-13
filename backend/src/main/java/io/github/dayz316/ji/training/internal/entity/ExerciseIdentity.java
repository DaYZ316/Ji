package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;

import java.util.UUID;

@TableName("exercise_identity")
public class ExerciseIdentity {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public Origin origin;
    public UUID ownerId;

    public UUID getId() {
        return id;
    }
}
