package io.github.dayz316.ji.acceptance;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.OAuthIdentity;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.OAuthIdentityMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.service.OAuthProvider;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
@Import(OAuthAccountFlowTests.Providers.class)
class OAuthAccountFlowTests extends InfrastructureTestSupport {
    final String password = "test-password-123";
    @Autowired
    UserMapper users;
    @Autowired
    OAuthIdentityMapper identities;

    String name() {
        return "oauth_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
    }

    String subject() {
        return "subject-" + UUID.randomUUID();
    }

    URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + "/api/v1" + path);
    }

    OAuthIdentity binding(String subject) {
        return identities.selectOne(Wrappers.lambdaQuery(OAuthIdentity.class).eq(OAuthIdentity::getProvider, "test-provider").eq(OAuthIdentity::getSubject, subject));
    }

    @Test
    void unboundAuthorizationDoesNotCreateAccountsAndCancellationConsumesTheFlow() throws Exception {
        var browser = new Browser();
        String subject = subject();
        var callback = browser.authorize(subject, "LOGIN");
        assertEquals("/welcome", callback.headers().firstValue("Location").orElseThrow());
        assertNull(binding(subject));
        var pending = browser.get("/auth/oauth/pending");
        assertEquals(200, pending.statusCode());
        assertEquals("test-provider", json(pending).get("provider").asString());
        assertEquals("Test Name", json(pending).get("profileName").asString());
        assertEquals("https://avatars.githubusercontent.com/u/123", json(pending).get("avatarUrl").asString());
        assertEquals(401, browser.post("/auth/refresh", Map.of()).statusCode());
        assertEquals(204, browser.delete("/auth/oauth/pending", null).statusCode());
        assertEquals(410, browser.get("/auth/oauth/pending").statusCode());
        assertNull(binding(subject));
    }

    @Test
    void registerAndBindThenStableIdentityLoginUseTheNormalSession() throws Exception {
        var browser = new Browser();
        String subject = subject(), username = name();
        browser.authorize(subject, "LOGIN");
        var registration = browser.post("/auth/oauth/pending/register", Map.of("username", username, "password", password));
        assertEquals(200, registration.statusCode());
        browser.adopt(registration);
        var me = browser.get("/users/me");
        assertEquals(username, json(me).get("username").asString());
        assertEquals("IDENTITY", json(me).get("onboardingStep").asString());
        assertTrue(json(me).get("passwordEnabled").asBoolean());
        assertEquals("https://avatars.githubusercontent.com/u/123", json(me).get("avatarUrl").asString());
        assertEquals("verified@example.com", json(browser.get("/users/me/profile")).get("email").asString());
        assertEquals("USER", json(me).get("role").asString());
        assertEquals("FREE", json(browser.get("/membership/me")).get("tier").asString());
        assertEquals(410, browser.post("/auth/oauth/pending/register", Map.of("username", name(), "password", password)).statusCode());
        var returning = new Browser();
        var callback = returning.authorize(subject, "LOGIN");
        assertTrue(callback.headers().firstValue("Location").orElseThrow().startsWith("/login?oauth=success"));
        var refresh = returning.post("/auth/refresh", Map.of());
        returning.adopt(refresh);
        assertEquals(json(me).get("id").asString(), json(returning.get("/users/me")).get("id").asString());
        assertEquals("IDENTITY", json(returning.get("/users/me")).get("onboardingStep").asString());
    }

    @Test
    void profilePatchPreservesUnspecifiedFieldsAndOnlyClearsExistingAvatar() throws Exception {
        var browser = new Browser();
        String subject = subject();
        browser.authorize(subject, "LOGIN");
        browser.adopt(browser.post("/auth/oauth/pending/register", Map.of("username", name(), "password", password)));
        assertEquals("verified@example.com", json(browser.get("/users/me/profile")).get("email").asString());
        assertEquals(400, browser.request("PATCH", "/users/me/profile", Map.of("email", "invalid-address"), true).statusCode());
        assertEquals(200, browser.request("PATCH", "/users/me/profile", Map.of("email", "updated@example.com"), true).statusCode());
        assertEquals(200, browser.request("PATCH", "/users/me/profile", Map.of("nickname", "小迹", "heightCm", 175.5), true).statusCode());
        assertEquals(200, browser.request("PATCH", "/users/me/profile", Map.of("weightKg", 68), true).statusCode());
        var profile = json(browser.get("/users/me/profile"));
        assertEquals("小迹", profile.get("nickname").asString());
        assertEquals("updated@example.com", profile.get("email").asString());
        assertEquals("175.5", profile.get("heightCm").asString());
        assertEquals(400, browser.request("PATCH", "/users/me/profile", Map.of("avatarUrl", "https://evil.example/a"), true).statusCode());
        var clear = new HashMap<String, Object>();
        clear.put("avatarUrl", null);
        assertEquals(400, browser.request("PATCH", "/users/me/profile", clear, true).statusCode());
        assertEquals("https://avatars.githubusercontent.com/u/123", json(browser.get("/users/me")).get("avatarUrl").asString());
        var clearEmail = new HashMap<String, Object>();
        clearEmail.put("email", null);
        assertEquals(200, browser.request("PATCH", "/users/me/profile", clearEmail, true).statusCode());
        assertTrue(json(browser.get("/users/me/profile")).get("email").isNull());
        assertEquals("小迹", json(browser.get("/users/me/profile")).get("nickname").asString());
    }

    @Test
    void bindingsRequirePasswordsPreserveLockoutsAndRejectForeignOwnership() throws Exception {
        String username = name();
        new Browser().register(username);
        var failed = new Browser();
        failed.authorize(subject(), "LOGIN");
        for (int i = 0; i < 5; i++) assertEquals(401, failed.bind(username, "wrong", null).statusCode());
        assertEquals(401, failed.bind(username, password, null).statusCode());
        var locked = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getNormalizedUsername, username));
        assertEquals(5, locked.failedAttempts);
        String ownerName = name(), targetName = name(), subject = subject();
        var owner = new Browser();
        owner.register(ownerName);
        var incoming = new Browser();
        incoming.authorize(subject, "LOGIN");
        var ownerFlow = new Browser();
        ownerFlow.authorize(subject, "LOGIN");
        assertEquals(200, ownerFlow.bind(ownerName, password, null).statusCode());
        new Browser().register(targetName);
        assertEquals(409, incoming.bind(targetName, password, null).statusCode());
        assertEquals(owner.id(), binding(subject).userId.toString());
    }

    @Test
    void replacementRequiresExplicitConfirmationAndOldBindingSnapshotThenRevokesOtherDevices() throws Exception {
        String username = name(), oldSubject = subject(), newSubject = subject();
        var user = new Browser();
        user.register(username);
        var first = new Browser();
        first.authorize(oldSubject, "LOGIN");
        first.adopt(first.bind(username, password, null));
        var otherDevice = new Browser();
        otherDevice.adopt(otherDevice.post("/auth/login", Map.of("username", username, "password", password)));
        var replace = new Browser();
        replace.authorize(newSubject, "LOGIN");
        var question = replace.bind(username, password, null);
        assertEquals(200, question.statusCode());
        String oldId = json(question).get("replacement").get("existing").get("id").asString();
        assertNull(binding(newSubject));
        assertNotNull(binding(oldSubject));
        assertEquals(409, replace.bind(username, password, UUID.randomUUID().toString()).statusCode());
        var confirmed = replace.bind(username, password, oldId);
        assertEquals(200, confirmed.statusCode());
        replace.adopt(confirmed);
        assertNull(binding(oldSubject));
        assertNotNull(binding(newSubject));
        assertEquals(401, otherDevice.get("/users/me").statusCode());
        assertEquals(200, replace.get("/users/me").statusCode());
        var unlink = replace.delete("/auth/oauth/bindings/test-provider", Map.of("username", username, "password", password, "expectedBindingId", binding(newSubject).id.toString()));
        assertEquals(200, unlink.statusCode());
        replace.adopt(unlink);
        assertNull(binding(newSubject));
        assertEquals(200, replace.get("/users/me").statusCode());
    }

    @Test
    void accountContextAndIntentCannotSwitchUsersOrOutlivePasswordChanges() throws Exception {
        var a = new Browser();
        a.register(name());
        var b = new Browser();
        b.register(name());
        String ownedSubject = subject();
        var external = new Browser();
        external.authorize(ownedSubject, "LOGIN");
        external.bind(json(b.get("/users/me")).get("username").asString(), password, null);
        var cross = a.authorize(ownedSubject, "BIND");
        assertTrue(cross.headers().firstValue("Location").orElseThrow().contains("result=in_use"));
        assertEquals(a.id(), json(a.get("/users/me")).get("id").asString());
        a.authorize(subject(), "BIND");
        assertEquals(204, a.post("/auth/change-password", Map.of("currentPassword", password, "newPassword", "new-password-123")).statusCode());
        a.access = null;
        assertEquals(409, a.get("/auth/oauth/pending").statusCode());
    }

    @Test
    void passwordlessLegacyAccountsMustReauthorizeTheirBoundIdentityBeforeSettingPassword() throws Exception {
        var legacy = new UserAccount();
        legacy.id = UUID.randomUUID();
        legacy.username = name();
        legacy.normalizedUsername = legacy.username;
        legacy.createdAt = Instant.now();
        users.insert(legacy);
        String subject = subject();
        var bound = new OAuthIdentity();
        bound.id = UUID.randomUUID();
        bound.userId = legacy.id;
        bound.provider = "test-provider";
        bound.subject = subject;
        bound.displayName = "legacy";
        bound.createdAt = Instant.now();
        identities.insert(bound);
        var browser = new Browser();
        browser.authorize(subject, "LOGIN");
        browser.adopt(browser.post("/auth/refresh", Map.of()));
        assertEquals(400, browser.post("/auth/oauth/test-provider/start", Map.of("purpose", "BIND")).statusCode());
        var wrongIdentity = browser.authorize(subject(), "PASSWORD_SETUP");
        assertTrue(wrongIdentity.headers().firstValue("Location").orElseThrow().contains("result=failed"));
        browser.authorize(subject, "PASSWORD_SETUP");
        var setup = browser.post("/auth/oauth/pending/password", Map.of("password", password));
        assertEquals(200, setup.statusCode());
        browser.adopt(setup);
        assertTrue(json(browser.get("/users/me")).get("passwordEnabled").asBoolean());
        assertEquals(200, new Browser().post("/auth/login", Map.of("username", legacy.username, "password", password)).statusCode());
    }

    @Test
    void concurrentRegistrationForOneIdentityRollsBackTheLosingAccount() throws Exception {
        String subject = subject(), one = name(), two = name();
        var a = new Browser();
        a.authorize(subject, "LOGIN");
        var b = new Browser();
        b.authorize(subject, "LOGIN");
        try (var pool = Executors.newFixedThreadPool(2)) {
            var left = pool.submit(() -> a.post("/auth/oauth/pending/register", Map.of("username", one, "password", password)));
            var right = pool.submit(() -> b.post("/auth/oauth/pending/register", Map.of("username", two, "password", password)));
            assertEquals(List.of(200, 409), java.util.stream.Stream.of(left.get().statusCode(), right.get().statusCode()).sorted().toList());
        }
        assertEquals(1, users.selectCount(Wrappers.lambdaQuery(UserAccount.class).in(UserAccount::getUsername, List.of(one, two))));
    }

    @Test
    void identicalBindingsAreIdempotentAndCancellingReplacementPreservesTheOriginal() throws Exception {
        String username = name(), oldSubject = subject(), incomingSubject = subject();
        var user = new Browser();
        user.register(username);
        var first = new Browser();
        first.authorize(oldSubject, "LOGIN");
        first.bind(username, password, null);
        UUID originalId = binding(oldSubject).id;
        user.authorize(oldSubject, "BIND");
        var repeated = user.bind(username, password, null);
        assertEquals(200, repeated.statusCode());
        user.adopt(repeated);
        assertEquals(originalId, binding(oldSubject).id);
        var replacement = new Browser();
        replacement.authorize(incomingSubject, "LOGIN");
        assertNotNull(json(replacement.bind(username, password, null)).get("replacement"));
        assertEquals(204, replacement.delete("/auth/oauth/pending", null).statusCode());
        assertEquals(originalId, binding(oldSubject).id);
        assertNull(binding(incomingSubject));
    }

    @Test
    void concurrentReplacementConfirmationsCannotOverwriteAnAlreadyChangedBinding() throws Exception {
        String username = name(), oldSubject = subject(), leftSubject = subject(), rightSubject = subject();
        new Browser().register(username);
        var initial = new Browser();
        initial.authorize(oldSubject, "LOGIN");
        initial.bind(username, password, null);
        var left = new Browser();
        left.authorize(leftSubject, "LOGIN");
        var right = new Browser();
        right.authorize(rightSubject, "LOGIN");
        String snapshot = json(left.bind(username, password, null)).get("replacement").get("existing").get("id").asString();
        assertEquals(snapshot, json(right.bind(username, password, null)).get("replacement").get("existing").get("id").asString());
        assertEquals(200, left.bind(username, password, snapshot).statusCode());
        assertEquals(409, right.bind(username, password, snapshot).statusCode());
        assertNotNull(binding(leftSubject));
        assertNull(binding(rightSubject));
        assertNull(binding(oldSubject));
    }

    @Test
    void switchingTheBrowserAccountInvalidatesAnExistingManagementFlow() throws Exception {
        var browser = new Browser();
        browser.register(name());
        browser.authorize(subject(), "BIND");
        browser.register(name());
        var denied = browser.get("/auth/oauth/pending");
        assertEquals(409, denied.statusCode());
        assertEquals("OAUTH_CONTEXT_CHANGED", json(denied).get("code").asString());
    }

    @Test
    void csrfReplayAndDisabledAccountsAreRejected() throws Exception {
        var browser = new Browser();
        var noCsrf = browser.http.send(HttpRequest.newBuilder(uri("/auth/oauth/test-provider/start")).header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString("{}")).build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(403, noCsrf.statusCode());
        var start = browser.post("/auth/oauth/test-provider/start", Map.of("purpose", "LOGIN"));
        String state = state(start);
        browser.callback(state, subject());
        assertTrue(browser.callback(state, subject()).headers().firstValue("Location").orElseThrow().contains("result=expired"));
        var user = new Browser();
        String name = name();
        user.register(name);
        String subject = subject();
        var binding = new Browser();
        binding.authorize(subject, "LOGIN");
        binding.bind(name, password, null);
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, UUID.fromString(user.id())).set(UserAccount::getStatus, UserStatus.DISABLED));
        var disabled = new Browser();
        assertTrue(disabled.authorize(subject, "LOGIN").headers().firstValue("Location").orElseThrow().contains("result=failed"));
        assertEquals(401, disabled.post("/auth/refresh", Map.of()).statusCode());
    }

    String state(HttpResponse<String> response) {
        assertEquals(200, response.statusCode());
        return URI.create(json(response).get("authorizationUrl").asString()).getQuery().substring("state=".length());
    }

    @TestConfiguration
    static class Providers {
        @Bean
        OAuthProvider testProvider() {
            return new OAuthProvider() {
                public String id() {
                    return "test-provider";
                }

                public String displayName() {
                    return "Test Provider";
                }

                public boolean configured() {
                    return true;
                }

                public String authorizationUrl(String state, String verifier) {
                    return "https://provider.example/authorize?state=" + state;
                }

                public ExternalIdentity exchange(String code, String verifier) {
                    return new ExternalIdentity(code, "External " + code, "Test Name", "https://avatars.githubusercontent.com/u/123", "https://github.com/test", "verified@example.com");
                }
            };
        }
    }

    class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        String access;

        String id() throws Exception {
            return json(get("/users/me")).get("id").asString();
        }

        void adopt(HttpResponse<String> response) {
            assertEquals(200, response.statusCode());
            access = json(response).get("accessToken").asString();
        }

        void register(String username) throws Exception {
            var result = post("/auth/register", Map.of("username", username, "password", password));
            assertEquals(201, result.statusCode());
            access = json(result).get("accessToken").asString();
        }

        HttpResponse<String> authorize(String subject, String purpose) throws Exception {
            return callback(state(post("/auth/oauth/test-provider/start", Map.of("purpose", purpose, "returnTo", "/home"))), subject);
        }

        HttpResponse<String> callback(String state, String subject) throws Exception {
            return get("/auth/oauth/test-provider/callback?state=" + state + "&code=" + URLEncoder.encode(subject, java.nio.charset.StandardCharsets.UTF_8));
        }

        HttpResponse<String> bind(String username, String password, String oldId) throws Exception {
            var body = new HashMap<String, Object>();
            body.put("username", username);
            body.put("password", password);
            body.put("replace", oldId != null);
            if (oldId != null) body.put("expectedBindingId", oldId);
            return post("/auth/oauth/pending/bind", body);
        }

        HttpResponse<String> get(String path) throws Exception {
            return request("GET", path, null, false);
        }

        HttpResponse<String> post(String path, Object body) throws Exception {
            return request("POST", path, body, true);
        }

        HttpResponse<String> delete(String path, Object body) throws Exception {
            return request("DELETE", path, body, true);
        }

        HttpResponse<String> request(String method, String path, Object body, boolean csrf) throws Exception {
            var request = HttpRequest.newBuilder(uri(path));
            if (access != null) request.header("Authorization", "Bearer " + access);
            if (csrf) {
                var token = json(get("/auth/csrf"));
                request.header(token.get("headerName").asString(), token.get("token").asString());
            }
            if (body != null) request.header("Content-Type", "application/json");
            request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body)));
            return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
