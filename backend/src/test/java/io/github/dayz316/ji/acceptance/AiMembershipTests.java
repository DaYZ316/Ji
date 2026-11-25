package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.AiUpstream;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.github.dayz316.ji.ai.internal.service.AiModels.FastSelection;
import io.github.dayz316.ji.ai.internal.service.AiModels.Input;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.ai.internal.service.AiOfficialChannels;

import static io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import static io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;

@ActiveProfiles("dev")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=membership-secret", "AI_BUILTIN_MODEL=membership-model",
    "AI_BUILTIN_FAST_MODEL=fast-membership-model",
    "AI_POINTS_GO_MONTHLY=3", "AI_POINTS_PLUS_MONTHLY=100",
    "AI_POINTS_INPUT_PER_1K=1", "AI_POINTS_OUTPUT_PER_1K=2", "AI_POINTS_MIN_REQUEST=1",
    "AI_POINTS_FAST_FIXED=1", "AI_FREE_DAILY_FAST_LIMIT=3"
})
class AiMembershipTests extends InfrastructureTestSupport {
    @Autowired
    AiService ai;
    @Autowired
    AiOfficialChannels official;
    @Autowired
    IdentityService identity;
    @Autowired
    MembershipService membership;
    @MockitoBean
    AiUpstream upstream;

    private UUID user() {
        return identity.createAccount("plan_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12),
            "plan-test-password-123").id;
    }

    private void grant(UUID user, MembershipTier tier) {
        membership.grant(user, tier, Instant.now(), null, "测试会员");
    }

    @Test
    void freeAccountsAreBlockedButCanReadTheirPlan() {
        UUID user = user();
        var plan = ai.plan(user);
        assertEquals(MembershipTier.FREE, plan.tier());
        assertFalse(plan.aiEnabled());
        assertTrue(plan.fastAiEnabled());
        assertEquals(3, plan.freeDailyFastLimit());
        assertEquals(0, plan.freeDailyFastUsed());
        assertFalse(plan.byokEnabled());
        assertNull(plan.monthlyPoints());
        assertEquals(0, plan.usedPoints());
        assertFalse(ai.settings(user).plan().aiEnabled());

        var rejected = assertThrows(ApiProblem.class, () -> ai.models(user, new Target(Source.BUILTIN, null)));
        assertEquals(403, rejected.status);
        assertEquals("AI_PLAN_REQUIRED", rejected.code);

        when(upstream.complete(anyString(), anyString(), eq("fast-membership-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("ok", 5000L, 5000L));
        for (int i = 0; i < 3; i++) {
            var target = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
            assertEquals("ok", ai.generateFast(user, target, List.of(new AiUpstream.Message("user", "hi")),
                System.nanoTime() + 5_000_000_000L, s -> s));
        }
        assertEquals(3, ai.plan(user).freeDailyFastUsed());
        var fastTarget = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
        var trialExhausted = assertThrows(ApiProblem.class, () -> ai.generateFast(user, fastTarget,
            List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s));
        assertEquals(429, trialExhausted.status);
        assertEquals("AI_FREE_TRIAL_EXCEEDED", trialExhausted.code);
    }

    @Test
    void goPaysFixedOnePointForFastCallsRegardlessOfTokenVolume() {
        UUID user = user();
        grant(user, MembershipTier.MEMBER);
        when(upstream.complete(anyString(), anyString(), eq("fast-membership-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("fast-ok", 20_000L, 10_000L));
        var target = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
        assertEquals("fast-ok", ai.generateFast(user, target, List.of(new AiUpstream.Message("user", "hi")),
            System.nanoTime() + 5_000_000_000L, s -> s));
        assertEquals(1, ai.plan(user).usedPoints());
    }

    @Test
    void plusCanRouteFastAndDeepToSeparateByokConnections() {
        UUID user = user();
        grant(user, MembershipTier.PREMIUM);
        var deep = ai.save(user, null, new Input("Deep", "https://example.com/v1", "deep-model", "sk-deep"));
        var fast = ai.save(user, null, new Input("Fast", "https://example.com/v1", "fast-model", "sk-fast"));
        ai.select(user, new io.github.dayz316.ji.ai.internal.service.AiModels.Selection(Source.BYOK, deep.id()));
        ai.selectFast(user, new FastSelection(Source.BYOK, fast.id()));

        assertEquals(deep.id(), ai.selectedTarget(user, Workload.DEEP_AGENT).connectionId());
        assertEquals(fast.id(), ai.selectedTarget(user, Workload.FAST_STRUCTURED).connectionId());

        when(upstream.complete(anyString(), anyString(), eq("fast-model"), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("byok-fast", 10L, 10L));
        assertEquals("byok-fast", ai.generateFast(user, ai.selectedTarget(user, Workload.FAST_STRUCTURED),
            List.of(new AiUpstream.Message("user", "hi")), System.nanoTime() + 5_000_000_000L, s -> s));

        ai.delete(user, fast.id());
        assertNull(ai.settings(user).fastSelection());
        assertEquals(deep.id(), ai.selectedTarget(user, Workload.FAST_STRUCTURED).connectionId());
    }

    @Test
    void goUsesMonthlyOfficialCreditsAndCannotOpenCustomChannels() {
        UUID user = user();
        grant(user, MembershipTier.MEMBER);
        var plan = ai.plan(user);
        assertTrue(plan.aiEnabled());
        assertFalse(plan.byokEnabled());
        assertEquals(3, plan.monthlyPoints());
        assertEquals(0, plan.usedPoints());
        assertNotNull(plan.periodStart());
        assertNotNull(plan.periodEnd());

        var custom = assertThrows(ApiProblem.class, () -> ai.save(user, null,
            new Input("Custom", "https://example.com/v1", "model", "sk-test")));
        assertEquals(403, custom.status);
        assertEquals("AI_PLAN_REQUIRES_PLUS", custom.code);

        when(upstream.call(anyString(), anyString(), anyString(), eq(false), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of("membership-model"), null, null));
        for (int i = 0; i < 3; i++) {
            assertEquals(List.of("membership-model"), ai.models(user, new Target(Source.BUILTIN, null)));
        }
        assertEquals(3, ai.plan(user).usedPoints());
        var exhausted = assertThrows(ApiProblem.class, () -> ai.models(user, new Target(Source.BUILTIN, null)));
        assertEquals(429, exhausted.status);
        assertEquals("AI_QUOTA_EXCEEDED", exhausted.code);
    }

    @Test
    void plusOpensCustomChannelsAndDoesNotSpendOfficialCreditsOnThem() {
        UUID user = user();
        grant(user, MembershipTier.PREMIUM);
        var plan = ai.plan(user);
        assertTrue(plan.aiEnabled());
        assertTrue(plan.byokEnabled());
        assertEquals(100, plan.monthlyPoints());

        var saved = ai.save(user, null, new Input("Custom", "https://example.com/v1", "model", "sk-test"));
        when(upstream.call(anyString(), anyString(), anyString(), eq(false), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of("model"), null, null));
        assertEquals(List.of("model"), ai.models(user, new Target(Source.BYOK, saved.id())));
        assertEquals(0, ai.plan(user).usedPoints());
    }

}
