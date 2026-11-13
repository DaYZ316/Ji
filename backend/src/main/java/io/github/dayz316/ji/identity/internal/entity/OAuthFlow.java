package io.github.dayz316.ji.identity.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.Instant;
import java.util.UUID;

@TableName("oauth_flow")
public class OAuthFlow {
    @TableId(type = IdType.INPUT)
    public String idHash;
    public String stateHash;
    public String verifierHash;
    public String provider;
    public Purpose purpose;
    public Stage stage;
    public String subject;
    public String displayName;
    public String profileName;
    public String avatarUrl;
    public String profileUrl;
    public String email;
    public String returnTo;
    public UUID initiatorUserId;
    public UUID initiatorSessionId;
    public Instant expiresAt;

    public String getIdHash() {
        return idHash;
    }

    public Stage getStage() {
        return stage;
    }

    public String getSubject() {
        return subject;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getProfileName() {
        return profileName;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public String getEmail() {
        return email;
    }

    public String getProfileUrl() {
        return profileUrl;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public enum Purpose {
        LOGIN(0), BIND(1), PASSWORD_SETUP(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Purpose(int code) {
            this.code = code;
        }
    }

    public enum Stage {
        AUTHORIZING(0), EXCHANGING(1), PENDING(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Stage(int code) {
            this.code = code;
        }
    }
}
