package io.github.dayz316.ji.membership.api;

import com.baomidou.mybatisplus.annotation.EnumValue;

/**
 * Lifecycle state of a membership redemption code.
 */
public enum RedemptionCodeStatus {
    ACTIVE(0),
    REDEEMED(1),
    REVOKED(2);

    @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
    @EnumValue
    private final int code;

    RedemptionCodeStatus(int code) {
        this.code = code;
    }
}
