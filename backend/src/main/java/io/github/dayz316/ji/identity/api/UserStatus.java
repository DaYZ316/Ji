package io.github.dayz316.ji.identity.api;

public enum UserStatus {
    ACTIVE(0), DISABLED(1);
    @com.baomidou.mybatisplus.annotation.EnumValue
    private final int code;

    UserStatus(int code) {
        this.code = code;
    }
}
