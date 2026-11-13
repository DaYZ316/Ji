package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_notification")
public class AiNotification {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID taskId;
    public UUID operationId;
    public Integer outcome;
    public String content;
    public Instant readAt;
    public Instant createdAt;
    public Instant updatedAt;
}
