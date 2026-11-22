package io.github.dayz316.ji.nutrition.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("nutrition_operation")
public class NutritionOperation {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID resourceId;
    public String kind;
    public String requestHash;
    public Instant occurredAt;
    public Instant receivedAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public UUID getResourceId() {
        return resourceId;
    }

    public String getKind() {
        return kind;
    }

    public String getRequestHash() {
        return requestHash;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }
}
