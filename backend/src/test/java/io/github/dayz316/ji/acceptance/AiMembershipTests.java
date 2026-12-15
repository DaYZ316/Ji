package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.AiModels.CreatePointCodeBatchInput;
import io.github.dayz316.ji.ai.internal.service.AiModels.GrantStatus;
import io.github.dayz316.ji.ai.internal.service.AiModels.GrantType;
import io.github.dayz316.ji.ai.internal.service.AiModels.Input;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointCodeStatus;
import io.github.dayz316.ji.ai.internal.service.AiModels.Selection;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.ai.internal.service.AiPointRedemptionService;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.AiUpstream;
import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;

@ActiveProfiles("dev")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=membership-secret", "AI_BUILTIN_MODEL=membership-model",
    "AI_POINTS_FREE_WELCOME=2", "AI_POINTS_FREE_DAILY=2",
    "AI_POINTS_GO_CYCLE=5", "AI_POINTS_GO_DAILY=3",
    "AI_POINTS_PLUS_CYCLE=20", "AI_POINTS_PLUS_DAILY=6",
    "AI_POINTS_DIRECT_WELCOME=4", "AI_POINTS_DIRECT_DAILY=2",
    "AI_POINTS_CYCLE_DAYS=7",
    "AI_POINTS_DAILY_TTL_DAYS=7",
    "AI_POINTS_INPUT_PER_1K=1", "AI_POINTS_OUTPUT_PER_1K=2", "AI_POINTS_MIN_REQUEST=1",
    "AI_POINTS_FAST_FIXED=1"
})
class AiMembershipTests extends InfrastructureTestSupport {
    private static final Instant START_TIME = Instant.parse("2026-11-28T04:00:00Z");

    @Autowired
    AiService ai;
    @Autowired
    AiPointRedemptionService pointCodes;
    @Autowired
    IdentityService identity;
    @Autowired
    IdentityAdministration identityAdmin;
    @Autowired
    MembershipService membership;
    @Autowired
    MutableClock clock;
    @MockitoBean
    AiUpstream upstream;

    @BeforeEach
    void resetState() {
        clock.time = START_TIME;
        reset(upstream);
    }

    private UUID user() {
        return identity.createAccount("plan_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12),
            "plan-test-password-123").id;
    }

    private void grant(UUID user, MembershipTier tier) {
        membership.grant(user, tier, clock.instant(), null, "测试会员");
    }

    @Test
    void freeReceivesWelcomeAndDailyGrantsAndConsumesDailyFirstFefo() {
        UUID user = user();
        var plan = ai.plan(user);
        assertEquals(MembershipTier.FREE, plan.tier());
        assertTrue(plan.aiEnabled());
        assertTrue(plan.officialEnabled());
        assertTrue(plan.usesPoints());
        assertFalse(plan.byokEnabled());
        assertEquals(2L, plan.totalPoints());
        assertEquals(2L, plan.baseRemainingPoints());
        assertEquals(2L, plan.baseTotalPoints());
        assertEquals(0L, plan.dailyRemainingPoints());
        assertEquals(2L, plan.dailyGrantPoints());
        assertEquals(7, plan.dailyTtlDays());
        assertFalse(plan.dailyClaimedToday());
        assertTrue(plan.dailyClaimable());
        assertNull(plan.nextDailyExpiryAt());

        var claimed = ai.claimDailyBonus(user);
        assertEquals(2L, claimed.grantedPoints());
        assertFalse(claimed.alreadyClaimed());
        assertEquals(4L, claimed.plan().totalPoints());
        assertEquals(2L, claimed.plan().dailyRemainingPoints());
        assertTrue(claimed.plan().dailyClaimedToday());
        assertFalse(claimed.plan().dailyClaimable());
        assertNotNull(claimed.plan().nextDailyExpiryAt());

        var duplicateClaim = ai.claimDailyBonus(user);
        assertEquals(0L, duplicateClaim.grantedPoints());
        assertTrue(duplicateClaim.alreadyClaimed());
        assertEquals(4L, duplicateClaim.plan().totalPoints());

        when(upstream.complete(anyString(), anyString(), eq("membership-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("ok", 5000L, 5000L));
        // 2 fast calls drain the 2 daily points first, leaving the 2 permanent welcome points untouched.
        for (int i = 0; i < 2; i++) {
            var target = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
            assertEquals("ok", ai.generateFast(user, target, List.of(new AiUpstream.Message("user", "hi")),
                System.nanoTime() + 5_000_000_000L, s -> s));
        }
        var afterDaily = ai.plan(user);
        assertEquals(0L, afterDaily.dailyRemainingPoints());
        assertTrue(afterDaily.dailyClaimedToday());
        assertFalse(afterDaily.dailyClaimable());
        assertEquals(2L, afterDaily.baseRemainingPoints());
        assertEquals(2L, afterDaily.totalPoints());

        // Deep calls can use remaining welcome points; completing beyond balance floors at 0 without negative debt.
        when(upstream.call(anyString(), anyString(), anyString(), eq(false), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of("membership-model"), null, null));
        for (int i = 0; i < 2; i++) {
            assertEquals(List.of("membership-model"), ai.models(user, new Target(Source.BUILTIN, null)));
        }
        assertEquals(0L, ai.plan(user).totalPoints());

        var exhausted = assertThrows(ApiProblem.class, () -> ai.models(user, new Target(Source.BUILTIN, null)));
        assertEquals(429, exhausted.status);
        assertEquals("AI_QUOTA_EXCEEDED", exhausted.code);
    }

    @Test
    void dailyBonusExpiresAfterTtlAndSameDayUpgradeTopsUpDelta() {
        UUID user = user();
        // Day 1 as FREE: starts with 2 welcome, then claims 2 daily -> 4 total.
        assertEquals(2L, ai.plan(user).totalPoints());
        assertEquals(4L, ai.claimDailyBonus(user).plan().totalPoints());

        // Same day upgrade to GO (monthly=5, daily=3): daily tops up +1 (from 2 to 3), welcome 2 remains -> 5+2+3=10.
        grant(user, MembershipTier.MEMBER);
        var upgraded = ai.plan(user);
        assertEquals(3L, upgraded.dailyRemainingPoints());
        assertTrue(upgraded.dailyClaimedToday());
        assertFalse(upgraded.dailyClaimable());
        assertEquals(7L, upgraded.baseRemainingPoints());
        assertEquals(10L, upgraded.totalPoints());

        // Advance 7 days later: day-1 daily (3) has expired, and day-8 daily is not granted until claimed.
        clock.time = START_TIME.plus(Duration.ofDays(7));
        var day8BeforeClaim = ai.plan(user);
        assertEquals(0L, day8BeforeClaim.dailyRemainingPoints());
        assertFalse(day8BeforeClaim.dailyClaimedToday());
        assertTrue(day8BeforeClaim.dailyClaimable());
        assertEquals(7L, day8BeforeClaim.totalPoints());

        var day8Claimed = ai.claimDailyBonus(user);
        assertEquals(3L, day8Claimed.grantedPoints());
        assertFalse(day8Claimed.alreadyClaimed());
        assertEquals(3L, day8Claimed.plan().dailyRemainingPoints());
        assertEquals(10L, day8Claimed.plan().totalPoints());

        // Revoke back to FREE: GO monthly grant no longer applies, while permanent welcome (2) + day8 daily (3) remain.
        membership.revoke(user, "测试撤销");
        var backToFree = ai.plan(user);
        assertEquals(MembershipTier.FREE, backToFree.tier());
        assertEquals(2L, backToFree.baseRemainingPoints());
        assertEquals(5L, backToFree.totalPoints());
    }

    @Test
    void goBlocksByokAndPlusAllowsByokWithoutSpendingOfficialCredits() {
        UUID goUser = user();
        grant(goUser, MembershipTier.MEMBER);
        var goPlan = ai.plan(goUser);
        assertTrue(goPlan.officialEnabled());
        assertFalse(goPlan.byokEnabled());
        assertEquals(5L, goPlan.monthlyPoints());

        var custom = assertThrows(ApiProblem.class, () -> ai.save(goUser, null,
            new Input("Custom", "https://example.com/v1", "model", "sk-test")));
        assertEquals(403, custom.status);
        assertEquals("AI_PLAN_REQUIRES_PLUS", custom.code);

        UUID plusUser = user();
        grant(plusUser, MembershipTier.PREMIUM);
        var plusPlan = ai.plan(plusUser);
        assertTrue(plusPlan.officialEnabled());
        assertTrue(plusPlan.byokEnabled());
        assertEquals(20L, plusPlan.monthlyPoints());
        assertEquals(6L, plusPlan.dailyGrantPoints());
        assertEquals(20L, plusPlan.totalPoints());
        assertTrue(plusPlan.dailyClaimable());
        var claimedPlus = ai.claimDailyBonus(plusUser);
        assertEquals(6L, claimedPlus.grantedPoints());
        assertEquals(26L, claimedPlus.plan().totalPoints());

        var primary = ai.save(plusUser, null, new Input("Primary", "https://example.com/v1", "primary-model", "sk-primary"));
        ai.select(plusUser, new Selection(Source.BYOK, primary.id()));

        when(upstream.complete(anyString(), anyString(), eq("primary-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("byok-fast", 10L, 10L));
        assertEquals("byok-fast", ai.generateFast(plusUser, ai.selectedTarget(plusUser, Workload.FAST_STRUCTURED),
            List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s));
        assertEquals(26L, ai.plan(plusUser).totalPoints());

        ai.delete(plusUser, primary.id());
        assertEquals(Source.BUILTIN, ai.selectedTarget(plusUser, Workload.DEEP_AGENT).source());
    }

    @Test
    void directKeepsOfficialFallbackAndAutoSelectsFirstByokConnection() {
        UUID user = user();
        grant(user, MembershipTier.DIRECT);
        var plan = ai.plan(user);
        assertEquals(MembershipTier.DIRECT, plan.tier());
        assertTrue(plan.aiEnabled());
        assertTrue(plan.officialEnabled());
        assertTrue(plan.byokEnabled());
        assertTrue(plan.usesPoints());
        assertFalse(plan.dailyClaimedToday());
        assertTrue(plan.dailyClaimable());
        assertEquals(4L, plan.totalPoints());
        assertEquals(4L, plan.baseRemainingPoints());
        assertEquals(4L, plan.monthlyPoints());
        assertEquals(2L, plan.dailyGrantPoints());
        assertEquals(0L, plan.dailyRemainingPoints());
        assertNull(plan.periodEnd());

        // Official fallback works out of the box and deducts daily bonus before emergency credits.
        var claimed = ai.claimDailyBonus(user);
        assertEquals(2L, claimed.grantedPoints());
        assertEquals(6L, claimed.plan().totalPoints());

        when(upstream.complete(anyString(), anyString(), eq("membership-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("official-fallback", 10L, 10L));
        assertEquals("official-fallback", ai.generateFast(user, ai.selectedTarget(user, Workload.FAST_STRUCTURED),
            List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s));
        assertEquals(5L, ai.plan(user).totalPoints());

        // Adding the first connection auto-selects BYOK; BYOK consumes 0 official credits.
        var first = ai.save(user, null, new Input("First", "https://example.com/v1", "first-model", "sk-first"));
        assertEquals(Source.BYOK, ai.settings(user).selection().source());
        assertEquals(first.id(), ai.settings(user).selection().connectionId());

        when(upstream.complete(anyString(), anyString(), eq("first-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("direct-ok", 500L, 200L));
        assertEquals("direct-ok", ai.generateFast(user, ai.selectedTarget(user, Workload.FAST_STRUCTURED),
            List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s));
        assertEquals(5L, ai.plan(user).totalPoints());

        // Direct users can manually switch back to official fallback or keep using BYOK.
        ai.select(user, new Selection(Source.BUILTIN, null));
        assertEquals(Source.BUILTIN, ai.settings(user).selection().source());

        ai.select(user, new Selection(Source.BYOK, first.id()));
        var second = ai.save(user, null, new Input("Second", "https://example.com/v1", "second-model", "sk-second"));
        ai.delete(user, first.id());
        assertEquals(second.id(), ai.settings(user).selection().connectionId());

        // Deleting the last connection falls back cleanly to BUILTIN instead of failing.
        ai.delete(user, second.id());
        assertEquals(Source.BUILTIN, ai.settings(user).selection().source());
        assertNull(ai.settings(user).selection().connectionId());
        assertDoesNotThrow(() -> ai.requireUse(user));
    }

    @Test
    void goResetsCycleCreditsEverySevenDays() {
        UUID user = user();
        grant(user, MembershipTier.MEMBER);
        var firstCycle = ai.plan(user);
        assertEquals(7, firstCycle.cycleDays());
        assertEquals(5L, firstCycle.totalPoints());

        when(upstream.complete(anyString(), anyString(), eq("membership-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("ok", 10L, 10L));
        for (int i = 0; i < 5; i++) {
            ai.generateFast(user, ai.selectedTarget(user, Workload.FAST_STRUCTURED),
                List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s);
        }
        assertEquals(0L, ai.plan(user).totalPoints());

        clock.time = START_TIME.plus(Duration.ofDays(7));
        var nextCycle = ai.plan(user);
        assertEquals(5L, nextCycle.totalPoints());
        assertEquals(5L, nextCycle.baseRemainingPoints());
    }

    @Test
    void topupPackCodesRedeemAcrossTiersAndSpendLastInFefo() {
        UUID admin = user();
        identityAdmin.promote(admin);

        UUID user = user();
        var batch = pointCodes.createBatch(admin, new CreatePointCodeBatchInput(1000L, 3, null, "pack-test"));
        assertEquals(3, batch.items().size());
        String code1 = batch.items().get(0).code();
        String code2 = batch.items().get(1).code();
        UUID code3Id = batch.items().get(2).id();
        pointCodes.revoke(code3Id);

        var revokedErr = assertThrows(ApiProblem.class,
            () -> pointCodes.redeem(user, batch.items().get(2).code()));
        assertEquals("REDEMPTION_CODE_REVOKED", revokedErr.code);

        var adminErr = assertThrows(ApiProblem.class, () -> pointCodes.redeem(admin, code2));
        assertEquals(403, adminErr.status);
        assertEquals("AI_POINTS_REDEEM_UNAVAILABLE", adminErr.code);

        var redeemed = pointCodes.redeem(user, code1);
        assertEquals(1000L, redeemed.grantedPoints());
        assertEquals(1000L, redeemed.plan().topupRemainingPoints());
        // Free welcome (2) + Topup (1000) = 1002.
        assertEquals(1002L, redeemed.plan().totalPoints());

        var duplicateErr = assertThrows(ApiProblem.class, () -> pointCodes.redeem(user, code1));
        assertEquals("REDEMPTION_CODE_USED", duplicateErr.code);

        // Drain the 2 free welcome points first; topup pack remains untouched at 1000.
        when(upstream.complete(anyString(), anyString(), eq("membership-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("ok", 10L, 10L));
        for (int i = 0; i < 2; i++) {
            ai.generateFast(user, ai.selectedTarget(user, Workload.FAST_STRUCTURED),
                List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s);
        }
        var afterWelcome = ai.plan(user);
        assertEquals(0L, afterWelcome.baseRemainingPoints());
        assertEquals(1000L, afterWelcome.topupRemainingPoints());
        assertEquals(1000L, afterWelcome.totalPoints());

        // Next call consumes from the topup pack.
        ai.generateFast(user, ai.selectedTarget(user, Workload.FAST_STRUCTURED),
            List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s);
        assertEquals(999L, ai.plan(user).topupRemainingPoints());

        var listed = pointCodes.list(PointCodeStatus.REDEEMED, 0, 20);
        assertTrue(listed.totalElements() >= 1L);
        var matched = listed.items().stream()
            .filter(item -> code1.equals(item.code()))
            .findFirst()
            .orElseThrow();
        assertTrue(matched.codeMask().contains("-****-****-"));
    }

    @Test
    void pointsLedgerExposesGrantsDailyUsageAndBillingRates() {
        UUID user = user();
        grant(user, MembershipTier.PREMIUM);
        ai.claimDailyBonus(user);

        when(upstream.complete(anyString(), anyString(), eq("membership-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("ok", 200L, 100L));
        var target = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
        assertEquals("ok", ai.generateFast(user, target, List.of(new AiUpstream.Message("user", "hi")),
            System.nanoTime() + 5_000_000_000L, s -> s));

        var ledger = ai.pointsLedger(user);
        assertEquals(MembershipTier.PREMIUM, ledger.plan().tier());
        assertEquals(1L, ledger.billing().inputPer1k());
        assertEquals(2L, ledger.billing().outputPer1k());
        assertEquals(1L, ledger.billing().minPerRequest());
        assertEquals(1L, ledger.billing().fastFixedPoints());
        assertEquals(7, ledger.billing().dailyTtlDays());
        assertEquals("Asia/Shanghai", ledger.timeZone());

        assertEquals(2, ledger.grants().size());
        var dailyGrant = ledger.grants().stream()
            .filter(item -> item.type() == GrantType.DAILY_BONUS)
            .findFirst()
            .orElseThrow();
        assertEquals(6L, dailyGrant.amount());
        assertEquals(1L, dailyGrant.used());
        assertEquals(5L, dailyGrant.remaining());
        assertEquals(GrantStatus.ACTIVE, dailyGrant.status());
        assertNotNull(dailyGrant.expiresAt());

        var monthlyGrant = ledger.grants().stream()
            .filter(item -> item.type() == GrantType.SUBSCRIPTION_MONTHLY)
            .findFirst()
            .orElseThrow();
        assertEquals(20L, monthlyGrant.amount());
        assertEquals(0L, monthlyGrant.used());
        assertEquals(20L, monthlyGrant.remaining());
        assertEquals(GrantStatus.ACTIVE, monthlyGrant.status());

        assertEquals(1, ledger.dailyUsage().size());
        var usageDay = ledger.dailyUsage().getFirst();
        assertEquals(1L, usageDay.points());
        assertEquals(1L, usageDay.attempts());
        assertEquals(1L, usageDay.fastAttempts());
    }

    static class MutableClock extends Clock {
        volatile Instant time = START_TIME;

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return zone.equals(getZone()) ? this : new Clock() {
                @Override
                public ZoneId getZone() {
                    return zone;
                }

                @Override
                public Clock withZone(ZoneId next) {
                    return MutableClock.this.withZone(next);
                }

                @Override
                public Instant instant() {
                    return time;
                }
            };
        }

        @Override
        public Instant instant() {
            return time;
        }
    }

    @TestConfiguration
    static class TimeConfiguration {
        @Bean
        @Primary
        MutableClock testClock() {
            return new MutableClock();
        }
    }
}
