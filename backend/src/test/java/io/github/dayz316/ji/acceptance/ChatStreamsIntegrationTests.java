package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.ChatSignals;
import io.github.dayz316.ji.ai.internal.service.ChatUpdates;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.support.TestConfig;
import io.lettuce.core.Range;
import io.lettuce.core.RedisClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.utility.DockerImageName;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.function.BooleanSupplier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class ChatStreamsIntegrationTests extends InfrastructureTestSupport {
    private static final GenericContainer<?> REDIS = new GenericContainer<>(DockerImageName.parse("redis:7-alpine")).withExposedPorts(6379);
    private static final String NAMESPACE = "ji:streams-test:" + UUID.randomUUID();

    static {
        REDIS.start();
    }

    @Autowired
    ChatSignals source;
    @Autowired
    ChatUpdates chat;
    @Autowired
    IdentityService identity;
    @Autowired
    UserDirectory users;
    @Autowired
    PlatformTransactionManager transactions;

    private static String url() {
        return "redis://" + REDIS.getHost() + ":" + REDIS.getMappedPort(6379);
    }

    @DynamicPropertySource
    static void streams(DynamicPropertyRegistry properties) {
        properties.add("AI_CHAT_STREAM_ENABLED", () -> true);
        properties.add("AI_CHAT_STREAM_NAMESPACE", () -> NAMESPACE);
        properties.add("REDIS_URL", ChatStreamsIntegrationTests::url);
        properties.add("spring.datasource.hikari.maximum-pool-size", () -> 2);
        properties.add("spring.datasource.hikari.minimum-idle", () -> 0);
    }

    private static void until(BooleanSupplier condition) throws InterruptedException {
        long end = System.nanoTime() + 12_000_000_000L;
        while (!condition.getAsBoolean() && System.nanoTime() < end) Thread.sleep(20);
        assertTrue(condition.getAsBoolean());
    }

    private UUID user() {
        return identity.createAccount("stream_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16), "stream-test-password-123").id;
    }

    private void event(UUID user, boolean rollback) {
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            users.lockExisting(user);
            chat.event(user, null, null, "STATE", Map.of());
            if (rollback) tx.setRollbackOnly();
        });
    }

    @Test
    void commitsWakeEveryRemoteSubscriberWhileRollbackAndOtherUsersStayIsolated() throws Exception {
        UUID user = user();
        try (var replica = new ChatSignals(TestConfig.properties(TestConfig.stream(true, NAMESPACE, url())), Executors.newVirtualThreadPerTaskExecutor()); var first = replica.subscribe(user);
             var second = replica.subscribe(user); var other = replica.subscribe(user())) {
            replica.start();
            until(() -> replica.pollMillis() == 5000);
            event(user, true);
            assertTrue(chat.after(user, 0).isEmpty());
            event(user, false);
            until(() -> first.revision() > 0);
            assertEquals(first.revision(), second.revision());
            assertEquals(0, other.revision());
            var events = chat.after(user, 0);
            assertEquals(1, events.size());
            String cursor = events.getFirst().cursor();
            assertTrue(cursor.matches("[0-9]+"));
            long revision = first.revision();
            source.committed(user, cursor);
            until(() -> first.revision() > revision);
            assertTrue(chat.after(user, Long.parseLong(cursor)).isEmpty());
        }
    }

    @Test
    void redisContainsOnlyBoundedWakeupMetadataAndCannotReplaceDatabaseHistory() throws Exception {
        UUID user = user();
        event(user, false);
        event(user, false);
        var stored = chat.after(user, 0);
        assertEquals(2, stored.size());
        try (var client = RedisClient.create(url()); var connection = client.connect()) {
            String key = NAMESPACE + ":ai:chat-wakeups:v1";
            until(() -> connection.sync().xrange(key, Range.unbounded()).stream()
                .anyMatch(message -> user.toString().equals(message.getBody().get("user"))));
            for (var message : connection.sync().xrange(key, Range.unbounded()))
                assertEquals(Set.of("user", "cursor", "origin"), message.getBody().keySet());
            connection.sync().del(key);
            assertEquals(stored, chat.after(user, 0));
            assertEquals(List.of(stored.getLast()), chat.after(user, Long.parseLong(stored.getFirst().cursor())));
        }
    }

    @Test
    void redisFailureDegradesAndRecoveryPreservesAllCommittedEvents() throws Exception {
        UUID user = user();
        try (var replica = new ChatSignals(TestConfig.properties(TestConfig.stream(true, NAMESPACE, url())), Executors.newVirtualThreadPerTaskExecutor()); var listener = replica.subscribe(user)) {
            replica.start();
            until(() -> replica.pollMillis() == 5000);
            REDIS.getDockerClient().pauseContainerCmd(REDIS.getContainerId()).exec();
            try {
                event(user, false);
                replica.committed(user, chat.after(user, 0).getLast().cursor());
                until(() -> replica.pollMillis() == 200);
                assertEquals(1, chat.after(user, 0).size());
            } finally {
                REDIS.getDockerClient().unpauseContainerCmd(REDIS.getContainerId()).exec();
            }
            until(() -> replica.pollMillis() == 5000);
            long revision = listener.revision();
            event(user, false);
            until(() -> listener.revision() > revision);
            assertEquals(2, chat.after(user, 0).size());
        }
    }
}
