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

import io.github.dayz316.ji.ai.internal.service.AiModels.Input;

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
    "AI_POINTS_GO_MONTHLY=3", "AI_POINTS_PLUS_MONTHLY=100",
    "AI_POINTS_INPUT_PER_1K=1", "AI_POINTS_OUTPUT_PER_1K=2", "AI_POINTS_MIN_REQUEST=1"
})
class AiMembershipTests extends InfrastructureTestSupport {
    @Autowired
    AiService ai;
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
        assertFalse(plan.byokEnabled());
        assertNull(plan.monthlyPoints());
        assertEquals(0, plan.usedPoints());
        assertFalse(ai.settings(user).plan().aiEnabled());

        var rejected = assertThrows(ApiProblem.class, () -> ai.models(user, new Target(Source.BUILTIN, null)));
        assertEquals(403, rejected.status);
        assertEquals("AI_PLAN_REQUIRED", rejected.code);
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
