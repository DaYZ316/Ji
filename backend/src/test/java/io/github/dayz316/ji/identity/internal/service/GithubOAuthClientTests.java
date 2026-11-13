package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.TestConfig;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GithubOAuthClientTests {
    AuthProperties.OAuthProvider configured() {
        return TestConfig.oauth("test-client", "test-secret",
            "http://127.0.0.1:5173/api/v1/auth/github/callback");
    }

    @Test
    void pkceMatchesTheRfc7636VectorAndRequestsEmailScope() {
        assertEquals("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
            GithubOAuthClient.challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"));
        var client = new GithubOAuthClient(configured(), RestClient.create());
        var url = client.authorizationUrl("test-state", "test-verifier");
        assertTrue(url.startsWith("https://github.com/login/oauth/authorize?"));
        assertTrue(url.contains("state=test-state"));
        assertTrue(url.contains("code_challenge_method=S256"));
        assertTrue(url.contains("user%3Aemail") || url.contains("user:email"));
        assertFalse(url.contains("test-secret"));
        assertFalse(url.contains("test-verifier"));
    }

    @Test
    void exchangeUsesTheBackendSecretAndPkceThenReadsTheCurrentIdentity() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new GithubOAuthClient(configured(), builder.build());
        server.expect(requestTo("https://github.com/login/oauth/access_token")).andExpect(method(HttpMethod.POST))
            .andExpect(content().contentType(MediaType.APPLICATION_FORM_URLENCODED))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("code_verifier=test-verifier")))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("client_secret=test-secret")))
            .andRespond(withSuccess("{\"access_token\":\"provider-only\",\"token_type\":\"bearer\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://api.github.com/user")).andExpect(header("Authorization", "Bearer provider-only"))
            .andRespond(withSuccess("{\"id\":123,\"login\":\"octocat\",\"name\":\"The Octocat\",\"avatar_url\":\"https://avatars.githubusercontent.com/u/123?v=4\",\"html_url\":\"https://github.com/octocat\",\"email\":null}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://api.github.com/user/emails")).andExpect(header("Authorization", "Bearer provider-only"))
            .andRespond(withSuccess("[{\"email\":\"other@example.com\",\"primary\":false,\"verified\":true},{\"email\":\"main@example.com\",\"primary\":true,\"verified\":true}]", MediaType.APPLICATION_JSON));
        var identity = client.exchange("code", "test-verifier");
        assertEquals("main@example.com", identity.email());
        assertEquals("123", identity.subject());
        assertEquals("octocat", identity.displayName());
        assertEquals("The Octocat", identity.profileName());
        assertEquals("https://avatars.githubusercontent.com/u/123?v=4", identity.avatarUrl());
        assertEquals("https://github.com/octocat", identity.profileUrl());
        server.verify();
    }

    @Test
    void localCallbackIsUsedInBothAuthorizationAndTokenExchange() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var env = TestConfig.oauth("test-client", "test-secret",
            "https://example.com/api/v1/auth/github/callback");
        var client = new GithubOAuthClient(env, builder.build());
        assertTrue(client.authorizationUrl("state", "verifier", true).contains("127.0.0.1:5173"));
        assertTrue(client.authorizationUrl("state", "verifier", false).contains("example.com"));
        server.expect(requestTo("https://github.com/login/oauth/access_token"))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("redirect_uri=http%3A%2F%2F127.0.0.1%3A5173%2Fapi%2Fv1%2Fauth%2Fgithub%2Fcallback")))
            .andRespond(withSuccess("{\"access_token\":\"token\",\"token_type\":\"bearer\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://api.github.com/user"))
            .andRespond(withSuccess("{\"id\":123,\"login\":\"octocat\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://api.github.com/user/emails"))
            .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));
        assertEquals("octocat", client.authenticate("code", "verifier", true).login());
        server.verify();
    }

    @Test
    void providerErrorsAreFixedPublicErrorsAndDoNotReadUserData() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new GithubOAuthClient(configured(), builder.build());
        server.expect(requestTo("https://github.com/login/oauth/access_token"))
            .andRespond(withSuccess("{\"error\":\"bad_verification_code\",\"error_description\":\"private-provider-detail\"}", MediaType.APPLICATION_JSON));
        var failure = assertThrows(ApiProblem.class, () -> client.authenticate("code", "verifier"));
        assertEquals("GITHUB_LOGIN_FAILED", failure.code);
        assertFalse(failure.getMessage().contains("private-provider-detail"));
        server.verify();
    }

    @Test
    void disabledConfigurationAndUnsafeCallbacksFailClosed() {
        var absent = new GithubOAuthClient(TestConfig.oauth("", "", ""), RestClient.create());
        assertEquals("GITHUB_NOT_CONFIGURED", assertThrows(ApiProblem.class, absent::requireConfigured).code);
        for (String url : new String[]{"http://example.com/api/v1/auth/github/callback", "https://example.com/other",
            "https://example.com/api/v1/auth/github/callback?next=evil", "https://user@example.com/api/v1/auth/github/callback"}) {
            var auth = TestConfig.auth(TestConfig.oauth("test-client", "test-secret", url), TestConfig.oauth("", "", ""));
            assertThrows(IllegalStateException.class, () -> auth.validate(false));
        }
        var prod = TestConfig.auth(TestConfig.oauth("test-client", "test-secret",
            "http://127.0.0.1:5173/api/v1/auth/github/callback"), TestConfig.oauth("", "", ""));
        assertThrows(IllegalStateException.class, () -> prod.validate(true));
    }
}
