package dev.ji.membership;

import dev.ji.identity.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

@Service
@Transactional
public class MembershipService {
    private final SubscriptionRepository subscriptions;
    private final UserRepository users;
    private final Clock clock;
    public MembershipService(SubscriptionRepository subscriptions, UserRepository users, Clock clock) {
        this.subscriptions = subscriptions; this.users = users; this.clock = clock;
    }
    public record MembershipView(MembershipTier tier, String status, MembershipTier subscriptionTier, Instant startsAt, Instant expiresAt) {}
    @Transactional(readOnly=true)
    public MembershipView current(UUID userId) {
        var s = subscriptions.findByUserIdAndRevokedAtIsNull(userId)
                .or(() -> subscriptions.findFirstByUserIdOrderByCreatedAtDesc(userId)).orElse(null);
        if (s == null) return new MembershipView(MembershipTier.FREE, "NONE", null, null, null);
        var now = clock.instant();
        String state = s.revokedAt != null ? "REVOKED" : now.isBefore(s.startsAt) ? "SCHEDULED"
                : s.expiresAt != null && !now.isBefore(s.expiresAt) ? "EXPIRED" : "ACTIVE";
        return new MembershipView(state.equals("ACTIVE") ? s.tier : MembershipTier.FREE, state, s.tier, s.startsAt, s.expiresAt);
    }
    @Transactional(readOnly=true)
    public boolean hasAtLeast(UUID userId, MembershipTier tier) { return current(userId).tier().includes(tier); }
    public void require(UUID userId, MembershipTier tier) {
        if (!hasAtLeast(userId, tier)) throw new ApiProblem(403, "MEMBERSHIP_REQUIRED", "当前会员等级无法使用此功能。");
    }
    public void grant(UUID userId, MembershipTier tier, Instant startsAt, Instant expiresAt, String reason) {
        validateReason(reason);
        if (tier == null || tier == MembershipTier.FREE || startsAt == null || (expiresAt != null && !expiresAt.isAfter(startsAt)))
            throw new ApiProblem(400, "INVALID_SUBSCRIPTION", "请检查等级和有效时间。");
        lockUser(userId);
        revokeCurrent(userId, reason);
        subscriptions.flush();
        var s = new Subscription(); s.id = UUID.randomUUID(); s.userId = userId; s.tier = tier;
        s.startsAt = startsAt; s.expiresAt = expiresAt; s.createdAt = clock.instant(); s.reason = reason;
        subscriptions.saveAndFlush(s);
    }
    public void revoke(UUID userId, String reason) { validateReason(reason); lockUser(userId); revokeCurrent(userId, reason); }
    private void revokeCurrent(UUID userId, String reason) {
        subscriptions.findByUserIdAndRevokedAtIsNull(userId).ifPresent(s -> { s.revokedAt = clock.instant(); s.revocationReason = reason; });
    }
    private void lockUser(UUID userId) { users.lockById(userId).orElseThrow(() -> new ApiProblem(404, "USER_NOT_FOUND", "用户不存在。")); }
    private void validateReason(String reason) { if (reason == null || reason.isBlank() || reason.length() > 500) throw new ApiProblem(400, "INVALID_REASON", "操作原因需为 1～500 个字符。"); }
}
