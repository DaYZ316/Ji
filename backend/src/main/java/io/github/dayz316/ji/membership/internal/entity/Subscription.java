package io.github.dayz316.ji.membership.internal.entity;

import io.github.dayz316.ji.membership.api.MembershipTier;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("membership_subscription")
public class Subscription {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public MembershipTier tier;
    public Instant startsAt;
    public Instant expiresAt;
    public Instant revokedAt;
    public Instant createdAt;
    public String reason;
    public String revocationReason;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public MembershipTier getTier() {
        return tier;
    }

    public Instant getStartsAt() {
        return startsAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public String getReason() {
        return reason;
    }

    public String getRevocationReason() {
        return revocationReason;
    }
}
