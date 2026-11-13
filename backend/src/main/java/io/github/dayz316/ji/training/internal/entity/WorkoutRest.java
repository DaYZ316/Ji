package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@TableName("workout_rest")
public class WorkoutRest {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID workoutId;
    public UUID afterSetId;
    public UUID beforeSetId;
    public Integer targetSeconds;
    public Instant startedAt;
    public Instant endedAt;
    public BigDecimal actualSeconds;

    public UUID getId() {
        return id;
    }

    public UUID getWorkoutId() {
        return workoutId;
    }

    public UUID getAfterSetId() {
        return afterSetId;
    }

    public UUID getBeforeSetId() {
        return beforeSetId;
    }

    public Integer getTargetSeconds() {
        return targetSeconds;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    public BigDecimal getActualSeconds() {
        return actualSeconds;
    }
}
