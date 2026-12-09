package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_workout_report")
public class AiWorkoutReport {
    @TableId(type = IdType.INPUT)
    public UUID workoutId;
    public UUID userId;
    public Integer schemaVersion;
    public String payload;
    public Integer source;
    public String model;
    public Instant generatedAt;
    public Instant updatedAt;

    public UUID getWorkoutId() {
        return workoutId;
    }

    public UUID getUserId() {
        return userId;
    }
}
