package dev.ji.membership.api;

public enum MembershipTier {
    FREE, MEMBER, PREMIUM;

    public boolean includes(MembershipTier required) {
        return ordinal() >= required.ordinal();
    }
}
