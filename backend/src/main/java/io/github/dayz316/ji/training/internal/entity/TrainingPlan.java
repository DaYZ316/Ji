package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.util.UUID;
import java.time.Instant;
import java.math.BigDecimal;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;

@TableName("training_plan")
public class TrainingPlan {
    @TableId(type = IdType.INPUT) public UUID id;
    public UUID userId;
    public String name;
    public String notes;
    public Long version;
    public Instant createdAt;
    public Instant updatedAt;
    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getName() { return name; }
    public String getNotes() { return notes; }
    public Long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
