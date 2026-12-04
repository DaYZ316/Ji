package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.Base64;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static io.github.dayz316.ji.ai.internal.service.AiModels.QuotaStatus;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AiQuotaServiceCacheTests {
    private static final byte[] BODY = ("{\"data\":{\"quota\":{\"usages\":{\"limit5h\":"
        + "{\"usedRatio\":0.2,\"resetAt\":\"2026-11-12T08:00:00Z\"}}}}}").getBytes(StandardCharsets.UTF_8);
    private AiConnectionMapper connections;
    private AiUpstream upstream;
    private MutableClock clock;
    private AiConnection connection;
    private UUID user;
    private AiQuotaService service;

    @BeforeEach
    void setUp() {
        connections = mock(AiConnectionMapper.class);
        upstream = mock(AiUpstream.class);
        var properties = new AiProperties(new AiProperties.Security(
            Base64.getEncoder().encodeToString(new byte[32])), null, null, null, null, null, null, null, null);
        String encryptionKey = properties.security().encryptionKey();
        clock = new MutableClock(Instant.parse("2026-11-12T00:00:00Z"));
        user = UUID.randomUUID();
        connection = new AiConnection();
        connection.id = UUID.randomUUID();
        connection.userId = user;
        connection.baseUrl = "https://api.kimi.com/v1";
        connection.model = "kimi-k3";
        connection.protocol = 0;
        connection.updatedAt = clock.instant();
        var encrypted = new CredentialCipher(encryptionKey).encrypt(user, connection.id, "sk-kimi");
        connection.keyVersion = encrypted.version();
        connection.keyNonce = encrypted.nonce();
        connection.keyCiphertext = encrypted.ciphertext();
        when(connections.selectOne(any())).thenReturn(connection);
        service = new AiQuotaService(connections, properties, clock, upstream);
    }

    private void success() {
        when(upstream.quota(anyString(), anyString(), any(), anyLong()))
            .thenReturn(new AiUpstream.QuotaResponse(200, BODY));
    }

    @Test
    void successIsCachedForSixtySecondsAndManualRefreshWaitsTenSeconds() {
        success();
        assertEquals(QuotaStatus.OK, service.view(user, connection.id, false).status());
        clock.advance(Duration.ofSeconds(5));
        assertEquals(QuotaStatus.OK, service.view(user, connection.id, true).status());
        verify(upstream, times(1)).quota(anyString(), anyString(), any(), anyLong());
        clock.advance(Duration.ofSeconds(11));
        assertEquals(QuotaStatus.OK, service.view(user, connection.id, true).status());
        verify(upstream, times(2)).quota(anyString(), anyString(), any(), anyLong());
        clock.advance(Duration.ofSeconds(30));
        assertEquals(QuotaStatus.OK, service.view(user, connection.id, false).status());
        verify(upstream, times(2)).quota(anyString(), anyString(), any(), anyLong());
    }

    @Test
    void failureKeepsTheLastSuccessAndMarksItStale() {
        success();
        var fresh = service.view(user, connection.id, false);
        clock.advance(Duration.ofSeconds(61));
        when(upstream.quota(anyString(), anyString(), any(), anyLong()))
            .thenReturn(new AiUpstream.QuotaResponse(401, new byte[0]));
        var stale = service.view(user, connection.id, false);
        assertEquals(QuotaStatus.AUTH_FAILED, stale.status());
        assertTrue(stale.stale());
        assertEquals(fresh.windows(), stale.windows());
        assertEquals(fresh.checkedAt(), stale.checkedAt());
        assertTrue(stale.attemptedAt().isAfter(fresh.checkedAt()));
    }

    @Test
    void concurrentCallsShareOneOutboundQuery() throws Exception {
        var calls = new AtomicInteger();
        var started = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        when(upstream.quota(anyString(), anyString(), any(), anyLong())).thenAnswer(invocation -> {
            calls.incrementAndGet();
            started.countDown();
            release.await(5, TimeUnit.SECONDS);
            return new AiUpstream.QuotaResponse(200, BODY);
        });
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(() -> service.view(user, connection.id, false));
            var second = pool.submit(() -> service.view(user, connection.id, false));
            assertTrue(started.await(5, TimeUnit.SECONDS));
            release.countDown();
            assertEquals(QuotaStatus.OK, first.get(5, TimeUnit.SECONDS).status());
            assertEquals(QuotaStatus.OK, second.get(5, TimeUnit.SECONDS).status());
        }
        assertEquals(1, calls.get());
    }

    @Test
    void unmatchedEndpointsNeverReceiveTheKey() {
        connection.baseUrl = "https://example.com/v1";
        var unsupported = service.view(user, connection.id, false);
        assertEquals(QuotaStatus.UNSUPPORTED, unsupported.status());
        verifyNoInteractions(upstream);

        connection.baseUrl = "https://coding.dashscope.aliyuncs.com/apps/anthropic/v1";
        var bailian = service.view(user, connection.id, false);
        assertEquals(QuotaStatus.CONSOLE_AUTH_REQUIRED, bailian.status());
        assertEquals("https://bailian.console.aliyun.com", bailian.consoleUrl());
        verifyNoInteractions(upstream);
    }

    @Test
    void changedConfigurationAndExplicitInvalidationBypassTheCache() {
        success();
        service.view(user, connection.id, false);
        clock.advance(Duration.ofSeconds(1));
        connection.updatedAt = clock.instant();
        service.view(user, connection.id, false);
        verify(upstream, times(2)).quota(anyString(), anyString(), any(), anyLong());

        service.invalidate(user, connection.id);
        clock.advance(Duration.ofSeconds(1));
        service.view(user, connection.id, false);
        verify(upstream, times(3)).quota(anyString(), anyString(), any(), anyLong());
    }

    @Test
    void cacheIsBoundedByCapacityAndDiscardsEntriesPastRetention() {
        success();
        for (int i = 0; i < AiQuotaService.MAX_CACHE_ENTRIES + 25; i++) {
            var c = new AiConnection();
            c.id = UUID.randomUUID();
            c.userId = user;
            c.baseUrl = "https://api.kimi.com/v1";
            c.model = "kimi-k3";
            c.protocol = 0;
            c.updatedAt = clock.instant();
            var encrypted = new CredentialCipher(Base64.getEncoder().encodeToString(new byte[32]))
                .encrypt(user, c.id, "sk-kimi");
            c.keyVersion = encrypted.version();
            c.keyNonce = encrypted.nonce();
            c.keyCiphertext = encrypted.ciphertext();
            when(connections.selectOne(any())).thenReturn(c);
            service.view(user, c.id, false);
        }
        assertEquals(AiQuotaService.MAX_CACHE_ENTRIES, service.cachedSize());

        when(connections.selectOne(any())).thenReturn(connection);
        service.view(user, connection.id, false);
        clock.advance(AiQuotaService.CACHE_RETENTION.plusSeconds(1));
        when(upstream.quota(anyString(), anyString(), any(), anyLong()))
            .thenReturn(new AiUpstream.QuotaResponse(401, new byte[0]));
        var expired = service.view(user, connection.id, false);
        assertEquals(QuotaStatus.AUTH_FAILED, expired.status());
        assertFalse(expired.stale());
    }

    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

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
