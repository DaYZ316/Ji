package dev.ji.membership;

public enum MembershipTier {
    FREE, MEMBER, PREMIUM;
    public boolean includes(MembershipTier required) { return ordinal() >= required.ordinal(); }
}
