package io.github.dayz316.ji.membership.api;

public enum MembershipTier {
    FREE(0), MEMBER(1), PREMIUM(2);

    @com.baomidou.mybatisplus.annotation.EnumValue
    private final int code;

    MembershipTier(int code) {
        this.code = code;
    }

    public boolean includes(MembershipTier required) {
        return code >= required.code;
    }
}
