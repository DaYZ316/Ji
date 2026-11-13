package io.github.dayz316.ji.acceptance;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserManagement;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.entity.UserStatusChange;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserStatusChangeMapper;
import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.identity.internal.service.UserProfileService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class UserModuleTests extends InfrastructureTestSupport {
    static final String PASSWORD = "test-password-12345";
    @Autowired
    UserMapper users;
    @Autowired
    SessionMapper sessions;
    @Autowired
    UserStatusChangeMapper changes;
    @Autowired
    UserManagement management;
    @Autowired
    IdentityAdministration administration;
    @Autowired
    IdentityService identity;
    @Autowired
    UserProfileService profiles;
    @Autowired
    MembershipService membership;
    @Autowired
    PlatformTransactionManager transactions;
    @Autowired
    jakarta.validation.Validator validator;

    @Test
    void onboardingSurvivesLoginAndCannotSkipOrOverwriteCompleted() throws Exception {
        var user = new Browser();
        user.register();
        assertEquals("IDENTITY", json(user.send("GET", "/users/me", null, false)).get("onboardingStep").asString());
        assertEquals(409, user.send("POST", "/users/me/onboarding/skip", null, true).statusCode());
        assertEquals(409, user.send("PUT", "/users/me/onboarding/body", Map.of(), true).statusCode());
        assertEquals(400, user.send("PUT", "/users/me/onboarding/identity", Map.of("nickname", "  "), true).statusCode());
        assertEquals(403, user.send("PUT", "/users/me/onboarding/identity", Map.of("nickname", "昵称"), false).statusCode());
        var identitySaved = user.send("PUT", "/users/me/onboarding/identity", Map.of("nickname", "昵称", "email", "test@example.com"), true);
        assertEquals(200, identitySaved.statusCode(), identitySaved.body());
        assertEquals("BODY", json(identitySaved).get("onboardingStep").asString());
        var resumed = new Browser();
        resumed.login(user.username);
        assertEquals("BODY", json(resumed.send("GET", "/users/me", null, false)).get("onboardingStep").asString());
        var completed = resumed.send("PUT", "/users/me/onboarding/body", Map.of("heightCm", 175), true);
        assertEquals(200, completed.statusCode(), completed.body());
        assertEquals("COMPLETED", json(completed).get("onboardingStep").asString());
        var duplicate = user.send("PUT", "/users/me/onboarding/identity", Map.of("nickname", "旧页面"), true);
        assertEquals("昵称", json(duplicate).get("nickname").asString());
        assertEquals(175, json(duplicate).get("heightCm").asInt());
        assertEquals("COMPLETED", json(resumed.send("POST", "/users/me/onboarding/skip", null, true)).get("onboardingStep").asString());
        resumed.login(user.username);
        assertEquals("COMPLETED", json(resumed.send("GET", "/users/me", null, false)).get("onboardingStep").asString());
    }

    @Test
    void onboardingSkipKeepsProfileAndProfileChangesDoNotAdvanceProgress() throws Exception {
        var user = new Browser();
        user.register();
        user.send("PUT", "/users/me/profile", Map.of("nickname", "资料"), true);
        assertEquals("IDENTITY", json(user.send("GET", "/users/me/profile", null, false)).get("onboardingStep").asString());
        user.send("PUT", "/users/me/onboarding/identity", Map.of("nickname", "昵称"), true);
        var skipped = user.send("POST", "/users/me/onboarding/skip", null, true);
        assertEquals("COMPLETED", json(skipped).get("onboardingStep").asString());
        assertEquals("昵称", json(skipped).get("nickname").asString());
    }

    @Test
    void onboardingProfileAndProgressRollBackTogether() throws Exception {
        var user = new Browser();
        user.register();
        assertThrows(IllegalStateException.class, () -> new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            profiles.onboarding(user.id, "identity", Map.of("nickname", "回滚"), validator, jsonMapper);
            throw new IllegalStateException("force rollback");
        }));
        var result = json(user.send("GET", "/users/me/profile", null, false));
        assertEquals("IDENTITY", result.get("onboardingStep").asString());
        assertTrue(result.get("nickname").isNull());
    }

    @Test
    void trainingPreferencesPersistPatchClearAndStayOwnerScoped() throws Exception {
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();
        var saved = a.send("PUT", "/users/me/profile", Map.of("trainingGoal", "  增肌  ",
            "trainingExperience", "SOME", "trainingLocation", "家里", "trainingLimitations", "避免跳跃"), true);
        assertEquals(200, saved.statusCode(), saved.body());
        assertEquals("增肌", json(saved).get("trainingGoal").asString());
        assertEquals("家里", profiles.trainingProfile(a.id).trainingLocation());
        var patched = a.send("PATCH", "/users/me/profile", Map.of("nickname", "资料不丢失"), true);
        assertEquals("SOME", json(patched).get("trainingExperience").asString());
        assertEquals("避免跳跃", json(patched).get("trainingLimitations").asString());
        assertTrue(json(b.send("GET", "/users/me/profile", null, false)).get("trainingGoal").isNull());
        assertEquals(400, a.send("PATCH", "/users/me/profile", Map.of("trainingExperience", "EXPERT"), true).statusCode());
        assertEquals(400, a.send("PATCH", "/users/me/profile", Map.of("trainingGoal", "字".repeat(201)), true).statusCode());
        assertEquals(400, a.send("PATCH", "/users/me/profile", Map.of("trainingLocation", "字".repeat(201)), true).statusCode());
        assertEquals(400, a.send("PATCH", "/users/me/profile", Map.of("trainingLimitations", "字".repeat(501)), true).statusCode());
        var cleared = a.send("PATCH", "/users/me/profile", java.util.Collections.singletonMap("trainingLimitations", null), true);
        assertTrue(json(cleared).get("trainingLimitations").isNull());
        assertEquals("家里", json(cleared).get("trainingLocation").asString());
        assertNull(profiles.trainingProfile(a.id).trainingLimitations());
    }

    @Test
    void ownProfileNullsValidationIsolationAndLegacyCsrfCookie() throws Exception {
        var a = new Browser();
        var b = new Browser();
        a.register();
        b.register();
        a.cookies.put(uri("/auth/csrf"), Map.of("Set-Cookie", java.util.List.of(
            "XSRF-TOKEN=obsolete-token; Path=/api/v1/auth; HttpOnly; SameSite=Lax")));
        var csrf = a.send("GET", "/auth/csrf", null, false);
        assertTrue(csrf.headers().allValues("Set-Cookie").stream().anyMatch(v -> v.startsWith("XSRF-TOKEN=") && v.contains("Max-Age=0")));
        var cookie = a.cookies.getCookieStore().getCookies().stream().filter(v -> v.getName().equals("ji_csrf")).findFirst().orElseThrow();
        assertEquals("/api/v1", cookie.getPath());
        assertTrue(cookie.isHttpOnly());
        assertFalse(a.cookies.getCookieStore().getCookies().stream().anyMatch(v -> v.getName().equals("XSRF-TOKEN")));
        var initial = a.send("GET", "/users/me/profile", null, false);
        assertEquals(200, initial.statusCode());
        assertTrue(json(initial).get("heightCm").isNull());
        assertEquals(403, a.send("PUT", "/users/me/profile", Map.of("nickname", "blocked"), false).statusCode());
        var saved = a.send("PUT", "/users/me/profile", Map.of("nickname", "  训练者  ", "gender", "OTHER", "birthDate", "1995-05-06", "heightCm", 180.5, "weightKg", 72.25), true);
        assertEquals(200, saved.statusCode(), saved.body());
        assertEquals("训练者", json(saved).get("nickname").asString());
        assertEquals("1995-05-06", json(saved).get("birthDate").asString());
        assertEquals("训练者", json(a.send("GET", "/users/me", null, false)).get("nickname").asString());
        assertTrue(json(b.send("GET", "/users/me/profile", null, false)).get("nickname").isNull());
        for (Map<String, Object> body : java.util.List.<Map<String, Object>>of(
            Map.of("heightCm", 300.1), Map.of("heightCm", 180.11), Map.of("weightKg", 0),
            Map.of("weightKg", 60.111), Map.of("birthDate", "9999-01-01"), Map.of("nickname", "a".repeat(33)))) {
            var response = a.send("PUT", "/users/me/profile", body, true);
            assertEquals(400, response.statusCode(), response.body());
            assertTrue(json(response).has("fields"));
        }
        var injected = a.send("PUT", "/users/me/profile", Map.of("role", "ADMIN", "status", "DISABLED", "userId", b.id.toString(), "tier", "PREMIUM"), true);
        assertTrue(injected.statusCode() == 200 || injected.statusCode() == 400);
        assertEquals(UserRole.USER, users.selectById(a.id).role);
        assertEquals(UserStatus.ACTIVE, users.selectById(a.id).status);
        var cleared = a.send("PUT", "/users/me/profile", Map.of("nickname", "   "), true);
        assertEquals(200, cleared.statusCode());
        assertTrue(json(cleared).get("nickname").isNull());
        assertTrue(json(cleared).get("weightKg").isNull());
        assertTrue(json(cleared).get("birthDate").isNull());
        assertTrue(cleared.headers().firstValue("Cache-Control").orElseThrow().contains("no-store"));
    }

    @Test
    void adminAuthorizationStatusRevocationFilteringAndPrivacy() throws Exception {
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        var user = new Browser();
        user.register();
        var second = new Browser();
        second.login(user.username);
        user.send("PUT", "/users/me/profile", Map.of("nickname", "私有资料", "heightCm", 170), true);
        membership.grant(user.id, MembershipTier.MEMBER, Instant.now().minusSeconds(60), null, "测试订阅保留");
        assertEquals(401, new Browser().send("GET", "/admin/users/" + user.id, null, false).statusCode());
        assertEquals(403, user.send("GET", "/admin/users/" + admin.id, null, false).statusCode());
        assertEquals(403, user.status(admin.id, "DISABLED", "越权").statusCode());
        assertEquals(403, admin.status(admin.id, "DISABLED", "管理员保护").statusCode());
        assertEquals(400, admin.status(user.id, "DISABLED", "   ").statusCode());
        assertEquals(400, admin.status(user.id, "INVALID", "无效状态").statusCode());
        assertEquals(404, admin.status(UUID.randomUUID(), "DISABLED", "不存在").statusCode());
        var detail = admin.send("GET", "/admin/users/" + user.id, null, false);
        assertFalse(detail.body().contains("heightCm"));
        assertFalse(detail.body().contains("passwordHash"));
        var disabled = admin.status(user.id, "DISABLED", "  测试停用  ");
        assertEquals(200, disabled.statusCode(), disabled.body());
        assertEquals("DISABLED", json(disabled).get("user").get("status").asString());
        assertEquals(admin.id.toString(), json(disabled).get("user").get("latestStatusChange").get("actorId").asString());
        assertEquals("测试停用", json(disabled).get("user").get("latestStatusChange").get("reason").asString());
        assertEquals("MEMBER", json(disabled).get("membership").get("tier").asString());
        assertEquals(200, admin.status(user.id, "DISABLED", "重复提交").statusCode());
        assertEquals(1, changeCount(user.id));
        assertEquals(401, user.send("GET", "/users/me", null, false).statusCode());
        assertEquals(401, second.send("GET", "/users/me", null, false).statusCode());
        assertEquals(401, second.send("POST", "/auth/refresh", null, true).statusCode());
        var denied = new Browser().send("POST", "/auth/login", Map.of("username", user.username, "password", PASSWORD), true);
        assertEquals("INVALID_CREDENTIALS", json(denied).get("code").asString());
        assertEquals(401, user.send("PUT", "/users/me/profile", Map.of(), true).statusCode());
        assertThrows(ApiProblem.class, () -> administration.promote(user.id));
        var list = admin.send("GET", "/admin/users?status=DISABLED&query=" + user.username, null, false);
        assertEquals(1, json(list).get("totalElements").asInt());
        assertEquals(0, json(admin.send("GET", "/admin/users?status=ACTIVE&query=" + user.username, null, false)).get("totalElements").asInt());
        assertEquals(400, admin.send("GET", "/admin/users?status=INVALID", null, false).statusCode());
        assertEquals(200, admin.status(user.id, "ACTIVE", "恢复使用").statusCode());
        assertEquals(2, changeCount(user.id));
        assertEquals(401, user.send("GET", "/users/me", null, false).statusCode());
        assertEquals(401, second.send("POST", "/auth/refresh", null, true).statusCode());
        user.login(user.username);
        assertEquals(200, user.send("GET", "/users/me", null, false).statusCode());
        assertEquals("MEMBER", membership.current(user.id).tier().name());
    }

    @Test
    void statusAndAuditRollbackTogetherAndTemporaryLoginLockIsIndependent() throws Exception {
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        var user = new Browser();
        user.register();
        assertThrows(IllegalStateException.class, () -> new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            management.changeStatus(admin.id, user.id, UserStatus.DISABLED, "回滚测试");
            throw new IllegalStateException("force rollback");
        }));
        assertEquals(UserStatus.ACTIVE, users.selectById(user.id).status);
        assertEquals(0, changeCount(user.id));
        assertEquals(200, user.send("GET", "/users/me", null, false).statusCode());
        var lockedUntil = Instant.now().plusSeconds(600);
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, user.id)
            .set(UserAccount::getFailedAttempts, 5).set(UserAccount::getLockedUntil, lockedUntil));
        management.changeStatus(admin.id, user.id, UserStatus.DISABLED, "停用");
        management.changeStatus(admin.id, user.id, UserStatus.ACTIVE, "启用");
        assertEquals(5, users.selectById(user.id).failedAttempts);
        assertTrue(users.selectById(user.id).lockedUntil.isAfter(Instant.now()));
        assertThrows(ApiProblem.class, () -> identity.login(user.username, PASSWORD));
    }

    @Test
    void disableSerializesWithLoginRefreshPasswordAndProfileWrites() throws Exception {
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        var user = new Browser();
        user.register();
        var refresh = user.cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals("ji_refresh")).findFirst().orElseThrow().getValue();
        try (var pool = Executors.newFixedThreadPool(5)) {
            var locked = new CountDownLatch(1);
            var release = new CountDownLatch(1);
            var disable = pool.submit(() -> new TransactionTemplate(transactions).executeWithoutResult(tx -> {
                management.changeStatus(admin.id, user.id, UserStatus.DISABLED, "并发停用");
                locked.countDown();
                try {
                    assertTrue(release.await(10, TimeUnit.SECONDS));
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException(e);
                }
            }));
            assertTrue(locked.await(10, TimeUnit.SECONDS));
            var login = pool.submit(() -> assertThrows(ApiProblem.class, () -> identity.login(user.username, PASSWORD)));
            var rotate = pool.submit(() -> assertThrows(ApiProblem.class, () -> identity.refresh(refresh)));
            var password = pool.submit(() -> assertThrows(ApiProblem.class, () -> identity.changePassword(user.id, PASSWORD, "next-password-123")));
            var profile = pool.submit(() -> assertThrows(ApiProblem.class, () -> profiles.save(user.id, "stale", null, null, null, null)));
            release.countDown();
            disable.get(10, TimeUnit.SECONDS);
            login.get(10, TimeUnit.SECONDS);
            rotate.get(10, TimeUnit.SECONDS);
            password.get(10, TimeUnit.SECONDS);
            profile.get(10, TimeUnit.SECONDS);
        }
        assertEquals(0, sessions.selectCount(Wrappers.lambdaQuery(LoginSession.class).eq(LoginSession::getUserId, user.id).isNull(LoginSession::getRevokedAt)));
        assertNull(users.selectById(user.id).nickname);
    }

    long changeCount(UUID user) {
        return changes.selectCount(Wrappers.lambdaQuery(UserStatusChange.class).eq(UserStatusChange::getUserId, user));
    }

    URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + "/api/v1" + path);
    }

    class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        String access;
        String username;
        UUID id;

        void register() throws Exception {
            username = "u_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
            var response = send("POST", "/auth/register", Map.of("username", username, "password", PASSWORD), true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
            id = UUID.fromString(json(send("GET", "/users/me", null, false)).get("id").asString());
        }

        void login(String name) throws Exception {
            var response = send("POST", "/auth/login", Map.of("username", name, "password", PASSWORD), true);
            assertEquals(200, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
        }

        HttpResponse<String> status(UUID target, String state, String reason) throws Exception {
            return send("PUT", "/admin/users/" + target + "/status", Map.of("status", state, "reason", reason), true);
        }

        HttpResponse<String> send(String method, String path, Object body, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(15)).header("Accept-Language", "zh-CN");
            if (access != null) builder.header("Authorization", "Bearer " + access);
            if (csrf) {
                var token = json(send("GET", "/auth/csrf", null, false));
                builder.header(token.get("headerName").asString(), token.get("token").asString());
            }
            if (body != null) builder.header("Content-Type", "application/json");
            return http.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
