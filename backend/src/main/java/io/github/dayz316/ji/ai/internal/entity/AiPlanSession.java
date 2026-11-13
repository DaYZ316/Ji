package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.*;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_task")
public class AiPlanSession {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public Integer status;
    public Long version;
    public Integer taskType;
    public Integer trustLevel;
    public String title;
    public Boolean titleAttempted;
    public Boolean titleGenerating;
    public Integer titleSource;
    public UUID titleConnectionId;
    public String titleModel;
    public UUID workoutId;
    public UUID contextPlanId;
    public UUID parentTaskId;
    public UUID currentArtifactId;
    public UUID lastTurnOperationId;
    public String assessment;
    public String questions;
    public String draft;
    public String preview;
    public String rationale;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public UUID processingOperationId;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public Instant processingUntil;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public UUID savedPlanId;
    public Instant createdAt;
    public Instant updatedAt;
}
