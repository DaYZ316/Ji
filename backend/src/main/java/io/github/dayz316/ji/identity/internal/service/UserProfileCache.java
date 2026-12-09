package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.identity.internal.config.ProfileCacheProperties;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Metrics;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.data.redis.connection.RedisConnection;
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
    private static final int STARTUP_PROBE_ATTEMPTS = 3;
    private static final long DEFAULT_STARTUP_RETRY_DELAY_MILLIS = 1_000L;
    private final StringRedisTemplate redis;
    private final JsonMapper json;
    private final Clock clock;
    private final boolean enabled;
    private final Duration ttl;
    private final String prefix;
    private final MeterRegistry meters;
    private final long startupRetryDelayMillis;
    private final Object startupRetryLock = new Object();

    @org.springframework.beans.factory.annotation.Autowired
    public UserProfileCache(StringRedisTemplate redis, JsonMapper json, Clock clock, ProfileCacheProperties properties,
                            MeterRegistry meters) {
        this(redis, json, clock, properties, meters, DEFAULT_STARTUP_RETRY_DELAY_MILLIS);
    }

    /**
     * Test/support constructor without a Spring meter registry.
     */
    public UserProfileCache(StringRedisTemplate redis, JsonMapper json, Clock clock, ProfileCacheProperties properties) {
        this(redis, json, clock, properties, Metrics.globalRegistry, 0L);
    }

    UserProfileCache(StringRedisTemplate redis, JsonMapper json, Clock clock, ProfileCacheProperties properties,
                     MeterRegistry meters, long startupRetryDelayMillis) {
        properties.validate();
        this.redis = redis;
        this.json = json;
        this.clock = clock;
        this.enabled = properties.enabled();
        this.ttl = properties.ttl();
        this.prefix = properties.prefix();
        this.meters = meters;
        this.startupRetryDelayMillis = Math.max(0L, startupRetryDelayMillis);
    }

    private void event(String event) {
        Counter.builder("ji.identity.profile_cache").tag("event", event).register(meters).increment();
    }

    @Order(Ordered.HIGHEST_PRECEDENCE)
    @EventListener(ApplicationReadyEvent.class)
    public void checkConnection() {
        if (!enabled) {
            return;
        }
        // A cold TLS initialization can exhaust the first deadline on the free instance.
        // Only this startup probe retries; profile requests always fall back immediately.
        for (int attempt = 0; attempt < STARTUP_PROBE_ATTEMPTS; attempt++) {
            try {
                String reply = redis.execute(RedisConnection::ping);
                if ("PONG".equals(reply)) {
                    LOG.info("User profile cache connected");
                } else {
                    LOG.warn("User profile cache connection check returned an unexpected reply");
                }
                return;
            } catch (RuntimeException ex) {
                if (attempt + 1 < STARTUP_PROBE_ATTEMPTS) {
                    if (!waitStartupRetry()) {
                        return;
                    }
                } else {
                    failure("connection check", ex);
                }
            }
        }
    }

    private boolean waitStartupRetry() {
        if (startupRetryDelayMillis == 0L) {
            return true;
        }
        synchronized (startupRetryLock) {
            try {
                startupRetryLock.wait(startupRetryDelayMillis);
                return true;
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
    }

    public UserProfileService.Profile getOrLoad(UUID userId, Instant startedAt, Supplier<UserProfileService.Profile> load) {
        if (!enabled || (TransactionSynchronizationManager.isActualTransactionActive()
            && !TransactionSynchronizationManager.isCurrentTransactionReadOnly())) {
            return load.get();
        }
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
                    && !entry.expiresAt().isAfter(clock.instant().plus(ttl))) {
                    event("hit");
                    return entry.profile();
                }
            } catch (RuntimeException ex) {
                failure("decode", ex);
            }
        }
        event("miss");
        var profile = load.get();
        event("load");
        var expiresAt = startedAt.plus(ttl);
        try {
            if (profile != null && clock.instant().isBefore(expiresAt)) {
                var encoded = json.writeValueAsString(new Entry(userId, expiresAt, profile));
                var remaining = Duration.between(clock.instant(), expiresAt);
                if (remaining.isPositive()) {
                    redis.opsForValue().set(prefix + userId, encoded, remaining);
                }
            }
        } catch (RuntimeException ex) {
            failure("write", ex);
        }
        return profile;
    }

    public void evictAfterCommit(UUID userId) {
        if (!enabled) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evict(userId);
                }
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
        event("error");
        Throwable cause = ex;
        while (cause.getCause() != null && cause.getCause() != cause) {
            cause = cause.getCause();
        }
        LOG.warn("User profile cache {} failed: {} (cause: {})", operation,
            ex.getClass().getSimpleName(), cause.getClass().getSimpleName());
    }

    public record Entry(UUID userId, Instant expiresAt, UserProfileService.Profile profile) {
    }
}
