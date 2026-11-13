package io.github.dayz316.ji.identity.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("oauth_identity")
public class OAuthIdentity {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public String provider;
    public String subject;
    public String displayName;
    public Instant createdAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getProvider() {
        return provider;
    }

    public String getSubject() {
        return subject;
    }
}
