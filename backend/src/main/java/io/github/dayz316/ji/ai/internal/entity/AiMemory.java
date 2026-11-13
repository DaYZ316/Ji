package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.*;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_memory")
public class AiMemory {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public UUID sourceTaskId;
    public String content;
    public Long version;
    public Instant createdAt;
    public Instant updatedAt;
}
