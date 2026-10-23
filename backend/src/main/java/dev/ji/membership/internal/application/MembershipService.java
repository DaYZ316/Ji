package dev.ji.membership.internal.application;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import dev.ji.identity.api.UserDirectory;
import dev.ji.membership.api.MembershipQueries;
import dev.ji.membership.api.MembershipStatus;
import dev.ji.membership.api.MembershipTier;
import dev.ji.membership.api.MembershipView;
import dev.ji.membership.internal.persistence.Subscription;
import dev.ji.membership.internal.persistence.SubscriptionMapper;
import dev.ji.shared.api.ApiProblem;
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
public class MembershipService implements MembershipQueries {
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
        if (s == null) s = subscriptions.selectPage(new Page<Subscription>(1, 1, false), Wrappers.lambdaQuery(Subscription.class)
            .eq(Subscription::getUserId, userId).orderByDesc(Subscription::getCreatedAt)).getRecords().stream().findFirst().orElse(null);
        if (s == null) return new MembershipView(MembershipTier.FREE, MembershipStatus.NONE, null, null, null);
        var now = clock.instant();
        var state = status(s, now);
        return new MembershipView(state == MembershipStatus.ACTIVE ? s.tier : MembershipTier.FREE,
            state, s.tier, s.startsAt, s.expiresAt);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, MembershipTier> tiersFor(Collection<UUID> userIds) {
        if (userIds.isEmpty()) return Map.of();
        var tiers = new HashMap<UUID, MembershipTier>();
        userIds.forEach(id -> tiers.put(id, MembershipTier.FREE));
        var now = clock.instant();
        subscriptions.selectList(Wrappers.lambdaQuery(Subscription.class).in(Subscription::getUserId, tiers.keySet()).isNull(Subscription::getRevokedAt)).forEach(s -> {
            if (status(s, now) == MembershipStatus.ACTIVE) tiers.put(s.userId, s.tier);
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
        if (!hasAtLeast(userId, tier)) throw new ApiProblem(403, "MEMBERSHIP_REQUIRED", "当前会员等级无法使用此功能。");
    }

    public void grant(UUID userId, MembershipTier tier, Instant startsAt, Instant expiresAt, String reason) {
        validateReason(reason);
        if (tier == null || tier == MembershipTier.FREE || startsAt == null || (expiresAt != null && !expiresAt.isAfter(startsAt)))
            throw new ApiProblem(400, "INVALID_SUBSCRIPTION", "请检查等级和有效时间。");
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

    private void revokeCurrent(UUID userId, String reason) {
        subscriptions.update(Wrappers.lambdaUpdate(Subscription.class).eq(Subscription::getUserId, userId)
            .isNull(Subscription::getRevokedAt).set(Subscription::getRevokedAt, clock.instant())
            .set(Subscription::getRevocationReason, reason));
    }

    private void lockUser(UUID userId) {
        users.lockExisting(userId);
    }

    private void validateReason(String reason) {
        if (reason == null || reason.isBlank() || reason.length() > 500)
            throw new ApiProblem(400, "INVALID_REASON", "操作原因需为 1～500 个字符。");
    }

}
