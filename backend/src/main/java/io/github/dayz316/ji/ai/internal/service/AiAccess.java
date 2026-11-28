package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.MembershipView;
import org.springframework.stereotype.Component;

import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * AI plan boundaries derived from the current subscription. The database is read on every
 * decision; callers must not rely on a cached tier or a client-provided role. Administrators keep
 * access for maintenance and official-channel operations without receiving a paid subscription.
 */
@Component
public class AiAccess {
    private final MembershipQueries memberships;
    private final UserDirectory users;

    public AiAccess(MembershipQueries memberships, UserDirectory users) {
        this.memberships = memberships;
        this.users = users;
    }

    public MembershipView current(UUID user) {
        return memberships.current(user);
    }

    public boolean admin(UUID user) {
        return users.role(user) == UserRole.ADMIN;
    }

    public MembershipTier tier(UUID user) {
        return current(user).tier();
    }

    public boolean canUse(UUID user) {
        return true;
    }

    public boolean canUseFast(UUID user) {
        return true;
    }

    public boolean canUseOfficial(UUID user) {
        return admin(user) || tier(user) != MembershipTier.DIRECT;
    }

    public boolean usesPoints(UUID user) {
        return !admin(user) && tier(user) != MembershipTier.DIRECT;
    }

    public boolean canByok(UUID user) {
        if (admin(user)) {
            return true;
        }
        MembershipTier tier = tier(user);
        return tier == MembershipTier.PREMIUM || tier == MembershipTier.DIRECT;
    }

    public void requireUse(UUID user) {
        if (!canUse(user)) {
            throw problem(403, "AI_PLAN_REQUIRED");
        }
    }

    public void requireOfficial(UUID user) {
        if (!canUseOfficial(user)) {
            throw problem(403, "AI_BYOK_ONLY");
        }
    }

    public void requireByok(UUID user) {
        if (!canByok(user)) {
            throw problem(403, "AI_PLAN_REQUIRES_PLUS");
        }
    }
}
