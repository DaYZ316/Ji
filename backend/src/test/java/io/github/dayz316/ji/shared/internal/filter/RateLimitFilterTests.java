package io.github.dayz316.ji.shared.internal.filter;

import io.github.dayz316.ji.shared.api.ProblemResponses;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties.BodyLimit;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties.RateLimit;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties.Rule;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.support.ResourceBundleMessageSource;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.json.ProblemDetailJacksonMixin;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class RateLimitFilterTests {
    private static final JsonMapper MAPPER = JsonMapper.builder()
        .addMixIn(ProblemDetail.class, ProblemDetailJacksonMixin.class)
        .build();

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void rateLimitsRegistrationReturnsLocalizedProblemDetailAndResetsAfterWindow() throws Exception {
        var clock = new MutableClock(Instant.parse("2026-12-03T00:00:00Z"));
        var filter = new RateLimitFilter(properties(0, 1000, 2, 5, 5, 5, 5), problemResponses(), clock);

        for (int i = 0; i < 2; i++) {
            var response = invoke(filter, "POST", "/api/v1/auth/register", "198.51.100.1", null, "zh-CN");
            assertEquals(200, response.getStatus());
        }

        var blockedZh = invoke(filter, "POST", "/api/v1/auth/register", "198.51.100.1", null, "zh-CN");
        assertEquals(429, blockedZh.getStatus());
        assertEquals("no-store", blockedZh.getHeader("Cache-Control"));
        assertTrue(Integer.parseInt(blockedZh.getHeader("Retry-After")) >= 1);
        JsonNode zhBody = MAPPER.readTree(blockedZh.getContentAsString(StandardCharsets.UTF_8));
        assertEquals("RATE_LIMITED", zhBody.get("code").asString());
        assertTrue(zhBody.get("detail").asString().contains("频繁"));

        var blockedEn = invoke(filter, "POST", "/api/v1/auth/register", "198.51.100.1", null, "en-US");
        assertEquals(429, blockedEn.getStatus());
        JsonNode enBody = MAPPER.readTree(blockedEn.getContentAsString(StandardCharsets.UTF_8));
        assertEquals("RATE_LIMITED", enBody.get("code").asString());
        assertTrue(enBody.get("detail").asString().toLowerCase(Locale.ROOT).contains("too many"));

        clock.advance(Duration.ofMinutes(10));
        var recovered = invoke(filter, "POST", "/api/v1/auth/register", "198.51.100.1", null, "zh-CN");
        assertEquals(200, recovered.getStatus());
    }

    @Test
    void forwardedForCannotBeSpoofedFromTheLeft() throws Exception {
        var clock = new MutableClock(Instant.parse("2026-12-03T00:00:00Z"));
        var untrusted = new RateLimitFilter(properties(0, 1000, 1, 5, 5, 5, 5), problemResponses(), clock);

        assertEquals(200, invoke(untrusted, "POST", "/api/v1/auth/register", "10.0.0.1", "203.0.113.10", "zh-CN").getStatus());
        assertEquals(429, invoke(untrusted, "POST", "/api/v1/auth/register", "10.0.0.1", "203.0.113.11", "zh-CN").getStatus());

        var trustedSingleHop = new RateLimitFilter(properties(1, 1000, 1, 5, 5, 5, 5), problemResponses(), clock);
        assertEquals(200, invoke(trustedSingleHop, "POST", "/api/v1/auth/register", "10.0.0.2", "1.1.1.1, 198.51.100.9", "zh-CN").getStatus());
        assertEquals(429, invoke(trustedSingleHop, "POST", "/api/v1/auth/register", "10.0.0.2", "2.2.2.2, 198.51.100.9", "zh-CN").getStatus());
        assertEquals(200, invoke(trustedSingleHop, "POST", "/api/v1/auth/register", "10.0.0.2", "198.51.100.10", "zh-CN").getStatus());
    }

    @Test
    void aiWritesIsolateAuthenticatedUsersAndBypassControlEndpoints() throws Exception {
        var clock = new MutableClock(Instant.parse("2026-12-03T00:00:00Z"));
        var filter = new RateLimitFilter(properties(0, 1000, 5, 5, 5, 5, 1), problemResponses(), clock);
        UUID userA = UUID.randomUUID();
        UUID userB = UUID.randomUUID();

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(userA, null, List.of()));
        assertEquals(200, invoke(filter, "POST", "/api/v1/ai/tasks", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(429, invoke(filter, "POST", "/api/v1/ai/tasks", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(200, invoke(filter, "POST", "/api/v1/ai/tasks/123/stop", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(200, invoke(filter, "PUT", "/api/v1/ai/notifications/123/read", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(200, invoke(filter, "PUT", "/api/v1/ai/tasks/1/entries/2/feedback", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(200, invoke(filter, "GET", "/api/v1/ai/tasks", "198.51.100.5", null, "zh-CN").getStatus());

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(userB, null, List.of()));
        assertEquals(200, invoke(filter, "POST", "/api/v1/ai/tasks", "198.51.100.5", null, "zh-CN").getStatus());
    }

    @Test
    void rateLimitsAvatarWritesPerAuthenticatedUser() throws Exception {
        var clock = new MutableClock(Instant.parse("2026-12-03T00:00:00Z"));
        var props = new SecurityHardeningProperties(
            new RateLimit(
                true, 0, 1000,
                new Rule(5, Duration.ofMinutes(10)),
                new Rule(5, Duration.ofMinutes(5)),
                new Rule(5, Duration.ofMinutes(5)),
                new Rule(5, Duration.ofMinutes(1)),
                new Rule(5, Duration.ofMinutes(1)),
                new Rule(2, Duration.ofMinutes(5)),
                null, null, null
            ),
            BodyLimit.defaults()
        );
        var filter = new RateLimitFilter(props, problemResponses(), clock);
        UUID userA = UUID.randomUUID();
        UUID userB = UUID.randomUUID();

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(userA, null, List.of()));
        assertEquals(200, invoke(filter, "POST", "/api/v1/users/me/avatar", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(200, invoke(filter, "DELETE", "/api/v1/users/me/avatar", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(429, invoke(filter, "POST", "/api/v1/users/me/avatar", "198.51.100.5", null, "zh-CN").getStatus());

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(userB, null, List.of()));
        assertEquals(200, invoke(filter, "POST", "/api/v1/users/me/avatar", "198.51.100.5", null, "zh-CN").getStatus());
    }

    @Test
    void rateLimitsAccountExportDeleteAndMembershipRedeemPerUser() throws Exception {
        var clock = new MutableClock(Instant.parse("2026-12-03T00:00:00Z"));
        var props = new SecurityHardeningProperties(
            new RateLimit(
                true, 0, 1000,
                new Rule(5, Duration.ofMinutes(10)),
                new Rule(5, Duration.ofMinutes(5)),
                new Rule(5, Duration.ofMinutes(5)),
                new Rule(5, Duration.ofMinutes(1)),
                new Rule(5, Duration.ofMinutes(1)),
                new Rule(5, Duration.ofMinutes(5)),
                new Rule(1, Duration.ofMinutes(5)),
                new Rule(1, Duration.ofMinutes(15)),
                new Rule(1, Duration.ofMinutes(15))
            ),
            BodyLimit.defaults()
        );
        var filter = new RateLimitFilter(props, problemResponses(), clock);
        UUID userId = UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(userId, null, List.of()));

        assertEquals(200, invoke(filter, "GET", "/api/v1/users/me/export", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(429, invoke(filter, "GET", "/api/v1/users/me/export", "198.51.100.5", null, "zh-CN").getStatus());

        assertEquals(200, invoke(filter, "DELETE", "/api/v1/users/me", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(429, invoke(filter, "DELETE", "/api/v1/users/me", "198.51.100.5", null, "zh-CN").getStatus());

        assertEquals(200, invoke(filter, "POST", "/api/v1/membership/redeem", "198.51.100.5", null, "zh-CN").getStatus());
        assertEquals(429, invoke(filter, "POST", "/api/v1/membership/redeem", "198.51.100.5", null, "zh-CN").getStatus());
    }

    @Test
    void enforcesMaxKeysCapAndReclaimsExpiredWindows() throws Exception {
        var clock = new MutableClock(Instant.parse("2026-12-03T00:00:00Z"));
        var filter = new RateLimitFilter(properties(0, 100, 5, 5, 5, 5, 5), problemResponses(), clock);

        for (int i = 0; i < 100; i++) {
            assertEquals(200, invoke(filter, "POST", "/api/v1/auth/login", "192.0.2." + i, null, "zh-CN").getStatus());
        }
        assertEquals(429, invoke(filter, "POST", "/api/v1/auth/login", "198.51.100.200", null, "zh-CN").getStatus());

        clock.advance(Duration.ofMinutes(5));
        assertEquals(200, invoke(filter, "POST", "/api/v1/auth/login", "198.51.100.200", null, "zh-CN").getStatus());
    }

    private static MockHttpServletResponse invoke(RateLimitFilter filter, String method, String path,
                                                String remoteAddr, String forwardedFor, String language) throws Exception {
        var request = new MockHttpServletRequest(method, path);
        request.setRemoteAddr(remoteAddr);
        if (forwardedFor != null) {
            request.addHeader("X-Forwarded-For", forwardedFor);
        }
        if (language != null) {
            request.addHeader("Accept-Language", language);
        }
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response;
    }

    private static SecurityHardeningProperties properties(int trustProxyHops, int maxKeys,
                                                          int registerMax, int loginMax,
                                                          int oauthMax, int refreshMax, int aiWriteMax) {
        return new SecurityHardeningProperties(
            new RateLimit(
                true,
                trustProxyHops,
                maxKeys,
                new Rule(registerMax, Duration.ofMinutes(10)),
                new Rule(loginMax, Duration.ofMinutes(5)),
                new Rule(oauthMax, Duration.ofMinutes(5)),
                new Rule(refreshMax, Duration.ofMinutes(1)),
                new Rule(aiWriteMax, Duration.ofMinutes(1)),
                new Rule(10, Duration.ofMinutes(5)),
                null, null, null
            ),
            BodyLimit.defaults()
        );
    }

    private static ProblemResponses problemResponses() {
        var messages = new ResourceBundleMessageSource();
        messages.setBasename("messages");
        messages.setDefaultEncoding("UTF-8");
        messages.setFallbackToSystemLocale(false);
        var locales = new AcceptHeaderLocaleResolver();
        locales.setSupportedLocales(List.of(Locale.SIMPLIFIED_CHINESE, Locale.CHINESE, Locale.ENGLISH));
        locales.setDefaultLocale(Locale.SIMPLIFIED_CHINESE);
        return new ProblemResponses(messages, locales, MAPPER);
    }

    private static final class MutableClock extends Clock {
        private Instant instant;

        MutableClock(Instant instant) {
            this.instant = instant;
        }

        void advance(Duration duration) {
            this.instant = this.instant.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return instant;
        }
    }
}
