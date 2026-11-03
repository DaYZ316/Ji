package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import java.math.BigDecimal;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;

@TableName("training_operation")
public class TrainingOperation {
    @TableId(type = IdType.INPUT) public UUID id;
    public UUID userId;
    public UUID resourceId;
    public String kind;
    public String requestHash;
    public Instant occurredAt;
    public Instant receivedAt;
    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getResourceId() { return resourceId; }
    public String getKind() { return kind; }
    public String getRequestHash() { return requestHash; }
    public Instant getOccurredAt() { return occurredAt; }
    public Instant getReceivedAt() { return receivedAt; }
}
