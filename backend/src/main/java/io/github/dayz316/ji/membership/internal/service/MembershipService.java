package io.github.dayz316.ji.membership.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipAdministration;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipStatus;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.MembershipView;
import io.github.dayz316.ji.membership.internal.entity.Subscription;
import io.github.dayz316.ji.membership.internal.mapper.SubscriptionMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional
public class MembershipService implements MembershipQueries, MembershipAdministration {
    private final SubscriptionMapper subscriptions;
    private final UserDirectory users;
    private final Clock clock;

    public MembershipService(SubscriptionMapper subscriptions, UserDirectory users, Clock clock) {
        this.subscriptions = subscriptions;
        this.users = users;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public MembershipView current(UUID userId) {
        var s = subscriptions.selectOne(Wrappers.lambdaQuery(Subscription.class)
            .eq(Subscription::getUserId, userId).isNull(Subscription::getRevokedAt));
        if (s == null) {
            s = subscriptions.selectPage(new Page<>(1, 1, false), Wrappers.lambdaQuery(Subscription.class)
                .eq(Subscription::getUserId, userId).orderByDesc(Subscription::getCreatedAt)).getRecords().stream().findFirst().orElse(null);
        }
        if (s == null) {
            return new MembershipView(MembershipTier.FREE, MembershipStatus.NONE, null, null, null);
        }
        var now = clock.instant();
        var state = status(s, now);
        return new MembershipView(state == MembershipStatus.ACTIVE ? s.tier : MembershipTier.FREE,
            state, s.tier, s.startsAt, s.expiresAt);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, MembershipTier> tiersFor(Collection<UUID> userIds) {
        if (userIds.isEmpty()) {
            return Map.of();
        }
        var tiers = new HashMap<UUID, MembershipTier>();
        userIds.forEach(id -> tiers.put(id, MembershipTier.FREE));
        var now = clock.instant();
        subscriptions.selectList(Wrappers.lambdaQuery(Subscription.class).in(Subscription::getUserId, tiers.keySet()).isNull(Subscription::getRevokedAt)).forEach(s -> {
            if (status(s, now) == MembershipStatus.ACTIVE) {
                tiers.put(s.userId, s.tier);
            }
        });
        return Map.copyOf(tiers);
    }

    private MembershipStatus status(Subscription s, Instant now) {
        return s.revokedAt != null ? MembershipStatus.REVOKED : now.isBefore(s.startsAt) ? MembershipStatus.SCHEDULED
            : s.expiresAt != null && !now.isBefore(s.expiresAt) ? MembershipStatus.EXPIRED : MembershipStatus.ACTIVE;
    }

    @Transactional(readOnly = true)
    public boolean hasAtLeast(UUID userId, MembershipTier tier) {
        return current(userId).tier().includes(tier);
    }

    public void require(UUID userId, MembershipTier tier) {
        if (!hasAtLeast(userId, tier)) {
            throw new ApiProblem(403, "MEMBERSHIP_REQUIRED", "problem.membershipRequired");
        }
    }

    public void grant(UUID userId, MembershipTier tier, Instant startsAt, Instant expiresAt, String reason) {
        validateReason(reason);
        if (tier == null || tier == MembershipTier.FREE || startsAt == null || (expiresAt != null && !expiresAt.isAfter(startsAt))) {
            throw new ApiProblem(400, "INVALID_SUBSCRIPTION", "problem.invalidSubscription");
        }
        lockUser(userId);
        revokeCurrent(userId, reason);
        var s = new Subscription();
        s.id = UUID.randomUUID();
        s.userId = userId;
        s.tier = tier;
        s.startsAt = startsAt;
        s.expiresAt = expiresAt;
        s.createdAt = clock.instant();
        s.reason = reason;
        subscriptions.insert(s);
    }

    public void revoke(UUID userId, String reason) {
        validateReason(reason);
        lockUser(userId);
        revokeCurrent(userId, reason);
    }

    /**
     * Sets the effective tier immediately. An active subscription's paid period is preserved; an
     * expired or revoked subscription does not carry its old expiry into the new grant. FREE
     * revokes the current subscription instead of storing a FREE row.
     */
    @Override
    public MembershipView change(UUID userId, MembershipTier tier, String reason) {
        if (tier == null) {
            throw new ApiProblem(400, "INVALID_SUBSCRIPTION", "problem.invalidSubscription");
        }
        var current = current(userId);
        if (tier == MembershipTier.FREE) {
            if (current.status() == MembershipStatus.ACTIVE || current.status() == MembershipStatus.SCHEDULED) {
                revoke(userId, reason);
                return current(userId);
            }
            return current;
        }
        if (current.status() == MembershipStatus.ACTIVE && current.subscriptionTier() == tier) {
            return current;
        }
        var now = clock.instant();
        Instant nextExpiry = null;
        if (tier != MembershipTier.DIRECT) {
            boolean keepExpiry = (current.status() == MembershipStatus.ACTIVE || current.status() == MembershipStatus.SCHEDULED)
                && current.expiresAt() != null && current.expiresAt().isAfter(now);
            nextExpiry = keepExpiry ? current.expiresAt() : null;
        }
        grant(userId, tier, now, nextExpiry, reason);
        return current(userId);
    }

    private void revokeCurrent(UUID userId, String reason) {
        subscriptions.update(Wrappers.lambdaUpdate(Subscription.class).eq(Subscription::getUserId, userId)
            .isNull(Subscription::getRevokedAt).set(Subscription::getRevokedAt, clock.instant())
            .set(Subscription::getRevocationReason, reason));
    }

    private void lockUser(UUID userId) {
        users.lockExisting(userId);
    }

    private void validateReason(String reason) {
        if (reason == null || reason.isBlank() || reason.length() > 500) {
            throw new ApiProblem(400, "INVALID_REASON", "problem.invalidReason");
        }
    }

}
