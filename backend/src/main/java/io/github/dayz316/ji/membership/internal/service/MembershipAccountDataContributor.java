package io.github.dayz316.ji.membership.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.AccountDataExporter;
import io.github.dayz316.ji.identity.api.AccountDataPurger;
import io.github.dayz316.ji.membership.internal.entity.RedemptionCode;
import io.github.dayz316.ji.membership.internal.entity.Subscription;
import io.github.dayz316.ji.membership.internal.mapper.RedemptionCodeMapper;
import io.github.dayz316.ji.membership.internal.mapper.SubscriptionMapper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.UUID;

/**
 * Exports membership history and cleans up membership records on account deletion.
 */
@Component
public class MembershipAccountDataContributor implements AccountDataExporter, AccountDataPurger {
    private final MembershipService memberships;
    private final SubscriptionMapper subscriptions;
    private final RedemptionCodeMapper redemptionCodes;

    public MembershipAccountDataContributor(MembershipService memberships,
                                            SubscriptionMapper subscriptions,
                                            RedemptionCodeMapper redemptionCodes) {
        this.memberships = memberships;
        this.subscriptions = subscriptions;
        this.redemptionCodes = redemptionCodes;
    }

    @Override
    public String section() {
        return "membership";
    }

    @Override
    public int order() {
        return 400;
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportData(UUID userId) {
        var result = new LinkedHashMap<String, Object>();
        result.put("current", memberships.current(userId));
        result.put("subscriptions", subscriptions.selectList(
                Wrappers.lambdaQuery(Subscription.class)
                    .eq(Subscription::getUserId, userId)
                    .orderByDesc(Subscription::getCreatedAt))
            .stream()
            .map(s -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", s.id);
                row.put("tier", s.tier);
                row.put("startsAt", s.startsAt);
                row.put("expiresAt", s.expiresAt);
                row.put("revokedAt", s.revokedAt);
                row.put("createdAt", s.createdAt);
                row.put("reason", s.reason);
                row.put("revocationReason", s.revocationReason);
                return row;
            }).toList());
        return result;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void purgeUserData(UUID userId) {
        redemptionCodes.update(null, Wrappers.lambdaUpdate(RedemptionCode.class)
            .eq(RedemptionCode::getRedeemedBy, userId)
            .set(RedemptionCode::getRedeemedBy, null));
        redemptionCodes.update(null, Wrappers.lambdaUpdate(RedemptionCode.class)
            .eq(RedemptionCode::getCreatedBy, userId)
            .set(RedemptionCode::getCreatedBy, null));
        subscriptions.delete(Wrappers.lambdaQuery(Subscription.class).eq(Subscription::getUserId, userId));
    }
}
