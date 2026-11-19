package io.github.dayz316.ji.membership.api;

import java.util.UUID;

/**
 * Administrative membership changes. Callers pass the reason that is kept in the subscription
 * history; FREE removes the current subscription instead of creating one.
 */
public interface MembershipAdministration {
    MembershipView change(UUID userId, MembershipTier tier, String reason);
}
