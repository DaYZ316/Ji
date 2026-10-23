package dev.ji;

import dev.ji.identity.*;
import dev.ji.membership.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import java.net.*;
import java.net.http.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
@Import(AccountFlowTests.TimeConfiguration.class)
class AccountFlowTests extends InfrastructureTestSupport {
    static class MutableClock extends Clock {
        volatile Instant time = Instant.parse("2026-10-23T00:00:00Z");
        public ZoneId getZone() { return ZoneOffset.UTC; }
        public Clock withZone(ZoneId zone) { return this; }
        public Instant instant() { return time; }
    }
    @TestConfiguration static class TimeConfiguration {
        @Bean @Primary MutableClock testClock() { return new MutableClock(); }
    }
    @Autowired MutableClock clock;
    @Autowired UserRepository users;
    @Autowired SessionRepository sessions;
    @Autowired SubscriptionRepository subscriptions;
    @Autowired MembershipService membership;
    @Autowired TokenService tokens;
    final String password = "test-password-12345";
    @BeforeEach void time() { clock.time = Instant.parse("2026-10-23T00:00:00Z"); }
    class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        String access;
        String csrf;
        String header;
        HttpResponse<String> request(String method, String path, Object body, boolean csrfRequired) throws Exception {
            if (csrfRequired) {
                var init = http.send(HttpRequest.newBuilder(uri("/auth/csrf")).GET().build(), HttpResponse.BodyHandlers.ofString());
                csrf = json(init).get("token").asString(); header = json(init).get("headerName").asString();
            }
            var request = HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(15));
            if (access != null) request.header("Authorization", "Bearer " + access);
            if (csrfRequired) request.header(header, csrf);
            request.header("Content-Type", "application/json");
            request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body)));
            return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
        HttpResponse<String> post(String path, Object body) throws Exception { return request("POST", path, body, true); }
        HttpResponse<String> register(String name) throws Exception {
            var response = post("/auth/register", Map.of("username", name, "password", password));
            assertEquals(201, response.statusCode()); access = json(response).get("accessToken").asString(); return response;
        }
        String refresh() { return cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals("ji_refresh")).findFirst().orElseThrow().getValue(); }
        UUID id() throws Exception { return UUID.fromString(json(request("GET", "/users/me", null, false)).get("id").asString()); }
    }
    URI uri(String path) { return URI.create("http://127.0.0.1:" + port + "/api/v1" + path); }
    String name() { return "u_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20); }
    @Test void registrationValidationIsolationAndStorage() throws Exception {
        var a = new Browser(); String name = name(); var response = a.register(name);
        assertTrue(response.headers().firstValue("Cache-Control").orElseThrow().contains("no-store"));
        String cookie = response.headers().allValues("Set-Cookie").stream().filter(c -> c.startsWith("ji_refresh=")).findFirst().orElseThrow();
        assertTrue(cookie.contains("HttpOnly")); assertTrue(cookie.contains("SameSite=Lax")); assertTrue(cookie.contains("Path=/api/v1/auth")); assertFalse(cookie.contains("Domain="));
        var account = users.findById(a.id()).orElseThrow();
        assertTrue(account.passwordHash.startsWith("{pbkdf2-v5_8}")); assertFalse(account.passwordHash.contains(password));
        assertTrue(sessions.findByUserIdAndRevokedAtIsNull(account.id).stream().allMatch(s -> s.refreshHash.equals(tokens.hash(a.refresh()))));
        assertEquals(409, new Browser().post("/auth/register", Map.of("username", name.toUpperCase(Locale.ROOT), "password", password)).statusCode());
        assertEquals(400, a.post("/auth/register", Map.of("username", "bad-name", "password", "short")).statusCode());
        var b = new Browser(); b.register(name()); assertNotEquals(a.id(), b.id());
        b.access = b.access + "tampered";
        assertEquals(401, b.request("GET", "/users/me", null, false).statusCode());
        assertEquals("FREE", json(a.request("GET", "/membership/me", null, false)).get("tier").asString());
        assertEquals(401, new Browser().request("GET", "/users/me", null, false).statusCode());
        assertEquals(403, new Browser().request("POST", "/auth/login", Map.of("username", name, "password", password), false).statusCode());
        assertEquals(403, a.post("/membership/grant", Map.of("tier", "PREMIUM")).statusCode());
    }
    @Test void loginLockoutAndCaseInsensitiveLogin() throws Exception {
        var b = new Browser(); String name = name(); b.register(name); b.post("/auth/logout", null); b.access = null;
        for (int i = 0; i < 5; i++) assertEquals(401, b.post("/auth/login", Map.of("username", name, "password", "wrong-password-123")).statusCode());
        assertEquals(5, users.findById(users.findAll().stream().filter(u -> u.username.equals(name)).findFirst().orElseThrow().id).orElseThrow().failedAttempts);
        assertEquals(401, b.post("/auth/login", Map.of("username", name, "password", password)).statusCode());
        clock.time = clock.time.plusSeconds(901);
        assertEquals(200, b.post("/auth/login", Map.of("username", name.toUpperCase(Locale.ROOT), "password", password)).statusCode());
    }
    @Test void refreshRotationConcurrentReuseAndAbsoluteExpiry() throws Exception {
        var b = new Browser(); b.register(name()); var old = b.refresh();
        var csrfResponse = b.request("GET", "/auth/csrf", null, false);
        b.csrf = json(csrfResponse).get("token").asString(); b.header = json(csrfResponse).get("headerName").asString();
        var copiedCookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        b.cookies.getCookieStore().getCookies().forEach(c -> copiedCookies.getCookieStore().add(uri("/auth/refresh"), (HttpCookie)c.clone()));
        var request = HttpRequest.newBuilder(uri("/auth/refresh")).header(b.header, b.csrf).POST(HttpRequest.BodyPublishers.noBody()).build();
        var raw = HttpClient.newBuilder().cookieHandler(copiedCookies).build();
        var first = raw.sendAsync(request, HttpResponse.BodyHandlers.ofString());
        var second = raw.sendAsync(request, HttpResponse.BodyHandlers.ofString());
        var r1 = first.get(); var r2 = second.get();
        assertEquals(List.of(200, 409), java.util.stream.Stream.of(r1.statusCode(), r2.statusCode()).sorted().toList(), "Concurrent refresh responses");
        var denied = r1.statusCode() == 409 ? r1 : r2;
        assertTrue(denied.headers().allValues("Set-Cookie").isEmpty());
        assertEquals("REFRESH_SUPERSEDED", json(denied).get("code").asString());
        var success = r1.statusCode() == 200 ? r1 : r2;
        String next = copiedCookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals("ji_refresh")).findFirst().orElseThrow().getValue();
        assertNotEquals(old, next);
        assertTrue(sessions.findAll().stream().filter(s -> s.refreshHash.equals(tokens.hash(next))).noneMatch(s -> s.revokedAt != null));
        var expiredAccess = b.request("GET", "/users/me", null, false); assertEquals(200, expiredAccess.statusCode());
        clock.time = clock.time.plusSeconds(900);
        assertEquals(401, b.request("GET", "/users/me", null, false).statusCode());
        var currentRequest = HttpRequest.newBuilder(uri("/auth/refresh")).header(b.header,b.csrf).POST(HttpRequest.BodyPublishers.noBody()).build();
        assertEquals(200, raw.send(currentRequest, HttpResponse.BodyHandlers.ofString()).statusCode());
        clock.time = clock.time.plus(Duration.ofDays(30));
        assertEquals(401, raw.send(currentRequest, HttpResponse.BodyHandlers.ofString()).statusCode());
    }
    @Test void logoutAndPasswordChangeImmediatelyRevokeAllSessions() throws Exception {
        String name = name(); var a = new Browser(); a.register(name); var b = new Browser();
        var login = b.post("/auth/login", Map.of("username",name,"password",password)); b.access = json(login).get("accessToken").asString();
        assertEquals(400, a.post("/auth/change-password", Map.of("currentPassword","incorrect","newPassword","next-password-123")).statusCode());
        assertEquals(204, a.post("/auth/change-password", Map.of("currentPassword",password,"newPassword","next-password-123")).statusCode());
        assertEquals(401, a.request("GET", "/users/me", null, false).statusCode());
        assertEquals(401, b.request("GET", "/users/me", null, false).statusCode());
        assertEquals(401, b.post("/auth/refresh", null).statusCode());
        assertEquals(401, a.post("/auth/login", Map.of("username",name,"password",password)).statusCode());
        var login2 = a.post("/auth/login", Map.of("username",name,"password","next-password-123"));
        assertEquals(200, login2.statusCode()); a.access = json(login2).get("accessToken").asString();
        assertEquals(204, a.post("/auth/logout", null).statusCode());
        assertEquals(401, a.request("GET", "/users/me", null, false).statusCode());
        assertEquals(204, a.post("/auth/logout", null).statusCode());
    }
    @Test void membershipBoundariesRevocationAndHistory() throws Exception {
        var b = new Browser(); b.register(name()); UUID id = b.id(); Instant start = clock.instant().plusSeconds(60), end = start.plusSeconds(60);
        membership.grant(id, MembershipTier.PREMIUM, start, end, "测试开通");
        assertEquals("SCHEDULED", membership.current(id).status()); assertFalse(membership.hasAtLeast(id, MembershipTier.MEMBER));
        clock.time = start;
        assertTrue(membership.hasAtLeast(id, MembershipTier.MEMBER)); assertTrue(membership.hasAtLeast(id, MembershipTier.PREMIUM));
        clock.time = end;
        assertEquals(MembershipTier.FREE, membership.current(id).tier()); assertEquals("EXPIRED", membership.current(id).status());
        membership.grant(id, MembershipTier.MEMBER, end, null, "测试变更");
        assertFalse(membership.hasAtLeast(id, MembershipTier.PREMIUM)); assertTrue(membership.hasAtLeast(id, MembershipTier.MEMBER));
        assertEquals(2, subscriptions.findAll().stream().filter(s -> s.userId.equals(id)).count());
        membership.revoke(id, "测试撤销"); assertEquals("REVOKED", membership.current(id).status());
        assertThrows(ApiProblem.class, () -> membership.require(id, MembershipTier.MEMBER));
        assertThrows(ApiProblem.class, () -> membership.grant(id, MembershipTier.MEMBER, end, end, "无效时间"));
    }
    @Test void concurrentMembershipChangesPreserveOneCurrentRecord() throws Exception {
        var b = new Browser(); b.register(name()); UUID id = b.id();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var one = pool.submit(() -> membership.grant(id, MembershipTier.MEMBER, clock.instant(), null, "并发一"));
            var two = pool.submit(() -> membership.grant(id, MembershipTier.PREMIUM, clock.instant(), null, "并发二"));
            one.get(); two.get();
        }
        assertEquals(1, subscriptions.findAll().stream().filter(s -> s.userId.equals(id) && s.revokedAt == null).count());
        assertEquals(2, subscriptions.findAll().stream().filter(s -> s.userId.equals(id)).count());
    }
}
