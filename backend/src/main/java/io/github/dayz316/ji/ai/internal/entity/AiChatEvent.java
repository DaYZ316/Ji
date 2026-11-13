package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_chat_event")
public class AiChatEvent {
    @TableId(type = IdType.AUTO)
    public Long id;
    public UUID userId;
    public UUID taskId;
    public UUID operationId;
    public String kind;
    public String payload;
    public Instant createdAt;
}
