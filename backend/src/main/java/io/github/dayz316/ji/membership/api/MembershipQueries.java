package io.github.dayz316.ji.membership.api;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

public interface MembershipQueries {
    MembershipView current(UUID userId);

    /**
     * Includes FREE for users without an effective subscription; uses one batch query.
     */
    Map<UUID, MembershipTier> tiersFor(Collection<UUID> userIds);
}
