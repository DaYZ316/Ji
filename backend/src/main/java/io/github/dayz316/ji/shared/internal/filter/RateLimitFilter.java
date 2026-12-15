package io.github.dayz316.ji.shared.internal.filter;

import io.github.dayz316.ji.shared.api.ProblemResponses;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.jspecify.annotations.NonNull;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bounded in-memory fixed-window rate limiter protecting auth endpoints and AI write operations.
 */
@Component
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@Order(Ordered.LOWEST_PRECEDENCE)
public class RateLimitFilter extends OncePerRequestFilter {
    private static final int MAX_CLIENT_IP_LENGTH = 64;

    private final SecurityHardeningProperties.RateLimit settings;
    private final ProblemResponses problems;
    private final Clock clock;
    private final ConcurrentHashMap<RateKey, WindowCounter> counters = new ConcurrentHashMap<>();

    public RateLimitFilter(SecurityHardeningProperties properties, ProblemResponses problems, Clock clock) {
        this.settings = properties.rateLimit();
        this.problems = problems;
        this.clock = clock;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        if (!settings.enabled()) {
            chain.doFilter(request, response);
            return;
        }
        Match match = match(request);
        if (match == null) {
            chain.doFilter(request, response);
            return;
        }
        long nowMillis = clock.millis();
        long windowMillis = match.rule().window().toMillis();
        long windowIndex = Math.floorDiv(nowMillis, windowMillis);
        long resetAtMillis = (windowIndex + 1L) * windowMillis;
        int retryAfterSeconds = (int) Math.max(1L, (resetAtMillis - nowMillis + 999L) / 1000L);

        RateKey key = new RateKey(match.bucket(), match.subject());
        WindowCounter counter = resolveCounter(key, nowMillis);
        if (counter == null || !counter.tryAcquire(windowIndex, resetAtMillis, match.rule().maxRequests())) {
            problems.write(request, response, 429, "RATE_LIMITED", "problem.rateLimited", retryAfterSeconds);
            return;
        }
        chain.doFilter(request, response);
    }

    private WindowCounter resolveCounter(RateKey key, long nowMillis) {
        WindowCounter existing = counters.get(key);
        if (existing != null) {
            return existing;
        }
        if (counters.size() >= settings.maxKeys()) {
            counters.entrySet().removeIf(entry -> entry.getValue().expiresAtMillis <= nowMillis);
            if (counters.size() >= settings.maxKeys()) {
                return null;
            }
        }
        return counters.computeIfAbsent(key, ignored -> new WindowCounter());
    }

    private Match match(HttpServletRequest request) {
        String method = request.getMethod();
        String path = request.getRequestURI();
        if ("POST".equalsIgnoreCase(method)) {
            if ("/api/v1/auth/register".equals(path) || "/api/v1/auth/oauth/pending/register".equals(path)) {
                return new Match("register", "ip:" + resolveClientIp(request), settings.register());
            }
            if ("/api/v1/auth/login".equals(path) || "/api/v1/auth/oauth/pending/bind".equals(path)) {
                return new Match("login", "ip:" + resolveClientIp(request), settings.login());
            }
            if ("/api/v1/auth/github".equals(path)
                || (path.startsWith("/api/v1/auth/oauth/") && path.endsWith("/start"))) {
                return new Match("oauth_start", "ip:" + resolveClientIp(request), settings.oauthStart());
            }
            if ("/api/v1/auth/refresh".equals(path)) {
                return new Match("refresh", "ip:" + resolveClientIp(request), settings.refresh());
            }
        }
        if ("POST".equalsIgnoreCase(method)
            && ("/api/v1/membership/redeem".equals(path) || "/api/v1/ai/points/redeem".equals(path))) {
            return new Match("membership_redeem", resolveSubject(request), settings.membershipRedeem());
        }
        if (isWriteMethod(method) && path.startsWith("/api/v1/ai/")
            && !path.endsWith("/stop") && !path.endsWith("/read") && !path.endsWith("/feedback")) {
            return new Match("ai_write", resolveSubject(request), settings.aiWrite());
        }
        if (("POST".equalsIgnoreCase(method) || "DELETE".equalsIgnoreCase(method))
            && "/api/v1/users/me/avatar".equals(path)) {
            return new Match("avatar_write", resolveSubject(request), settings.avatarWrite());
        }
        if ("GET".equalsIgnoreCase(method) && "/api/v1/users/me/export".equals(path)) {
            return new Match("account_export", resolveSubject(request), settings.accountExport());
        }
        if ("DELETE".equalsIgnoreCase(method) && "/api/v1/users/me".equals(path)) {
            return new Match("account_delete", resolveSubject(request), settings.accountDelete());
        }
        return null;
    }

    private static boolean isWriteMethod(String method) {
        return "POST".equalsIgnoreCase(method)
            || "PUT".equalsIgnoreCase(method)
            || "PATCH".equalsIgnoreCase(method)
            || "DELETE".equalsIgnoreCase(method);
    }

    private String resolveSubject(HttpServletRequest request) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof UUID userId) {
            return "user:" + userId;
        }
        return "ip:" + resolveClientIp(request);
    }

    private String resolveClientIp(HttpServletRequest request) {
        String remote = request.getRemoteAddr() == null || request.getRemoteAddr().isBlank()
            ? "unknown"
            : request.getRemoteAddr().strip();
        int hops = settings.trustProxyHops();
        if (hops <= 0) {
            return boundIp(remote);
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded == null || forwarded.isBlank()) {
            return boundIp(remote);
        }
        List<String> parts = new ArrayList<>();
        for (String item : forwarded.split(",")) {
            String trimmed = item.strip();
            if (!trimmed.isEmpty()) {
                parts.add(trimmed);
            }
        }
        if (parts.isEmpty()) {
            return boundIp(remote);
        }
        // Take from the right so client-prepended entries cannot spoof the proxy-appended IP.
        int index = Math.max(0, parts.size() - hops);
        return boundIp(parts.get(index));
    }

    private static String boundIp(String value) {
        return value.length() <= MAX_CLIENT_IP_LENGTH ? value : value.substring(0, MAX_CLIENT_IP_LENGTH);
    }

    private record Match(String bucket, String subject, SecurityHardeningProperties.Rule rule) {
    }

    private record RateKey(String bucket, String subject) {
        @Override
        public boolean equals(Object other) {
            return other instanceof RateKey(String otherBucket, String otherSubject)
                && Objects.equals(bucket, otherBucket)
                && Objects.equals(subject, otherSubject);
        }

        @Override
        public int hashCode() {
            return Objects.hash(bucket, subject);
        }
    }

    private static final class WindowCounter {
        private final Object lock = new Object();
        private long windowIndex = Long.MIN_VALUE;
        private int count;
        private volatile long expiresAtMillis;

        boolean tryAcquire(long currentWindow, long expiresAt, int limit) {
            synchronized (lock) {
                if (this.windowIndex != currentWindow) {
                    this.windowIndex = currentWindow;
                    this.count = 0;
                }
                this.expiresAtMillis = expiresAt;
                if (this.count >= limit) {
                    return false;
                }
                this.count++;
                return true;
            }
        }
    }
}
