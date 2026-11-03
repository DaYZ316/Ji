package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import java.math.BigDecimal;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;

@TableName("workout")
public class Workout {
    @TableId(type = IdType.INPUT) public UUID id;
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
    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getPlanId() { return planId; }
    public String getName() { return name; }
    public String getNotes() { return notes; }
    public WorkoutStatus getStatus() { return status; }
    public Long getVersion() { return version; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getEndedAt() { return endedAt; }
    public Instant getLastEventAt() { return lastEventAt; }
    public Instant getReceivedAt() { return receivedAt; }
}
