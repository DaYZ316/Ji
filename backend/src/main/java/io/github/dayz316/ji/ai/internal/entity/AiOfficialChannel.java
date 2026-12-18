package io.github.dayz316.ji.ai.internal.entity;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("ai_official_channel")
public class AiOfficialChannel {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public String name;
    public String baseUrl;
    public String model;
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
    public Long checkDurationMs;
    public Boolean visionSupported;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public Instant visionCheckedAt;
    public Instant createdAt;
    public Instant updatedAt;
}
