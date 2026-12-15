package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_point_grant")
public class AiPointGrant {
    public static final int TYPE_FREE_WELCOME = 0;
    public static final int TYPE_SUBSCRIPTION_MONTHLY = 1;
    public static final int TYPE_DAILY_BONUS = 2;
    public static final int TYPE_TOPUP_PACK = 3;

    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public Integer grantType;
    public String grantKey;
    public Long amount;
    public Long remaining;
    public Instant effectiveAt;
    public Instant expiresAt;
    public Instant createdAt;
}
