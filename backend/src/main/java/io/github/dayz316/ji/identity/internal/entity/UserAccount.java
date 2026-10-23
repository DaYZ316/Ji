package io.github.dayz316.ji.identity.internal.entity;

import io.github.dayz316.ji.identity.api.UserRole;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("app_user")
public class UserAccount {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UserRole role = UserRole.USER;
    public String username;
    public String normalizedUsername;
    public String passwordHash;
    public Instant createdAt;
    public int failedAttempts;
    public Instant lockedUntil;

    public UUID getId() {
        return id;
    }

    public UserRole getRole() {
        return role;
    }

    public String getUsername() {
        return username;
    }

    public String getNormalizedUsername() {
        return normalizedUsername;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public int getFailedAttempts() {
        return failedAttempts;
    }

    public Instant getLockedUntil() {
        return lockedUntil;
    }
}
