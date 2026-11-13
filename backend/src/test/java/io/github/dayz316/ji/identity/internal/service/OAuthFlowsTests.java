package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.identity.internal.entity.OAuthFlow;
import io.github.dayz316.ji.identity.internal.mapper.OAuthFlowMapper;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OAuthFlowsTests {
    final Clock clock = Clock.fixed(Instant.parse("2026-10-27T00:00:00Z"), ZoneOffset.UTC);
    final TokenService tokens = new TokenService(
        new io.github.dayz316.ji.identity.internal.config.AuthProperties("", false, null,
            io.github.dayz316.ji.support.TestConfig.oauth("", "", ""),
            io.github.dayz316.ji.support.TestConfig.oauth("", "", ""), null),
        clock);
    final OAuthFlowMapper mapper = mock(OAuthFlowMapper.class);
    final IdentityService identity = mock(IdentityService.class);
    final OAuthFlows flows = new OAuthFlows(mapper, tokens, clock, identity);

    @BeforeAll
    static void lambdaMetadata() {
        var assistant = new org.apache.ibatis.builder.MapperBuilderAssistant(new com.baomidou.mybatisplus.core.MybatisConfiguration(), "oauth-flow-tests");
        assistant.setCurrentNamespace(OAuthFlowMapper.class.getName());
        com.baomidou.mybatisplus.core.metadata.TableInfoHelper.initTableInfo(assistant, OAuthFlow.class);
    }

    OAuthFlow saved() {
        var saved = ArgumentCaptor.forClass(OAuthFlow.class);
        verify(mapper).insert(saved.capture());
        when(mapper.selectOne(any())).thenReturn(saved.getValue());
        return saved.getValue();
    }

    @Test
    void authorizationBindsProviderStateVerifierPurposeAndBrowser() {
        var actor = new IdentityService.BrowserSession(UUID.randomUUID(), UUID.randomUUID());
        var started = flows.start("test-provider", "BIND", "/home", actor);
        var row = saved();
        verify(mapper, never()).delete(any());
        assertEquals(tokens.hash(started.state()), row.stateHash);
        assertEquals(tokens.hash(started.verifier()), row.verifierHash);
        assertEquals(clock.instant().plusSeconds(600), row.expiresAt);
        assertEquals("/account", row.returnTo);
        assertThrows(ApiProblem.class, () -> flows.consumeAuthorization("other", started.state(), started.cookie(), actor));
        assertThrows(ApiProblem.class, () -> flows.consumeAuthorization("test-provider", tokens.refresh(), started.cookie(), actor));
        assertThrows(ApiProblem.class, () -> flows.require(started.cookie(), null, io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Stage.AUTHORIZING, false));
        assertThrows(ApiProblem.class, () -> flows.require(started.cookie().substring(0, 44) + tokens.refresh(), actor, io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Stage.AUTHORIZING, false));
        assertEquals(row, flows.consumeAuthorization("test-provider", started.state(), started.cookie(), actor));
        row.stage = io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Stage.EXCHANGING;
        assertThrows(ApiProblem.class, () -> flows.consumeAuthorization("test-provider", started.state(), started.cookie(), actor));
    }

    @Test
    void expiredAndMissingBrowserProofCannotBeUsed() {
        var started = flows.start("test-provider", "LOGIN", "/home", null);
        saved();
        var expired = new OAuthFlows(mapper, tokens, Clock.offset(clock, Duration.ofMinutes(10)), identity);
        assertThrows(ApiProblem.class, () -> expired.require(started.cookie(), null, null, false));
        assertThrows(ApiProblem.class, () -> flows.require(null, null, null, false));
        assertThrows(ApiProblem.class, () -> flows.start("test-provider", "PASSWORD_SETUP", "/account", null));
        assertThrows(ApiProblem.class, () -> flows.start("test-provider", "UNKNOWN", "/account", null));
    }

    @Test
    void localCallbackSelectionIsBoundToBrowserProof() {
        var started = flows.start("github", "LOGIN", "/home", null, true);
        var row = saved();
        assertTrue(started.cookie().endsWith(".local"));
        assertEquals(tokens.hash(started.verifier() + ".local"), row.verifierHash);
        assertThrows(ApiProblem.class, () -> flows.require(started.cookie().replace(".local", ""), null, io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Stage.AUTHORIZING, false));
        assertEquals(row, flows.consumeAuthorization("github", started.state(), started.cookie(), null));
    }

    @Test
    void returnPathsCannotEscapeOrLoopIntoAuthentication() {
        for (String path : new String[]{"https://evil.test", "//evil.test", "/%2f/evil.test", "/\\evil.test", "/login?returnTo=/account",
            "/register", "/api/v1/auth/logout", "/oauth/complete", "/welcome?step=body", "/%77elcome", "/a/../login", "/%0d%0aLocation:evil", "invalid"})
            assertEquals("/home", OAuthFlows.safeReturnTo(path), path);
        assertEquals("/home", OAuthFlows.safeReturnTo(null));
        assertEquals("/account?tab=profile#details", OAuthFlows.safeReturnTo("/account?tab=profile#details"));
    }
}
