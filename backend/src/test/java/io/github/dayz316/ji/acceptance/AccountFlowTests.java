package io.github.dayz316.ji.acceptance;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.mapper.SubscriptionMapper;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.*;
import java.util.*;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
@Import(AccountFlowTests.TimeConfiguration.class)
class AccountFlowTests extends InfrastructureTestSupport {
    final String password = "test-password-12345";
    @Autowired
    MutableClock clock;
    @Autowired
    UserMapper users;
    @Autowired
    SessionMapper sessions;
    @Autowired
    SubscriptionMapper subscriptions;
    @Autowired
    MembershipService membership;
    @Autowired
    TokenService tokens;
    @Autowired
    IdentityAdministration administration;
    @Autowired
    IdentityService identity;

    @BeforeEach
    void time() {
        clock.time = Instant.parse("2026-10-23T00:00:00Z");
    }

    URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + "/api/v1" + path);
    }

    String name() {
        return "u_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
    }

    @Test
    void registrationValidationIsolationAndStorage() throws Exception {
        var a = new Browser();
        String name = name();
        var response = a.register(name);
        assertTrue(response.headers().firstValue("Cache-Control").orElseThrow().contains("no-store"));
        String cookie = response.headers().allValues("Set-Cookie").stream().filter(c -> c.startsWith("ji_refresh=")).findFirst().orElseThrow();
        assertTrue(cookie.contains("HttpOnly"));
        assertTrue(cookie.contains("SameSite=Lax"));
        assertTrue(cookie.contains("Path=/api/v1/auth"));
        assertFalse(cookie.contains("Domain="));
        var account = Objects.requireNonNull(users.selectById(a.id()));
        assertTrue(account.passwordHash.startsWith("{pbkdf2-v5_8}"));
        assertFalse(account.passwordHash.contains(password));
        assertTrue(sessions.selectList(Wrappers.lambdaQuery(LoginSession.class).eq(LoginSession::getUserId, account.id).isNull(LoginSession::getRevokedAt)).stream().allMatch(s -> s.refreshHash.equals(tokens.hash(a.refresh()))));
        assertEquals(409, new Browser().post("/auth/register", Map.of("username", name.toUpperCase(Locale.ROOT), "password", password)).statusCode());
        assertEquals(400, a.post("/auth/register", Map.of("username", "bad-name", "password", "short")).statusCode());
        var b = new Browser();
        b.register(name());
        assertNotEquals(a.id(), b.id());
        b.access = b.access + "tampered";
        assertEquals(401, b.request("GET", "/users/me", null, false).statusCode());
        assertEquals("FREE", json(a.request("GET", "/membership/me", null, false)).get("tier").asString());
        assertEquals(401, new Browser().request("GET", "/users/me", null, false).statusCode());
        assertEquals(403, new Browser().request("POST", "/auth/login", Map.of("username", name, "password", password), false).statusCode());
        assertEquals(403, a.post("/membership/grant", Map.of("tier", "PREMIUM")).statusCode());
    }

    @Test
    void credentialLengthBoundariesWorkThroughHttpAndStorage() throws Exception {
        var b = new Browser();
        String shortName = UUID.randomUUID().toString().replace("-", "").substring(0, 6);
        for (String invalidName : List.of("a".repeat(5), "a".repeat(33)))
            assertEquals(400, b.post("/auth/register", Map.of("username", invalidName, "password", "p".repeat(8))).statusCode());
        for (int length : new int[]{7, 65})
            assertEquals(400, b.post("/auth/register", Map.of("username", shortName, "password", "p".repeat(length))).statusCode());
        var registered = b.post("/auth/register", Map.of("username", shortName, "password", "p".repeat(8)));
        assertEquals(201, registered.statusCode());
        b.access = json(registered).get("accessToken").asString();
        for (int length : new int[]{7, 65})
            assertEquals(400, b.post("/auth/change-password", Map.of("currentPassword", "p".repeat(8), "newPassword", "p".repeat(length))).statusCode());
        assertEquals(204, b.post("/auth/change-password", Map.of("currentPassword", "p".repeat(8), "newPassword", "p".repeat(64))).statusCode());
        b.access = null;
        assertEquals(200, b.post("/auth/login", Map.of("username", shortName, "password", "p".repeat(64))).statusCode());
        var longAccount = new Browser();
        String longName = UUID.randomUUID().toString().replace("-", "");
        var longRegistered = longAccount.post("/auth/register", Map.of("username", longName, "password", "p".repeat(64)));
        assertEquals(201, longRegistered.statusCode());
        assertEquals(200, longAccount.post("/auth/login", Map.of("username", longName, "password", "p".repeat(64))).statusCode());
    }

    @Test
    void legacyLongCredentialsCanStillLoginAndChangePassword() throws Exception {
        String legacyName = UUID.randomUUID().toString().replace("-", "");
        identity.register(legacyName, "p".repeat(128));
        var b = new Browser();
        var login = b.post("/auth/login", Map.of("username", legacyName, "password", "p".repeat(128)));
        assertEquals(200, login.statusCode());
        b.access = json(login).get("accessToken").asString();
        assertEquals(204, b.post("/auth/change-password", Map.of("currentPassword", "p".repeat(128), "newPassword", "p".repeat(8))).statusCode());
        b.access = null;
        assertEquals(200, b.post("/auth/login", Map.of("username", legacyName, "password", "p".repeat(8))).statusCode());
    }

    @Test
    void loginLockoutAndCaseInsensitiveLogin() throws Exception {
        var b = new Browser();
        String name = name();
        b.register(name);
        b.post("/auth/logout", null);
        b.access = null;
        for (int i = 0; i < 5; i++)
            assertEquals(401, b.post("/auth/login", Map.of("username", name, "password", "wrong-password-123")).statusCode());
        assertEquals(5, users.selectList(null).stream().filter(u -> u.username.equals(name)).findFirst().orElseThrow().failedAttempts);
        assertEquals(401, b.post("/auth/login", Map.of("username", name, "password", password)).statusCode());
        clock.time = clock.time.plusSeconds(901);
        assertEquals(200, b.post("/auth/login", Map.of("username", name.toUpperCase(Locale.ROOT), "password", password)).statusCode());
        var unlocked = users.selectList(null).stream().filter(u -> u.username.equals(name)).findFirst().orElseThrow();
        assertEquals(0, unlocked.failedAttempts);
        assertNull(unlocked.lockedUntil);
    }

    @Test
    void refreshRotationConcurrentReuseAndAbsoluteExpiry() throws Exception {
        var b = new Browser();
        b.register(name());
        var old = b.refresh();
        var csrfResponse = b.request("GET", "/auth/csrf", null, false);
        b.csrf = json(csrfResponse).get("token").asString();
        b.header = json(csrfResponse).get("headerName").asString();
        var copiedCookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        b.cookies.getCookieStore().getCookies().forEach(c -> copiedCookies.getCookieStore().add(uri("/auth/refresh"), (HttpCookie) c.clone()));
        var request = HttpRequest.newBuilder(uri("/auth/refresh")).header(b.header, b.csrf).POST(HttpRequest.BodyPublishers.noBody()).build();
        var raw = HttpClient.newBuilder().cookieHandler(copiedCookies).build();
        var first = raw.sendAsync(request, HttpResponse.BodyHandlers.ofString());
        var second = raw.sendAsync(request, HttpResponse.BodyHandlers.ofString());
        var r1 = first.get();
        var r2 = second.get();
        assertEquals(List.of(200, 409), java.util.stream.Stream.of(r1.statusCode(), r2.statusCode()).sorted().toList(), "Concurrent refresh responses");
        var denied = r1.statusCode() == 409 ? r1 : r2;
        assertTrue(denied.headers().allValues("Set-Cookie").isEmpty());
        assertEquals("REFRESH_SUPERSEDED", json(denied).get("code").asString());
        var success = r1.statusCode() == 200 ? r1 : r2;
        String next = copiedCookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals("ji_refresh")).findFirst().orElseThrow().getValue();
        assertNotEquals(old, next);
        var rotated = sessions.selectList(null).stream().filter(s -> s.refreshHash.equals(tokens.hash(next))).findFirst().orElseThrow();
        assertNull(rotated.revokedAt);
        assertEquals(1, rotated.version);
        var expiredAccess = b.request("GET", "/users/me", null, false);
        assertEquals(200, expiredAccess.statusCode());
        clock.time = clock.time.plusSeconds(900);
        assertEquals(401, b.request("GET", "/users/me", null, false).statusCode());
        var currentRequest = HttpRequest.newBuilder(uri("/auth/refresh")).header(b.header, b.csrf).POST(HttpRequest.BodyPublishers.noBody()).build();
        assertEquals(200, raw.send(currentRequest, HttpResponse.BodyHandlers.ofString()).statusCode());
        clock.time = clock.time.plus(Duration.ofDays(30));
        assertEquals(401, raw.send(currentRequest, HttpResponse.BodyHandlers.ofString()).statusCode());
    }

    @Test
    void logoutAndPasswordChangeImmediatelyRevokeAllSessions() throws Exception {
        String name = name();
        var a = new Browser();
        a.register(name);
        var b = new Browser();
        var login = b.post("/auth/login", Map.of("username", name, "password", password));
        b.access = json(login).get("accessToken").asString();
        assertEquals(400, a.post("/auth/change-password", Map.of("currentPassword", "incorrect", "newPassword", "next-password-123")).statusCode());
        assertEquals(204, a.post("/auth/change-password", Map.of("currentPassword", password, "newPassword", "next-password-123")).statusCode());
        assertEquals(401, a.request("GET", "/users/me", null, false).statusCode());
        assertEquals(401, b.request("GET", "/users/me", null, false).statusCode());
        assertEquals(401, b.post("/auth/refresh", null).statusCode());
        assertEquals(401, a.post("/auth/login", Map.of("username", name, "password", password)).statusCode());
        var login2 = a.post("/auth/login", Map.of("username", name, "password", "next-password-123"));
        assertEquals(200, login2.statusCode());
        a.access = json(login2).get("accessToken").asString();
        assertEquals(204, a.post("/auth/logout", null).statusCode());
        assertEquals(401, a.request("GET", "/users/me", null, false).statusCode());
        assertEquals(204, a.post("/auth/logout", null).statusCode());
    }

    @Test
    void membershipBoundariesRevocationAndHistory() throws Exception {
        var b = new Browser();
        b.register(name());
        UUID id = b.id();
        Instant start = clock.instant().plusSeconds(60), end = start.plusSeconds(60);
        membership.grant(id, MembershipTier.PREMIUM, start, end, "测试开通");
        assertEquals("SCHEDULED", membership.current(id).status().name());
        assertFalse(membership.hasAtLeast(id, MembershipTier.MEMBER));
        clock.time = start;
        assertTrue(membership.hasAtLeast(id, MembershipTier.MEMBER));
        assertTrue(membership.hasAtLeast(id, MembershipTier.PREMIUM));
        clock.time = end;
        assertEquals(MembershipTier.FREE, membership.current(id).tier());
        assertEquals("EXPIRED", membership.current(id).status().name());
        membership.grant(id, MembershipTier.MEMBER, end, null, "测试变更");
        assertFalse(membership.hasAtLeast(id, MembershipTier.PREMIUM));
        assertTrue(membership.hasAtLeast(id, MembershipTier.MEMBER));
        assertEquals(2, subscriptions.selectList(null).stream().filter(s -> s.userId.equals(id)).count());
        membership.revoke(id, "测试撤销");
        assertEquals("REVOKED", membership.current(id).status().name());
        assertThrows(ApiProblem.class, () -> membership.require(id, MembershipTier.MEMBER));
        assertThrows(ApiProblem.class, () -> membership.grant(id, MembershipTier.MEMBER, end, end, "无效时间"));
    }

    @Test
    void concurrentMembershipChangesPreserveOneCurrentRecord() throws Exception {
        var b = new Browser();
        b.register(name());
        UUID id = b.id();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var one = pool.submit(() -> membership.grant(id, MembershipTier.MEMBER, clock.instant(), null, "并发一"));
            var two = pool.submit(() -> membership.grant(id, MembershipTier.PREMIUM, clock.instant(), null, "并发二"));
            one.get();
            two.get();
        }
        assertEquals(1, subscriptions.selectList(null).stream().filter(s -> s.userId.equals(id) && s.revokedAt == null).count());
        assertEquals(2, subscriptions.selectList(null).stream().filter(s -> s.userId.equals(id)).count());
    }

    @Test
    void adminAuthorizationAndLiteralSearchWithCurrentDatabaseRole() throws Exception {
        var a = new Browser();
        String username = name();
        a.register(username);
        var id = a.id();
        assertEquals("USER", json(a.request("GET", "/users/me", null, false)).get("role").asString());
        assertEquals(401, new Browser().request("GET", "/admin/users", null, false).statusCode());
        assertEquals(403, a.request("GET", "/admin/users", null, false).statusCode());
        administration.promote(id); // The already-issued token sees the new database role.
        var response = a.request("GET", "/admin/users?query=" + username.toUpperCase(Locale.ROOT), null, false);
        assertEquals(200, response.statusCode());
        assertEquals(1, json(response).get("totalElements").asInt());
        assertEquals("ADMIN", json(response).get("items").get(0).get("role").asString());
        assertTrue(response.headers().firstValue("Cache-Control").orElseThrow().contains("no-store"));
        assertFalse(response.body().contains("passwordHash"));
        assertFalse(response.body().contains("refresh"));
        assertEquals(0, json(a.request("GET", "/admin/users?query=%25", null, false)).get("totalElements").asInt());
        assertEquals(0, json(a.request("GET", "/admin/users?query=___", null, false)).get("totalElements").asInt());
        var injection = java.net.URLEncoder.encode("' OR 1=1 --", java.nio.charset.StandardCharsets.UTF_8);
        assertEquals(0, json(a.request("GET", "/admin/users?query=" + injection, null, false)).get("totalElements").asInt());
        assertEquals(400, a.request("GET", "/admin/users?page=-1", null, false).statusCode());
        assertEquals(400, a.request("GET", "/admin/users?size=101", null, false).statusCode());
        assertEquals(400, a.request("GET", "/admin/users?size=no", null, false).statusCode());
        var account = Objects.requireNonNull(users.selectById(id));
        account.role = UserRole.USER;
        users.updateById(account);
        assertEquals(403, a.request("GET", "/admin/users", null, false).statusCode());
    }

    @Test
    void adminInitializationAndShortLoginKeepRegistrationPolicy() throws Exception {
        assertThrows(IllegalArgumentException.class, () -> administration.initialize(null));
        UUID id = administration.initialize("init-12");
        var before = Objects.requireNonNull(users.selectById(id));
        assertEquals(UserRole.ADMIN, before.role);
        assertThrows(IllegalStateException.class, () -> administration.initialize("another-password"));
        assertEquals(before.passwordHash, Objects.requireNonNull(users.selectById(id)).passwordHash);
        var b = new Browser();
        var login = b.post("/auth/login", Map.of("username", "ADMIN", "password", "init-12"));
        assertEquals(200, login.statusCode());
        b.access = json(login).get("accessToken").asString();
        assertEquals(400, b.post("/auth/register", Map.of("username", name(), "password", "init-12")).statusCode());
        assertEquals(400, b.post("/auth/change-password", Map.of("currentPassword", "init-12", "newPassword", "short")).statusCode());
        assertEquals(204, b.post("/auth/change-password", Map.of("currentPassword", "init-12", "newPassword", password)).statusCode());
        assertEquals(401, b.request("GET", "/admin/users", null, false).statusCode());
        assertThrows(ApiProblem.class, () -> administration.promote(UUID.randomUUID()));
    }

    @Test
    void adminPaginationMembershipAndRegistrationCannotEscalate() throws Exception {
        var admin = new Browser();
        admin.register(name());
        administration.promote(admin.id());
        String prefix = "list_" + name();
        var ids = new ArrayList<UUID>();
        for (int i = 0; i < 3; i++) {
            var b = new Browser();
            var r = b.post("/auth/register", Map.of("username", prefix + i, "password", password, "role", "ADMIN"));
            if (r.statusCode() == 400) {
                b.register(prefix + i);
            } else {
                assertEquals(201, r.statusCode());
                b.access = json(r).get("accessToken").asString();
            }
            ids.add(b.id());
            assertEquals(UserRole.USER, Objects.requireNonNull(users.selectById(b.id())).role);
        }
        membership.grant(ids.get(0), MembershipTier.PREMIUM, clock.instant(), clock.instant().plusSeconds(60), "分页测试");
        membership.grant(ids.get(1), MembershipTier.MEMBER, clock.instant().plusSeconds(60), null, "未来测试");
        var first = json(admin.request("GET", "/admin/users?query=" + prefix + "&size=2", null, false));
        var next = json(admin.request("GET", "/admin/users?query=" + prefix + "&size=2&page=1", null, false));
        assertEquals(3, first.get("totalElements").asInt());
        assertEquals(2, first.get("totalPages").asInt());
        assertEquals(2, first.get("items").size());
        assertEquals(1, next.get("items").size());
        // PostgreSQL UUID ordering compares unsigned bytes, so compare the canonical strings.
        var actual = new ArrayList<String>();
        first.get("items").forEach(row -> actual.add(row.get("id").asString()));
        next.get("items").forEach(row -> actual.add(row.get("id").asString()));
        assertEquals(ids.stream().map(UUID::toString).sorted(Comparator.reverseOrder()).toList(), actual);
        var all = json(admin.request("GET", "/admin/users?query=" + prefix, null, false));
        for (var row : all.get("items"))
            assertEquals(row.get("id").asString().equals(ids.get(0).toString()) ? "PREMIUM" : "FREE", row.get("tier").asString());
        clock.time = clock.time.plusSeconds(60);
        var boundary = json(admin.request("GET", "/admin/users?query=" + prefix, null, false));
        for (var row : boundary.get("items"))
            assertEquals(row.get("id").asString().equals(ids.get(1).toString()) ? "MEMBER" : "FREE", row.get("tier").asString());
        assertEquals(0, json(admin.request("GET", "/admin/users?query=" + prefix + "&page=100", null, false)).get("items").size());
    }

    @Test
    void adminChangesMembershipTierAndFreeRevokesTheSubscription() throws Exception {
        var admin = new Browser();
        admin.register(name());
        administration.promote(admin.id());
        var target = new Browser();
        target.register(name());
        UUID id = target.id();
        String path = "/admin/users/" + id + "/membership";

        assertEquals(403, target.request("PUT", path, Map.of("tier", "PREMIUM"), true).statusCode());

        var member = admin.request("PUT", path, Map.of("tier", "MEMBER"), true);
        assertEquals(200, member.statusCode());
        assertEquals("MEMBER", json(member).get("membership").get("tier").asString());
        assertEquals("ACTIVE", json(member).get("membership").get("status").asString());
        assertEquals("MEMBER", json(target.request("GET", "/membership/me", null, false)).get("tier").asString());

        var expiresAt = clock.instant().plusSeconds(3600);
        membership.grant(id, MembershipTier.MEMBER, clock.instant(), expiresAt, "带期限的测试会员");
        var premium = admin.request("PUT", path, Map.of("tier", "PREMIUM"), true);
        assertEquals(200, premium.statusCode());
        assertEquals("PREMIUM", json(premium).get("membership").get("tier").asString());
        assertEquals(expiresAt.toString(), json(premium).get("membership").get("expiresAt").asString());

        var direct = admin.request("PUT", path, Map.of("tier", "DIRECT"), true);
        assertEquals(200, direct.statusCode());
        assertEquals("DIRECT", json(direct).get("membership").get("tier").asString());
        assertEquals("ACTIVE", json(direct).get("membership").get("status").asString());
        assertTrue(json(direct).get("membership").get("expiresAt").isNull());

        var free = admin.request("PUT", path, Map.of("tier", "FREE"), true);
        assertEquals(200, free.statusCode());
        assertEquals("FREE", json(free).get("membership").get("tier").asString());
        assertEquals("REVOKED", json(free).get("membership").get("status").asString());
        assertEquals("FREE", json(target.request("GET", "/membership/me", null, false)).get("tier").asString());

        assertEquals(400, admin.request("PUT", path, Map.of("tier", "GOLD"), true).statusCode());
        assertEquals(404, admin.request("PUT", "/admin/users/" + UUID.randomUUID() + "/membership",
            Map.of("tier", "MEMBER"), true).statusCode());
    }

    static class MutableClock extends Clock {
        volatile Instant time = Instant.parse("2026-10-23T00:00:00Z");

        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        public Clock withZone(ZoneId zone) {
            return this;
        }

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

    class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        String access;
        String csrf;
        String header;

        HttpResponse<String> request(String method, String path, Object body, boolean csrfRequired) throws Exception {
            if (csrfRequired) {
                var init = http.send(HttpRequest.newBuilder(uri("/auth/csrf")).GET().build(), HttpResponse.BodyHandlers.ofString());
                csrf = json(init).get("token").asString();
                header = json(init).get("headerName").asString();
            }
            var request = HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(15));
            if (access != null) request.header("Authorization", "Bearer " + access);
            if (csrfRequired) request.header(header, csrf);
            request.header("Content-Type", "application/json");
            request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body)));
            return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }

        HttpResponse<String> post(String path, Object body) throws Exception {
            return request("POST", path, body, true);
        }

        HttpResponse<String> register(String name) throws Exception {
            var response = post("/auth/register", Map.of("username", name, "password", password));
            assertEquals(201, response.statusCode());
            access = json(response).get("accessToken").asString();
            return response;
        }

        String refresh() {
            return cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals("ji_refresh")).findFirst().orElseThrow().getValue();
        }

        UUID id() throws Exception {
            return UUID.fromString(json(request("GET", "/users/me", null, false)).get("id").asString());
        }
    }
}
