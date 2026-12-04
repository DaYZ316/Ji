package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiPointGrant;
import io.github.dayz316.ji.ai.internal.service.AiModels.GrantStatus;
import io.github.dayz316.ji.ai.internal.service.AiModels.GrantType;
import io.github.dayz316.ji.membership.api.MembershipStatus;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.MembershipView;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AiPointsTests {
    private static final AiProperties.Points POINTS = new AiProperties.Points(
        500, 5, 3000, 15, 10000, 50, 7, 1, 2, 1, 1);

    private static MembershipView active(Instant startsAt) {
        return new MembershipView(MembershipTier.MEMBER, MembershipStatus.ACTIVE, MembershipTier.MEMBER, startsAt, null);
    }

    @Test
    void tierInclusionTreatsDirectAsParallelPermanentTrack() {
        assertTrue(MembershipTier.FREE.includes(MembershipTier.FREE));
        assertFalse(MembershipTier.FREE.includes(MembershipTier.MEMBER));
        assertFalse(MembershipTier.FREE.includes(MembershipTier.DIRECT));

        assertTrue(MembershipTier.MEMBER.includes(MembershipTier.FREE));
        assertTrue(MembershipTier.MEMBER.includes(MembershipTier.MEMBER));
        assertFalse(MembershipTier.MEMBER.includes(MembershipTier.PREMIUM));
        assertFalse(MembershipTier.MEMBER.includes(MembershipTier.DIRECT));

        assertTrue(MembershipTier.PREMIUM.includes(MembershipTier.MEMBER));
        assertTrue(MembershipTier.PREMIUM.includes(MembershipTier.PREMIUM));
        assertFalse(MembershipTier.PREMIUM.includes(MembershipTier.DIRECT));

        assertTrue(MembershipTier.DIRECT.includes(MembershipTier.DIRECT));
        assertTrue(MembershipTier.DIRECT.includes(MembershipTier.FREE));
        assertFalse(MembershipTier.DIRECT.includes(MembershipTier.MEMBER));
        assertFalse(MembershipTier.DIRECT.includes(MembershipTier.PREMIUM));
    }

    @Test
    void costUsesInputAndOutputRatesWithAPerRequestMinimum() {
        assertEquals(1, AiQuotaLedger.pointsCost(null, null, POINTS));
        assertEquals(1, AiQuotaLedger.pointsCost(200L, 100L, POINTS));
        assertEquals(1, AiQuotaLedger.pointsCost(1000L, 0L, POINTS));
        assertEquals(3, AiQuotaLedger.pointsCost(1000L, 1000L, POINTS));
        assertEquals(5, AiQuotaLedger.pointsCost(1L, 2000L, POINTS));
    }

    @Test
    void windowFollowsTheSubscriptionMonthAndClampsShortMonths() {
        var zone = ZoneId.of("Asia/Shanghai");
        var startsAt = LocalDate.of(2026, 1, 31).atStartOfDay(zone).toInstant();
        assertEquals(new AiQuotaLedger.PointsWindow(LocalDate.of(2026, 1, 31), LocalDate.of(2026, 2, 28)),
            AiQuotaLedger.pointsWindow(active(startsAt), LocalDate.of(2026, 2, 1)));
        assertEquals(new AiQuotaLedger.PointsWindow(LocalDate.of(2026, 2, 28), LocalDate.of(2026, 3, 31)),
            AiQuotaLedger.pointsWindow(active(startsAt), LocalDate.of(2026, 2, 28)));
        assertEquals(new AiQuotaLedger.PointsWindow(LocalDate.of(2026, 2, 28), LocalDate.of(2026, 3, 31)),
            AiQuotaLedger.pointsWindow(active(startsAt), LocalDate.of(2026, 3, 30)));
        assertEquals(new AiQuotaLedger.PointsWindow(LocalDate.of(2026, 3, 31), LocalDate.of(2026, 4, 30)),
            AiQuotaLedger.pointsWindow(active(startsAt), LocalDate.of(2026, 3, 31)));
        assertNull(AiQuotaLedger.pointsWindow(active(startsAt), LocalDate.of(2026, 1, 30)));
    }

    @Test
    void windowRequiresAnActiveSubscription() {
        var expired = new MembershipView(MembershipTier.FREE, MembershipStatus.EXPIRED, MembershipTier.MEMBER,
            Instant.parse("2026-01-01T00:00:00Z"), Instant.parse("2026-02-01T00:00:00Z"));
        assertNull(AiQuotaLedger.pointsWindow(expired, LocalDate.of(2026, 2, 2)));
        var none = new MembershipView(MembershipTier.FREE, MembershipStatus.NONE, null, null, null);
        assertNull(AiQuotaLedger.pointsWindow(none, LocalDate.of(2026, 2, 2)));
    }

    @Test
    void grantTypeAndStatusReflectRemainingExpiryAndActiveMonthlyKey() {
        assertEquals(GrantType.FREE_WELCOME, AiQuotaLedger.grantTypeOf(AiPointGrant.TYPE_FREE_WELCOME));
        assertEquals(GrantType.SUBSCRIPTION_MONTHLY, AiQuotaLedger.grantTypeOf(AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY));
        assertEquals(GrantType.DAILY_BONUS, AiQuotaLedger.grantTypeOf(AiPointGrant.TYPE_DAILY_BONUS));

        Instant now = Instant.parse("2026-12-04T08:00:00Z");

        var depleted = new AiPointGrant();
        depleted.grantType = AiPointGrant.TYPE_DAILY_BONUS;
        depleted.grantKey = "daily:2026-12-04";
        depleted.amount = 50L;
        depleted.remaining = 0L;
        depleted.expiresAt = now.plusSeconds(3600);
        assertEquals(GrantStatus.DEPLETED, AiQuotaLedger.resolveGrantStatus(depleted, null, now));

        var expired = new AiPointGrant();
        expired.grantType = AiPointGrant.TYPE_DAILY_BONUS;
        expired.grantKey = "daily:2026-11-20";
        expired.amount = 50L;
        expired.remaining = 20L;
        expired.expiresAt = now;
        assertEquals(GrantStatus.EXPIRED, AiQuotaLedger.resolveGrantStatus(expired, null, now));

        var inactiveMonthly = new AiPointGrant();
        inactiveMonthly.grantType = AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY;
        inactiveMonthly.grantKey = "monthly:MEMBER:2026-11-01";
        inactiveMonthly.amount = 3000L;
        inactiveMonthly.remaining = 1200L;
        inactiveMonthly.expiresAt = now.plusSeconds(3600);
        assertEquals(GrantStatus.INACTIVE, AiQuotaLedger.resolveGrantStatus(inactiveMonthly, "monthly:PREMIUM:2026-12-01", now));
        assertEquals(GrantStatus.INACTIVE, AiQuotaLedger.resolveGrantStatus(inactiveMonthly, null, now));
        assertEquals(GrantStatus.ACTIVE, AiQuotaLedger.resolveGrantStatus(inactiveMonthly, "monthly:MEMBER:2026-11-01", now));

        var welcome = new AiPointGrant();
        welcome.grantType = AiPointGrant.TYPE_FREE_WELCOME;
        welcome.grantKey = "welcome";
        welcome.amount = 500L;
        welcome.remaining = 500L;
        welcome.expiresAt = null;
        assertEquals(GrantStatus.ACTIVE, AiQuotaLedger.resolveGrantStatus(welcome, null, now));
    }
}
