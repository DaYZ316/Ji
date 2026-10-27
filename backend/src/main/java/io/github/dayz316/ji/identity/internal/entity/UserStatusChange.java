package io.github.dayz316.ji.identity.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.FieldStrategy;
import io.github.dayz316.ji.identity.api.UserStatus;
import java.time.Instant;
import java.util.UUID;

@TableName("user_status_change")
public class UserStatusChange {
    @TableId(type = IdType.INPUT)
    public UUID id;
    @TableField(insertStrategy = FieldStrategy.NEVER, updateStrategy = FieldStrategy.NEVER)
    public Long changeOrder;
    public UUID userId;
    public UUID actorId;
    public UserStatus previousStatus;
    public UserStatus status;
    public String reason;
    public Instant createdAt;

    public UUID getId() { return id; }
    public Long getChangeOrder() { return changeOrder; }
    public UUID getUserId() { return userId; }
    public Instant getCreatedAt() { return createdAt; }
}
