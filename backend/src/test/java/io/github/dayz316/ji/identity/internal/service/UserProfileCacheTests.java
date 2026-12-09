package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.identity.api.OnboardingStep;
import io.github.dayz316.ji.identity.internal.entity.UserProfile;
import io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.*;
import java.util.HashMap;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UserProfileCacheTests {
    final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    final ValueOperations<String, String> values = mock(ValueOperations.class);
    final JsonMapper json = JsonMapper.builder().build();
    final MutableClock clock = new MutableClock();
    final UUID user = UUID.randomUUID();
    final HashMap<String, String> stored = new HashMap<>();
    final UserProfileService.Profile original = new UserProfileService.Profile("昵称", Gender.OTHER,
        LocalDate.of(2000, 1, 2), new BigDecimal("175.1"), new BigDecimal("65.25"), clock.instant(),
        null, null, OnboardingStep.BODY, "增肌", UserProfile.TrainingExperience.SOME, "家里", "避免跳跃");
    final UserProfileCache cache = cache(true, "ji:test");

    UserProfileCache cache(boolean enabled, String namespace) {
        return new UserProfileCache(redis, json, clock,
            io.github.dayz316.ji.support.TestConfig.profileCache(enabled, namespace, "redis://localhost:6379"));
    }

    @BeforeEach
    void redisStorage() {
        when(redis.opsForValue()).thenReturn(values);
        when(values.get(anyString())).thenAnswer(call -> stored.get(call.getArgument(0)));
        doAnswer(call -> {
            stored.put(call.getArgument(0), call.getArgument(1));
            return null;
        })
            .when(values).set(anyString(), anyString(), any(Duration.class));
        when(redis.delete(anyString())).thenAnswer(call -> stored.remove(call.getArgument(0)) != null);
    }

    @AfterEach
    void clearTransaction() {
        if (TransactionSynchronizationManager.isSynchronizationActive())
            TransactionSynchronizationManager.clearSynchronization();
        TransactionSynchronizationManager.clear();
    }

    @Test
    void hitsRoundTripTypedValuesAndDoNotRenewTtl() {
        assertEquals(original, cache.getOrLoad(user, clock.instant(), () -> original));
        clock.advance(Duration.ofSeconds(20));
        assertEquals(original, cache.getOrLoad(user, clock.instant(), () -> {
            fail("cache miss");
            return null;
        }));
        verify(values, times(1)).set(anyString(), anyString(), eq(Duration.ofSeconds(60)));
        String value = stored.values().iterator().next();
        assertFalse(value.contains("password"));
        assertFalse(value.contains("@class"));
    }

    @Test
    void isolatesUsersAndEnvironmentsAndDoesNotCacheMissingValues() {
        var loads = new AtomicInteger();
        cache.getOrLoad(user, clock.instant(), () -> original);
        cache.getOrLoad(UUID.randomUUID(), clock.instant(), () -> {
            loads.incrementAndGet();
            return original;
        });
        cache(true, "ji:other").getOrLoad(user, clock.instant(), () -> {
            loads.incrementAndGet();
            return original;
        });
        assertEquals(2, loads.get());
        cache.getOrLoad(UUID.randomUUID(), clock.instant(), () -> null);
        assertEquals(3, stored.size());
    }

    @Test
    void ttlStartsBeforeDatabaseReadAndDelayedFillsCannotExtendStaleness() {
        cache.getOrLoad(user, clock.instant(), () -> {
            clock.advance(Duration.ofSeconds(40));
            return original;
        });
        verify(values).set(anyString(), anyString(), eq(Duration.ofSeconds(20)));
        clock.advance(Duration.ofSeconds(20));
        var fresh = new UserProfileService.Profile("新资料", null, null, null, null, null, null, null, OnboardingStep.COMPLETED, null, null, null, null);
        assertEquals(fresh, cache.getOrLoad(user, clock.instant(), () -> fresh));
        stored.clear();
        clearInvocations(values);
        cache.getOrLoad(user, clock.instant(), () -> {
            clock.advance(Duration.ofSeconds(61));
            return original;
        });
        verify(values, never()).set(anyString(), anyString(), any(Duration.class));
    }

    @Test
    void concurrentOldFillAndFailedEvictionRemainBoundedByOriginalDeadline() {
        var fresh = new UserProfileService.Profile("新", null, null, null, null, null, null, null, OnboardingStep.BODY, null, null, null, null);
        cache.getOrLoad(user, clock.instant(), () -> {
            clock.advance(Duration.ofSeconds(10));
            cache.evictAfterCommit(user);
            return original;
        });
        doThrow(new RedisConnectionFailureException("private connection details")).when(redis).delete(anyString());
        assertDoesNotThrow(() -> cache.evictAfterCommit(user));
        clock.advance(Duration.ofSeconds(50));
        assertEquals(fresh, cache.getOrLoad(user, clock.instant(), () -> fresh));
    }

    @Test
    void corruptReadWriteAndConnectionFailuresFallBackWithoutRetryingTheLoad() {
        stored.put("ji:test:user-profile:v1:" + user, "broken json");
        assertEquals(original, cache.getOrLoad(user, clock.instant(), () -> original));
        when(values.get(anyString())).thenThrow(new RedisConnectionFailureException("secret"));
        var loads = new AtomicInteger();
        clearInvocations(values);
        assertEquals(original, cache.getOrLoad(user, clock.instant(), () -> {
            loads.incrementAndGet();
            return original;
        }));
        assertEquals(1, loads.get());
        verify(values, never()).set(anyString(), anyString(), any(Duration.class));
        doReturn(null).when(values).get(anyString());
        doThrow(new RedisConnectionFailureException("secret")).when(values).set(anyString(), anyString(), any(Duration.class));
        assertEquals(original, cache.getOrLoad(user, clock.instant(), () -> original));
        assertThrows(IllegalStateException.class, () -> cache.getOrLoad(user, clock.instant(), () -> {
            throw new IllegalStateException("database failure");
        }));
    }

    @Test
    void disabledAndWriteTransactionsNeverTouchRedisAndRollbackDoesNotEvict() {
        cache(false, "ji:test").getOrLoad(user, clock.instant(), () -> original);
        cache(false, "ji:test").evictAfterCommit(user);
        TransactionSynchronizationManager.setActualTransactionActive(true);
        TransactionSynchronizationManager.setCurrentTransactionReadOnly(false);
        TransactionSynchronizationManager.initSynchronization();
        assertEquals(original, cache.getOrLoad(user, clock.instant(), () -> original));
        cache.evictAfterCommit(user);
        verifyNoInteractions(redis);
        var callbacks = TransactionSynchronizationManager.getSynchronizations();
        callbacks.forEach(callback -> callback.afterCompletion(org.springframework.transaction.support.TransactionSynchronization.STATUS_ROLLED_BACK));
        verifyNoInteractions(redis);
        callbacks.forEach(org.springframework.transaction.support.TransactionSynchronization::afterCommit);
        verify(redis).delete("ji:test:user-profile:v1:" + user);
    }

    @Test
    void enablingRequiresExplicitConnectionAndNamespace() {
        assertThrows(IllegalStateException.class, () -> new UserProfileCache(redis, json, clock,
            io.github.dayz316.ji.support.TestConfig.profileCache(true, "ji:test", "")));
        assertThrows(IllegalStateException.class, () -> cache(true, ""));
    }

    @Test
    @SuppressWarnings("unchecked")
    void startupProbeIsOptionalAndFailureDoesNotPreventStartup() {
        cache(false, "ji:test").checkConnection();
        verifyNoInteractions(redis);
        doThrow(new RedisConnectionFailureException("secret")).when(redis).execute(any(RedisCallback.class));
        assertDoesNotThrow(cache::checkConnection);
        verify(redis, times(3)).execute(any(RedisCallback.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void onlyStartupProbeRetriesUpToThreeAttemptsAfterColdConnectionFailure() {
        doThrow(new RedisConnectionFailureException("cold TLS")).doReturn("PONG")
            .when(redis).execute(any(RedisCallback.class));
        cache.checkConnection();
        verify(redis, times(2)).execute(any(RedisCallback.class));

        clearInvocations(redis);
        doThrow(new RedisConnectionFailureException("cold TLS 1"))
            .doThrow(new RedisConnectionFailureException("cold TLS 2"))
            .doReturn("PONG")
            .when(redis).execute(any(RedisCallback.class));
        cache.checkConnection();
        verify(redis, times(3)).execute(any(RedisCallback.class));
    }

    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-11-02T00:00:00Z");

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
