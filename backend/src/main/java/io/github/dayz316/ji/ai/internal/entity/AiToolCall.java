package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_tool_call")
public class AiToolCall {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID taskId;
    public UUID operationId;
    public UUID assistantEntryId;
    public String callId;
    public Integer sequence;
    public String name;
    public String arguments;
    public String preview;
    public String manualEvidence;
    public String result;
    public Integer state;
    public Long revision;
    public Instant createdAt;
    public Instant updatedAt;
}
