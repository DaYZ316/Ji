package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.mapper.AiChatEventMapper;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.*;

class ChatSubscriptionsTests {
    @Test
    void signalsAreUserScopedBroadcastCoalescedAndNeverLostBeforeWait() throws Exception {
        try (var registry = new ChatSubscriptions()) {
            var user = UUID.randomUUID();
            var first = registry.register(user);
            var second = registry.register(user);
            var other = registry.register(UUID.randomUUID());
            for (int i = 0; i < 100; i++) registry.signal(user);
            long now = System.nanoTime();
            first.awaitNext(now);
            assertTrue(System.nanoTime() - now >= TimeUnit.MILLISECONDS.toNanos(45));
            now = System.nanoTime();
            second.awaitNext(now);
            assertTrue(System.nanoTime() - now < TimeUnit.MILLISECONDS.toNanos(180));
            now = System.nanoTime();
            first.awaitNext(now);
            assertTrue(System.nanoTime() - now >= TimeUnit.MILLISECONDS.toNanos(180));
            now = System.nanoTime();
            other.awaitNext(now);
            assertTrue(System.nanoTime() - now >= TimeUnit.MILLISECONDS.toNanos(180));
            assertEquals(3, registry.size());
            first.close();
            second.close();
            other.close();
            assertEquals(0, registry.size());
        }
    }

    @Test
    void closeWakesAWaitingSubscriptionAndReRegistrationStillReceivesSignals() throws Exception {
        try (var registry = new ChatSubscriptions(); var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var user = UUID.randomUUID();
            var subscription = registry.register(user);
            var started = new CountDownLatch(1);
            var pending = executor.submit(() -> {
                started.countDown();
                subscription.awaitNext(System.nanoTime());
                return subscription.closed();
            });
            assertTrue(started.await(1, TimeUnit.SECONDS));
            subscription.close();
            assertTrue(pending.get(1, TimeUnit.SECONDS));
            assertEquals(0, registry.size());
            var next = registry.register(user);
            registry.signal(user);
            long now = System.nanoTime();
            next.awaitNext(now);
            assertTrue(System.nanoTime() - now < TimeUnit.MILLISECONDS.toNanos(180));
            registry.close();
            assertEquals(0, registry.size());
            assertTrue(next.closed());
        }
    }

    @Test
    void eventsWakeOnlyAfterCommitAndRollbackLeavesOnlyTimeoutRecovery() throws Exception {
        var events = mock(AiChatEventMapper.class);
        doAnswer(call -> {
            io.github.dayz316.ji.ai.internal.entity.AiChatEvent row = call.getArgument(0);
            row.id = 1L;
            return 1;
        })
            .when(events).insert(any(io.github.dayz316.ji.ai.internal.entity.AiChatEvent.class));
        var stream = io.github.dayz316.ji.support.TestConfig.stream(false, "", "");
        try (var redisExecutor = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor();
             var sseExecutor = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor();
             var signals = new ChatSignals(io.github.dayz316.ji.support.TestConfig.properties(stream), redisExecutor);
             var chat = new ChatUpdates(events, null, null, null, null, null, null, null, JsonMapper.builder().build(), Clock.systemUTC(),
                 mock(org.springframework.transaction.PlatformTransactionManager.class), signals,
                 io.github.dayz316.ji.support.TestConfig.properties(stream),
                 new io.github.dayz316.ji.ai.internal.config.AiSseLimits(io.github.dayz316.ji.support.TestConfig.properties(stream)), sseExecutor)) {
            var registry = (ChatSubscriptions) ReflectionTestUtils.getField(signals, "listeners");
            var user = UUID.randomUUID();
            var subscription = registry.register(user);
            TransactionSynchronizationManager.setActualTransactionActive(true);
            TransactionSynchronizationManager.initSynchronization();
            try {
                chat.event(user, null, null, "STATE", java.util.Map.of());
                long now = System.nanoTime();
                subscription.awaitNext(now);
                assertTrue(System.nanoTime() - now >= TimeUnit.MILLISECONDS.toNanos(180));
                var callbacks = TransactionSynchronizationManager.getSynchronizations();
                assertEquals(1, callbacks.size());
                callbacks.forEach(callback -> callback.afterCommit());
                now = System.nanoTime();
                subscription.awaitNext(now);
                assertTrue(System.nanoTime() - now < TimeUnit.MILLISECONDS.toNanos(180));
                TransactionSynchronizationManager.clearSynchronization();
                TransactionSynchronizationManager.initSynchronization();
                chat.event(user, null, null, "STATE", java.util.Map.of());
                TransactionSynchronizationManager.getSynchronizations().forEach(callback -> callback.afterCompletion(1));
                now = System.nanoTime();
                subscription.awaitNext(now);
                assertTrue(System.nanoTime() - now >= TimeUnit.MILLISECONDS.toNanos(180));
            } finally {
                TransactionSynchronizationManager.clearSynchronization();
                TransactionSynchronizationManager.setActualTransactionActive(false);
            }
        }
    }
}
