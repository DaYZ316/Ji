package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.Instant;
import java.util.UUID;

@TableName("ai_plan_session")
public class AiPlanSession {
    @TableId(type=IdType.INPUT) public UUID id;
    public UUID userId;
    public Integer status;
    public Long version;
    public String assessment;
    public String questions;
    public String draft;
    public String preview;
    public String rationale;
    public UUID processingOperationId;
    public Instant processingUntil;
    public UUID savedPlanId;
    public Instant createdAt;
    public Instant updatedAt;
}
