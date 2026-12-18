package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_connection")
public class AiConnection {
    public UUID id;
    public UUID userId;
    public String name;
    public String baseUrl;
    public String model;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public String iconData;
    public String provider;
    public Integer protocol;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public String modelCatalogUrl;
    public Integer keyVersion;
    public byte[] keyNonce;
    public byte[] keyCiphertext;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public Instant checkedAt;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public String checkedModel;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public Long checkDurationMs;
    public Boolean visionSupported;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public Instant visionCheckedAt;
    public Instant createdAt;
    public Instant updatedAt;
}
