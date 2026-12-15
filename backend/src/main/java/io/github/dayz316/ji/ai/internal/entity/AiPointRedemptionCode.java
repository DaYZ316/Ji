package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointCodeStatus;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_point_redemption_code")
public class AiPointRedemptionCode {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public String codeHash;
    public String codeMask;
    public String codePlain;
    public Long points;
    public PointCodeStatus status;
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

    public Long getPoints() {
        return points;
    }

    public PointCodeStatus getStatus() {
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
