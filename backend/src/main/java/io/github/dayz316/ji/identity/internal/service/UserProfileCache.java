package io.github.dayz316.ji.identity.internal.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.function.Supplier;

@Service
public class UserProfileCache {
    private static final Logger LOG = LoggerFactory.getLogger(UserProfileCache.class);
    private static final Duration TTL = Duration.ofSeconds(60);
    private final StringRedisTemplate redis;
    private final JsonMapper json;
    private final Clock clock;
    private final boolean enabled;
    private final String prefix;

    public UserProfileCache(StringRedisTemplate redis, JsonMapper json, Clock clock,
        @Value("${app.identity.profile-cache.enabled:false}") boolean enabled,
        @Value("${app.identity.profile-cache.namespace:ji:dev}") String namespace,
        @Value("${REDIS_URL:}") String url) {
        if (enabled && (url.isBlank() || !namespace.matches("[a-zA-Z0-9:_-]+")))
            throw new IllegalArgumentException("启用资料缓存需要 Redis URL 和有效的环境命名空间");
        this.redis = redis;
        this.json = json;
        this.clock = clock;
        this.enabled = enabled;
        this.prefix = namespace + ":user-profile:v1:";
    }

    @EventListener(ApplicationReadyEvent.class)
    public void checkConnection() {
        if (!enabled) return;
        // A cold TLS initialization can exhaust the first deadline on the free instance.
        // Only this startup probe retries; profile requests always fall back immediately.
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String reply = redis.execute((RedisCallback<String>) connection -> connection.ping());
                if ("PONG".equals(reply)) LOG.info("User profile cache connected");
                else LOG.warn("User profile cache connection check returned an unexpected reply");
                return;
            } catch (RuntimeException ex) {
                if (attempt == 1) failure("connection check", ex);
            }
        }
    }

    public UserProfileService.Profile getOrLoad(UUID userId, Instant startedAt, Supplier<UserProfileService.Profile> load) {
        if (!enabled || (TransactionSynchronizationManager.isActualTransactionActive()
            && !TransactionSynchronizationManager.isCurrentTransactionReadOnly())) return load.get();
        String value;
        try {
            value = redis.opsForValue().get(prefix + userId);
        } catch (RuntimeException ex) {
            failure("read", ex);
            return load.get();
        }
        if (value != null) {
            try {
                var entry = json.readValue(value, Entry.class);
                if (entry != null && userId.equals(entry.userId()) && entry.profile() != null
                    && entry.expiresAt() != null && clock.instant().isBefore(entry.expiresAt())
                    && !entry.expiresAt().isAfter(clock.instant().plus(TTL))) return entry.profile();
            } catch (RuntimeException ex) {
                failure("decode", ex);
            }
        }
        var profile = load.get();
        var expiresAt = startedAt.plus(TTL);
        try {
            if (profile != null && clock.instant().isBefore(expiresAt)) {
                var encoded = json.writeValueAsString(new Entry(userId, expiresAt, profile));
                var remaining = Duration.between(clock.instant(), expiresAt);
                if (remaining.isPositive()) redis.opsForValue().set(prefix + userId, encoded, remaining);
            }
        } catch (RuntimeException ex) {
            failure("write", ex);
        }
        return profile;
    }

    public void evictAfterCommit(UUID userId) {
        if (!enabled) return;
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() { evict(userId); }
            });
        } else {
            evict(userId);
        }
    }

    private void evict(UUID userId) {
        try {
            redis.delete(prefix + userId);
        } catch (RuntimeException ex) {
            failure("delete", ex);
        }
    }

    private void failure(String operation, RuntimeException ex) {
        Throwable cause = ex;
        while (cause.getCause() != null && cause.getCause() != cause) cause = cause.getCause();
        LOG.warn("User profile cache {} failed: {} (cause: {})", operation,
            ex.getClass().getSimpleName(), cause.getClass().getSimpleName());
    }

    public record Entry(UUID userId, Instant expiresAt, UserProfileService.Profile profile) {}
}
