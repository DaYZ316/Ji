package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.lettuce.core.*;
import io.lettuce.core.api.StatefulRedisConnection;
import io.lettuce.core.resource.ClientResources;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Redis carries wakeups only. Committed PostgreSQL events remain the source of truth.
 */
@Service
public class ChatSignals implements AutoCloseable {
    private static final Logger LOG = LoggerFactory.getLogger(ChatSignals.class);
    private static final int MAX_PENDING = 1024;
    private static final long DEFAULT_IDLE_GRACE_MILLIS = 15_000L;
    private static final Duration HANDSHAKE_TIMEOUT = Duration.ofSeconds(5);
    private static final Duration COMMAND_TIMEOUT = Duration.ofSeconds(2);
    private final ChatSubscriptions listeners = new ChatSubscriptions();
    private final LinkedHashMap<UUID, String> pending = new LinkedHashMap<>();
    private final ExecutorService workers;
    private final RedisClient client;
    private final String key;
    private final String origin = UUID.randomUUID().toString();
    private final long idleGraceMillis;
    private volatile boolean closed, publisherHealthy, readerHealthy;
    private volatile int subscriptions;
    private volatile StatefulRedisConnection<String, String> readerConnection, publisherConnection;

    @Autowired
    public ChatSignals(AiProperties properties, @Qualifier("aiRedisExecutor") ExecutorService workers,
                       ObjectProvider<ClientResources> clientResources) {
        this(properties, workers, DEFAULT_IDLE_GRACE_MILLIS, clientResources.getIfAvailable());
    }

    public ChatSignals(AiProperties properties, ExecutorService workers) {
        this(properties, workers, DEFAULT_IDLE_GRACE_MILLIS, null);
    }

    ChatSignals(AiProperties properties, ExecutorService workers, long idleGraceMillis) {
        this(properties, workers, idleGraceMillis, null);
    }

    ChatSignals(AiProperties properties, ExecutorService workers, long idleGraceMillis,
                @Nullable ClientResources clientResources) {
        var stream = properties.stream();
        stream.validate();
        this.workers = workers;
        this.idleGraceMillis = Math.max(0L, idleGraceMillis);
        key = stream.namespace() + ":ai:chat-wakeups:v1";
        RedisURI uri = null;
        if (stream.enabled()) {
            try {
                uri = RedisURI.create(stream.redisUrl());
                uri.setTimeout(HANDSHAKE_TIMEOUT);
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException("AI 流式中转 Redis URL 无效");
            }
        }
        if (stream.enabled()) {
            client = clientResources != null ? RedisClient.create(clientResources, uri) : RedisClient.create(uri);
        } else {
            client = null;
        }
        if (client != null) {
            var keepAlive = SocketOptions.KeepAliveOptions.builder()
                .enable()
                .idle(Duration.ofSeconds(15))
                .interval(Duration.ofSeconds(5))
                .count(3)
                .build();
            client.setOptions(ClientOptions.builder()
                .autoReconnect(false)
                .socketOptions(SocketOptions.builder()
                    .connectTimeout(COMMAND_TIMEOUT)
                    .keepAlive(keepAlive)
                    .build())
                .build());
        }
    }

    @Order(Ordered.LOWEST_PRECEDENCE)
    @EventListener(ApplicationReadyEvent.class)
    public void start() {
        if (client != null) {
            workers.submit(this::publishLoop);
            workers.submit(this::readLoop);
        }
    }

    public Subscription subscribe(UUID user) {
        Subscription subscription;
        synchronized (listeners) {
            subscription = new Subscription(listeners.register(user));
            subscriptions++;
            listeners.notifyAll();
        }
        synchronized (pending) {
            pending.notifyAll();
        }
        return subscription;
    }

    public long pollMillis() {
        return client != null && publisherHealthy && readerHealthy ? 5000 : 200;
    }

    public void committed(UUID user, String cursor) {
        signal(user);
        if (client == null || closed) {
            return;
        }
        synchronized (pending) {
            if (!pending.containsKey(user) && pending.size() >= MAX_PENDING) {
                publisherHealthy = false;
                return;
            }
            pending.merge(user, cursor, (a, b) -> Long.parseLong(a) >= Long.parseLong(b) ? a : b);
            pending.notifyAll();
        }
    }

    private void signal(UUID user) {
        listeners.signal(user);
    }

    private void publishLoop() {
        boolean reported = false;
        boolean initialProbeDone = false;
        boolean connectedLogged = false;
        int attempt = 0;
        while (!closed) {
            UUID user = null;
            String cursor = null;
            try {
                if (initialProbeDone) {
                    synchronized (pending) {
                        while (!closed && pending.isEmpty() && subscriptions == 0) {
                            pending.wait();
                        }
                    }
                    if (closed) {
                        return;
                    }
                }
                try (var connection = client.connect()) {
                    publisherConnection = connection;
                    connection.setTimeout(COMMAND_TIMEOUT);
                    long start = System.nanoTime();
                    connection.sync().ping();
                    publisherHealthy = true;
                    initialProbeDone = true;
                    attempt = 0;
                    if (!connectedLogged || reported) {
                        LOG.info("AI chat stream connected; command round trip {}ms", (System.nanoTime() - start) / 1_000_000);
                        connectedLogged = true;
                    }
                    reported = false;
                    long cleanup = 0;
                    long idleSince = 0L;
                    while (!closed && connection.isOpen()) {
                        boolean idleTimedOut = false;
                        synchronized (pending) {
                            while (!closed && pending.isEmpty()) {
                                if (subscriptions > 0) {
                                    idleSince = 0L;
                                    pending.wait(20_000);
                                    break;
                                }
                                if (idleGraceMillis == 0L) {
                                    idleTimedOut = true;
                                    break;
                                }
                                if (idleSince == 0L) {
                                    idleSince = System.nanoTime();
                                }
                                long remaining = idleGraceMillis - (System.nanoTime() - idleSince) / 1_000_000L;
                                if (remaining <= 0L) {
                                    idleTimedOut = true;
                                    break;
                                }
                                pending.wait(Math.min(20_000L, remaining));
                            }
                            if (closed) {
                                return;
                            }
                            if (!pending.isEmpty()) {
                                idleSince = 0L;
                                var next = pending.entrySet().iterator().next();
                                user = next.getKey();
                                cursor = next.getValue();
                                pending.remove(user);
                            }
                        }
                        if (idleTimedOut) {
                            publisherHealthy = false;
                            break;
                        }
                        if (!connection.isOpen()) {
                            break;
                        }
                        if (user == null) {
                            connection.sync().ping();
                            continue;
                        }
                        connection.sync().xadd(key, new XAddArgs().maxlen(10000).exactTrimming(),
                            Map.of("user", user.toString(), "cursor", cursor, "origin", origin));
                        if (System.currentTimeMillis() - cleanup > 3_600_000) {
                            connection.sync().xtrim(key, new XTrimArgs().minId((System.currentTimeMillis() - 86_400_000) + "-0"));
                            connection.sync().expire(key, 86400);
                            cleanup = System.currentTimeMillis();
                        }
                        publisherHealthy = true;
                        user = null;
                        cursor = null;
                    }
                }
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return;
            } catch (RuntimeException ex) {
                publisherHealthy = false;
                attempt++;
                if (!closed) {
                    if (attempt == 1) {
                        LOG.debug("AI chat stream publisher transient failure: {} (cause: {})",
                            ex.getClass().getSimpleName(), rootCauseName(ex));
                    } else if (!reported) {
                        LOG.warn("AI chat stream publisher degraded: {} (cause: {})",
                            ex.getClass().getSimpleName(), rootCauseName(ex));
                        reported = true;
                    }
                }
                if (user != null) {
                    synchronized (pending) {
                        if (pending.size() < MAX_PENDING || pending.containsKey(user)) {
                            pending.putIfAbsent(user, cursor);
                        }
                    }
                }
                if (!pause(attempt)) {
                    return;
                }
            } finally {
                publisherConnection = null;
            }
        }
    }

    private void readLoop() {
        String cursor = "0-0";
        boolean reported = false;
        int attempt = 0;
        while (!closed) {
            try {
                synchronized (listeners) {
                    while (!closed && subscriptions == 0) {
                        listeners.wait();
                    }
                }
                if (closed) {
                    return;
                }
                try (var connection = client.connect()) {
                    readerConnection = connection;
                    connection.setTimeout(Duration.ofSeconds(15));
                    connection.sync().ping();
                    readerHealthy = true;
                    reported = false;
                    attempt = 0;
                    long idleSince = 0L;
                    while (!closed && connection.isOpen()) {
                        boolean idleTimedOut = false;
                        synchronized (listeners) {
                            while (!closed && subscriptions == 0) {
                                if (idleGraceMillis == 0L) {
                                    idleTimedOut = true;
                                    break;
                                }
                                if (idleSince == 0L) {
                                    idleSince = System.nanoTime();
                                }
                                long remaining = idleGraceMillis - (System.nanoTime() - idleSince) / 1_000_000L;
                                if (remaining <= 0L) {
                                    idleTimedOut = true;
                                    break;
                                }
                                listeners.wait(remaining);
                            }
                            if (subscriptions > 0) {
                                idleSince = 0L;
                            }
                        }
                        if (closed) {
                            return;
                        }
                        if (idleTimedOut || !connection.isOpen()) {
                            break;
                        }
                        @SuppressWarnings("unchecked") // Lettuce's generic varargs contain only String stream offsets here.
                        var records = connection.sync().xread(XReadArgs.Builder.block(10_000).count(100), XReadArgs.StreamOffset.from(key, cursor));
                        if (records == null) {
                            continue;
                        }
                        for (var record : records) {
                            cursor = record.getId();
                            if (origin.equals(record.getBody().get("origin"))) {
                                continue;
                            }
                            try {
                                signal(UUID.fromString(record.getBody().getOrDefault("user", "")));
                            } catch (
                                IllegalArgumentException ignored) { /* Malformed wakeups never affect durable events. */ }
                        }
                    }
                }
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return;
            } catch (RuntimeException ex) {
                readerHealthy = false;
                if (subscriptions > 0 && !closed) {
                    attempt++;
                    if (attempt == 1) {
                        LOG.debug("AI chat stream reader transient failure: {} (cause: {})",
                            ex.getClass().getSimpleName(), rootCauseName(ex));
                    } else if (!reported) {
                        LOG.warn("AI chat stream reader degraded: {} (cause: {})",
                            ex.getClass().getSimpleName(), rootCauseName(ex));
                        reported = true;
                    }
                    if (!pause(attempt)) {
                        return;
                    }
                }
            } finally {
                readerConnection = null;
            }
        }
    }

    static String rootCauseName(Throwable ex) {
        Throwable cause = ex;
        while (cause.getCause() != null && cause.getCause() != cause) {
            cause = cause.getCause();
        }
        return cause.getClass().getSimpleName();
    }

    static long backoffMillis(int attempt, double randomZeroToOne) {
        long base = Math.min(30_000L, 1_000L << Math.min(5, Math.max(0, attempt - 1)));
        double clamped = Math.clamp(randomZeroToOne, 0.0, 1.0);
        double jitter = 0.85 + 0.30 * clamped;
        return Math.min(30_000L, Math.max(850L, Math.round(base * jitter)));
    }

    private boolean pause(int attempt) {
        try {
            Thread.sleep(backoffMillis(attempt, ThreadLocalRandom.current().nextDouble()));
            return !closed;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    @Override
    public void close() {
        closed = true;
        synchronized (listeners) {
            listeners.close();
            listeners.notifyAll();
        }
        synchronized (pending) {
            pending.notifyAll();
        }
        var reader = readerConnection;
        if (reader != null && reader.isOpen()) {
            reader.closeAsync();
        }
        var publisher = publisherConnection;
        if (publisher != null && publisher.isOpen()) {
            publisher.closeAsync();
        }
        if (client != null) {
            client.shutdown();
        }
    }

    public final class Subscription implements AutoCloseable {
        private final ChatSubscriptions.Subscription delegate;
        private boolean ended;

        private Subscription(ChatSubscriptions.Subscription delegate) {
            this.delegate = delegate;
        }

        public long revision() {
            return delegate.revision();
        }

        public boolean closed() {
            return delegate.closed();
        }

        public void await(long before, long millis) throws InterruptedException {
            await(before, millis, System.nanoTime());
        }

        public void await(long before, long millis, long queriedAt) throws InterruptedException {
            delegate.awaitChange(before, millis, queriedAt);
        }

        @Override
        public void close() {
            synchronized (this) {
                if (ended) {
                    return;
                }
                ended = true;
            }
            delegate.close();
            synchronized (listeners) {
                subscriptions--;
                listeners.notifyAll();
            }
        }
    }
}
