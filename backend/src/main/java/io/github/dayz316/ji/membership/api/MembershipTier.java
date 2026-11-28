package io.github.dayz316.ji.membership.api;

public enum MembershipTier {
    FREE(0), MEMBER(1), PREMIUM(2), DIRECT(3);

    @SuppressWarnings("FieldCanBeLocal")
    @com.baomidou.mybatisplus.annotation.EnumValue
    private final int code;

    MembershipTier(int code) {
        this.code = code;
    }

    public boolean includes(MembershipTier required) {
        if (this == DIRECT) {
            return required == DIRECT || required == FREE;
        }
        if (required == DIRECT) {
            return false;
        }
        return code >= required.code;
    }
}
