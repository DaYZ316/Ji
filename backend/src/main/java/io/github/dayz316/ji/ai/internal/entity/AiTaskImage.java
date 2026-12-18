package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_task_image")
public class AiTaskImage {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID taskId;
    public UUID entryId;
    public UUID operationId;
    public Short position;
    public String mediaType;
    public byte[] imageBytes;
    public Instant createdAt;
}
