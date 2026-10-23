package io.github.dayz316.ji.identity.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("login_session")
public class LoginSession {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public String refreshHash;
    public String previousRefreshHash;
    public Instant createdAt;
    public Instant expiresAt;
    public Instant revokedAt;
    public long version;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getRefreshHash() {
        return refreshHash;
    }

    public String getPreviousRefreshHash() {
        return previousRefreshHash;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public long getVersion() {
        return version;
    }
}
