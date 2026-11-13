package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_task_operation")
public class AiPlanOperation {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID sessionId;
    public String kind;
    public String requestHash;
    public Integer status;
    public String stage;
    public String agentState;
    public String confirmationContext;
    public Integer researchSearches;
    public Integer researchDocuments;
    public Long researchMillis;
    public String message;
    public String response;
    public String errorCode;
    public Integer errorStatus;
    public String errorMessageKey;
    public Instant createdAt;
    public Instant completedAt;
}
