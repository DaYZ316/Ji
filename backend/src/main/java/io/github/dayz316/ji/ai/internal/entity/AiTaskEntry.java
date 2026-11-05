package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.Instant;
import java.util.UUID;

@TableName("ai_task_entry")
public class AiTaskEntry {
    @TableId(type=IdType.INPUT) public UUID id;
    public UUID userId;
    public UUID taskId;
    public UUID operationId;
    public String kind;
    public String content;
    public Instant createdAt;
}
