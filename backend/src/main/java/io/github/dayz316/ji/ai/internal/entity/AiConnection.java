package io.github.dayz316.ji.ai.internal.entity;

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
    public String iconData;
    public String provider;
    public Integer protocol;
    public String modelCatalogUrl;
    public Integer keyVersion;
    public byte[] keyNonce;
    public byte[] keyCiphertext;
    public Instant checkedAt;
    public String checkedModel;
    public Long checkDurationMs;
    public Instant createdAt;
    public Instant updatedAt;
}
