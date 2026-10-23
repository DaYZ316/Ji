package dev.ji.membership.api;

import java.time.Instant;

public record MembershipView(MembershipTier tier, MembershipStatus status, MembershipTier subscriptionTier,
                             Instant startsAt, Instant expiresAt) {}
