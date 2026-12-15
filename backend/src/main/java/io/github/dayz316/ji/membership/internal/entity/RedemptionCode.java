package io.github.dayz316.ji.membership.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.RedemptionCodeStatus;

import java.time.Instant;
import java.util.UUID;

@TableName("membership_redemption_code")
public class RedemptionCode {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public String codeHash;
    public String codeMask;
    public String codePlain;
    public MembershipTier tier;
    public Integer durationDays;
    public RedemptionCodeStatus status;
    public String batchNote;
    public Instant expiresAt;
    public UUID createdBy;
    public Instant createdAt;
    public UUID redeemedBy;
    public Instant redeemedAt;
    public Instant revokedAt;

    public UUID getId() {
        return id;
    }

    public String getCodeHash() {
        return codeHash;
    }

    public String getCodeMask() {
        return codeMask;
    }

    public String getCodePlain() {
        return codePlain;
    }

    public MembershipTier getTier() {
        return tier;
    }

    public Integer getDurationDays() {
        return durationDays;
    }

    public RedemptionCodeStatus getStatus() {
        return status;
    }

    public String getBatchNote() {
        return batchNote;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public UUID getRedeemedBy() {
        return redeemedBy;
    }

    public Instant getRedeemedAt() {
        return redeemedAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }
}
