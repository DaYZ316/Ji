package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.entity.AiChatEvent;
import io.github.dayz316.ji.ai.internal.mapper.*;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.support.TestConfig;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.*;

class ChatSignalsTests {
    @Test
    void committedWakeupsReachEveryOwnedSubscriberWithoutLostWakeups() throws Exception {
        var user = UUID.randomUUID();
        try (var signals = new ChatSignals(TestConfig.properties(TestConfig.stream(false, "", "")), Executors.newVirtualThreadPerTaskExecutor()); var first = signals.subscribe(user);
             var second = signals.subscribe(user); var other = signals.subscribe(UUID.randomUUID());
             var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            long before = first.revision();
            signals.committed(user, "1");
            assertEquals(before + 1, first.revision());
            assertEquals(1, second.revision());
            assertEquals(0, other.revision());
            executor.submit(() -> {
                first.await(before, 5000);
                return null;
            }).get(500, TimeUnit.MILLISECONDS);
            assertEquals(200, signals.pollMillis());
        }
    }

    @Test
    void databaseRollbackNeverPublishesAndCommitWakesOnlyAfterTheTransaction() {
        var user = UUID.randomUUID();
        var mapper = mock(AiChatEventMapper.class);
        doAnswer(call -> {
            AiChatEvent event = call.getArgument(0);
            event.id = 1L;
            return 1;
        }).when(mapper).insert(any(AiChatEvent.class));
        var manager = new Transactions();
        var stream = TestConfig.stream(false, "", "");
        try (var redisExecutor = Executors.newVirtualThreadPerTaskExecutor();
             var sseExecutor = Executors.newVirtualThreadPerTaskExecutor();
             var signals = new ChatSignals(TestConfig.properties(stream), redisExecutor); var listener = signals.subscribe(user);
             var chat = new ChatUpdates(mapper, mock(AiNotificationMapper.class), mock(io.github.dayz316.ji.ai.internal.mapper.AiEditProposalMapper.class), mock(AiTaskEntryMapper.class), mock(AiPlanSessionMapper.class),
                 mock(AiToolCallMapper.class), mock(AgentTools.class), mock(UserDirectory.class), JsonMapper.builder().build(), Clock.systemUTC(),
                 manager, signals, TestConfig.properties(stream), new io.github.dayz316.ji.ai.internal.config.AiSseLimits(TestConfig.properties(stream)), sseExecutor)) {
            var tx = new TransactionTemplate(manager);
            tx.executeWithoutResult(status -> {
                chat.event(user, null, null, "STATE", Map.of());
                assertEquals(0, listener.revision());
                status.setRollbackOnly();
            });
            assertEquals(0, listener.revision());
            tx.executeWithoutResult(status -> {
                chat.event(user, null, null, "STATE", Map.of());
                assertEquals(0, listener.revision());
            });
            assertEquals(1, listener.revision());
        }
    }

    @Test
    void enabledTransportRequiresAnExplicitConnectionAndNamespace() {
        assertThrows(IllegalStateException.class, () -> new ChatSignals(TestConfig.properties(TestConfig.stream(true, "ji:test", "")), Executors.newVirtualThreadPerTaskExecutor()));
        assertThrows(IllegalStateException.class, () -> new ChatSignals(TestConfig.properties(TestConfig.stream(true, "", "redis://localhost:6379")), Executors.newVirtualThreadPerTaskExecutor()));
    }

    @Test
    void backoffScalesExponentiallyWithBoundedJitterAndCloseIsIdempotent() {
        assertEquals(850L, ChatSignals.backoffMillis(1, 0.0));
        assertEquals(1150L, ChatSignals.backoffMillis(1, 1.0));
        assertEquals(2000L, ChatSignals.backoffMillis(2, 0.5));
        assertEquals(4000L, ChatSignals.backoffMillis(3, 0.5));
        assertTrue(ChatSignals.backoffMillis(6, 1.0) <= 30_000L);
        assertEquals(25_500L, ChatSignals.backoffMillis(10, 0.0));

        assertEquals("IllegalStateException", ChatSignals.rootCauseName(new IllegalStateException("top")));
        assertEquals("IllegalArgumentException", ChatSignals.rootCauseName(
            new RuntimeException("outer", new IllegalStateException("middle", new IllegalArgumentException("root")))));

        var signals = new ChatSignals(TestConfig.properties(TestConfig.stream(false, "", "")), Executors.newVirtualThreadPerTaskExecutor());
        signals.close();
        signals.close();
    }

    private static class Transactions extends AbstractPlatformTransactionManager {
        @Override
        protected Object doGetTransaction() {
            return new Object();
        }

        @Override
        protected void doBegin(Object transaction, TransactionDefinition definition) {
        }

        @Override
        protected void doCommit(DefaultTransactionStatus status) {
        }

        @Override
        protected void doRollback(DefaultTransactionStatus status) {
        }
    }
}
