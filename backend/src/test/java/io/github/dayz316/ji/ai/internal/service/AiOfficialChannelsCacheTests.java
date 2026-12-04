package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiOfficialChannel;
import io.github.dayz316.ji.ai.internal.entity.AiOfficialSelection;
import io.github.dayz316.ji.ai.internal.mapper.AiOfficialChannelMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiOfficialSelectionMapper;
import io.github.dayz316.ji.support.TestConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AiOfficialChannelsCacheTests {
    private AiOfficialChannelMapper channels;
    private AiOfficialSelectionMapper selections;
    private MutableClock clock;
    private AiOfficialChannels service;
    private AiOfficialSelection selection;
    private AiOfficialChannel channel;

    @BeforeEach
    void setUp() {
        channels = mock(AiOfficialChannelMapper.class);
        selections = mock(AiOfficialSelectionMapper.class);
        clock = new MutableClock(Instant.parse("2026-12-04T00:00:00Z"));
        var properties = new AiProperties(
            new AiProperties.Security(Base64.getEncoder().encodeToString(new byte[32])),
            TestConfig.upstream(false),
            TestConfig.builtin(false, "", "", ""),
            null, null, null, null, null, null);
        var addresses = new AiAddressPolicy(properties);
        var upstream = mock(AiUpstream.class);
        var txManager = mock(PlatformTransactionManager.class);
        when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());

        channel = new AiOfficialChannel();
        channel.id = UUID.randomUUID();
        channel.name = "主渠道";
        channel.baseUrl = "https://api.openai.com/v1";
        channel.model = "gpt-4.1-mini";
        channel.protocol = AiModels.Protocol.CHAT_COMPLETIONS.code();
        var encrypted = new CredentialCipher(properties.security().encryptionKey())
            .encrypt(UUID.fromString("5f790c11-a77c-4d54-86ba-8c4411b7ce52"), channel.id, "sk-official");
        channel.keyVersion = encrypted.version();
        channel.keyNonce = encrypted.nonce();
        channel.keyCiphertext = encrypted.ciphertext();

        selection = new AiOfficialSelection();
        selection.id = 1;
        selection.configured = true;
        selection.channelId = channel.id;

        when(selections.selectById(1)).thenReturn(selection);
        when(selections.selectOne(any())).thenReturn(selection);
        when(channels.selectById(channel.id)).thenReturn(channel);

        service = new AiOfficialChannels(channels, selections, properties, addresses, clock, txManager, upstream);
    }

    @Test
    void cachesBuiltinSummaryForThirtySecondsAndEvictsOnMutation() {
        var first = service.builtin();
        assertTrue(first.enabled());
        assertEquals("gpt-4.1-mini", first.model());
        verify(selections, times(1)).selectById(1);

        clock.advance(Duration.ofSeconds(15));
        assertEquals(first, service.builtin());
        verify(selections, times(1)).selectById(1);

        clock.advance(Duration.ofSeconds(16));
        assertEquals(first, service.builtin());
        verify(selections, times(2)).selectById(1);

        service.select(null);
        selection.channelId = null;
        var updated = service.builtin();
        assertFalse(updated.enabled());
        assertEquals("", updated.model());
        verify(selections, times(3)).selectById(1);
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
