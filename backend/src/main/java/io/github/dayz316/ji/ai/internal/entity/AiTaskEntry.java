package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_task_entry")
public class AiTaskEntry {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID taskId;
    public UUID operationId;
    public String kind;
    public String content;
    @TableField(updateStrategy = FieldStrategy.NEVER)
    public Integer feedback;
    public Instant createdAt;
}
