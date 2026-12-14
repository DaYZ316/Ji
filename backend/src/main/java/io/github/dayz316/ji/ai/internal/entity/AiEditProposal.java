package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_edit_proposal")
public class AiEditProposal {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public Integer targetType;
    public UUID targetId;
    public String targetKey;
    public String targetName;
    public String timeZone;
    public Long baseVersion;
    public Integer status;
    public Integer turnCount;
    public String summary;
    public String beforeJson;
    public String afterJson;
    public String diffJson;
    public String applyPayload;
    public String turnsJson;
    public String failureCode;
    public Instant expiresAt;
    public Instant createdAt;
    public Instant updatedAt;
}
