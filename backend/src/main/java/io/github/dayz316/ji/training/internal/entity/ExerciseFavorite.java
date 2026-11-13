package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("exercise_favorite")
public class ExerciseFavorite {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID exerciseId;
    public Instant createdAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public UUID getExerciseId() {
        return exerciseId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
