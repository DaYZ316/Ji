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
        return admin(user) || tier(user) != MembershipTier.FREE;
    }

    public boolean canUseFast(UUID user, int freeDailyFastLimit) {
        return canUse(user) || freeDailyFastLimit > 0;
    }

    public boolean canByok(UUID user) {
        return admin(user) || tier(user) == MembershipTier.PREMIUM;
    }

    public void requireUse(UUID user) {
        if (!canUse(user)) {
            throw problem(403, "AI_PLAN_REQUIRED");
        }
    }

    public void requireFast(UUID user, int freeDailyFastLimit) {
        if (!canUseFast(user, freeDailyFastLimit)) {
            throw problem(403, "AI_PLAN_REQUIRED");
        }
    }

    public void requireByok(UUID user) {
        var view = current(user);
        if (admin(user)) {
            return;
        }
        if (view.tier() == MembershipTier.FREE) {
            throw problem(403, "AI_PLAN_REQUIRED");
        }
        if (view.tier() != MembershipTier.PREMIUM) {
            throw problem(403, "AI_PLAN_REQUIRES_PLUS");
        }
    }
}
