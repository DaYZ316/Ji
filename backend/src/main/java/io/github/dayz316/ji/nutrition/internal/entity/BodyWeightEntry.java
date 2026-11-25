package io.github.dayz316.ji.nutrition.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@TableName("body_weight_entry")
public class BodyWeightEntry {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public LocalDate entryDate;
    public BigDecimal weightKg;
    public BigDecimal bodyFatPct;
    public BigDecimal chestCm;
    public BigDecimal waistCm;
    public BigDecimal hipCm;
    public BigDecimal armCm;
    public BigDecimal thighCm;
    public String notes;
    public Long version;
    public Instant createdAt;
    public Instant updatedAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public LocalDate getEntryDate() {
        return entryDate;
    }

    public BigDecimal getWeightKg() {
        return weightKg;
    }

    public BigDecimal getBodyFatPct() {
        return bodyFatPct;
    }

    public BigDecimal getChestCm() {
        return chestCm;
    }

    public BigDecimal getWaistCm() {
        return waistCm;
    }

    public BigDecimal getHipCm() {
        return hipCm;
    }

    public BigDecimal getArmCm() {
        return armCm;
    }

    public BigDecimal getThighCm() {
        return thighCm;
    }

    public String getNotes() {
        return notes;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}