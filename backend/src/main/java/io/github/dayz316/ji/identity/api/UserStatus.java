package io.github.dayz316.ji.identity.api;

public enum UserStatus {
    ACTIVE(0), DISABLED(1);
    @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
    @com.baomidou.mybatisplus.annotation.EnumValue
    private final int code;

    UserStatus(int code) {
        this.code = code;
    }
}
