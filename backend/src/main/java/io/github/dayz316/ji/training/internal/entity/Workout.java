package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;

import java.time.Instant;
import java.util.UUID;

@TableName("workout")
public class Workout {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID planId;
    public String name;
    public String notes;
    public WorkoutStatus status;
    public Long version;
    public Instant startedAt;
    public Instant endedAt;
    public Instant lastEventAt;
    public Instant receivedAt;
    public Boolean quickLogged;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public UUID getPlanId() {
        return planId;
    }

    public String getName() {
        return name;
    }

    public String getNotes() {
        return notes;
    }

    public WorkoutStatus getStatus() {
        return status;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    public Instant getLastEventAt() {
        return lastEventAt;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }

    public Boolean getQuickLogged() {
        return quickLogged;
    }
}
