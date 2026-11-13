package io.github.dayz316.ji.identity.api;

public enum UserRole {
    USER(0), ADMIN(1);
    @com.baomidou.mybatisplus.annotation.EnumValue
    private final int code;

    UserRole(int code) {
        this.code = code;
    }
}
