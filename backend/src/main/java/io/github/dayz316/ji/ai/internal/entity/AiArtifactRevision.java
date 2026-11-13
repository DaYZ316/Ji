package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_artifact_revision")
public class AiArtifactRevision {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID taskId;
    public Long revision;
    public String source;
    public String payload;
    public Instant createdAt;
}
