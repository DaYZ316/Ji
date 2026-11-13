package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.lettuce.core.*;
import io.lettuce.core.api.StatefulRedisConnection;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;

/**
 * Redis carries wakeups only. Committed PostgreSQL events remain the source of truth.
 */
@Service
public class ChatSignals implements AutoCloseable {
    private static final Logger LOG = LoggerFactory.getLogger(ChatSignals.class);
    private static final int MAX_PENDING = 1024;
    private final ChatSubscriptions listeners = new ChatSubscriptions();
    private final LinkedHashMap<UUID, String> pending = new LinkedHashMap<>();
    private final ExecutorService workers;
    private final RedisClient client;
    private final String key;
    private final String origin = UUID.randomUUID().toString();
    private volatile boolean closed, publisherHealthy, readerHealthy;
    private volatile int subscriptions;
    private volatile StatefulRedisConnection<String, String> readerConnection, publisherConnection;

    public ChatSignals(AiProperties properties, @Qualifier("aiRedisExecutor") ExecutorService workers) {
        var stream = properties.stream();
        stream.validate();
        this.workers = workers;
        key = stream.namespace() + ":ai:chat-wakeups:v1";
        RedisURI uri = null;
        if (stream.enabled()) {
            try {
                uri = RedisURI.create(stream.redisUrl());
                uri.setTimeout(Duration.ofSeconds(2));
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException("AI 流式中转 Redis URL 无效");
            }
        }
        client = stream.enabled() ? RedisClient.create(uri) : null;
        if (client != null) {
            client.setOptions(ClientOptions.builder().autoReconnect(false)
                .socketOptions(SocketOptions.builder().connectTimeout(Duration.ofMillis(500)).build()).build());
        }
    }

    @EventListener(ApplicationReadyEvent.class)
    public void start() {
        if (client != null) {
            workers.submit(this::publishLoop);
            workers.submit(this::readLoop);
        }
    }

    public Subscription subscribe(UUID user) {
        synchronized (listeners) {
            var subscription = new Subscription(listeners.register(user));
            subscriptions++;
            listeners.notifyAll();
            return subscription;
        }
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
        while (!closed) {
            UUID user = null;
            String cursor = null;
            try (var connection = client.connect()) {
                publisherConnection = connection;
                long start = System.nanoTime();
                connection.sync().ping();
                publisherHealthy = true;
                LOG.info("AI chat stream connected; command round trip {}ms", (System.nanoTime() - start) / 1_000_000);
                reported = false;
                long cleanup = 0;
                while (!closed) {
                    synchronized (pending) {
                        if (pending.isEmpty()) {
                            pending.wait(30000);
                        }
                        if (closed) {
                            return;
                        }
                        if (!pending.isEmpty()) {
                            var next = pending.entrySet().iterator().next();
                            user = next.getKey();
                            cursor = next.getValue();
                            pending.remove(user);
                        }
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
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return;
            } catch (RuntimeException ex) {
                publisherHealthy = false;
                if (!reported && !closed) {
                    LOG.warn("AI chat stream publisher degraded: {}", ex.getClass().getSimpleName());
                    reported = true;
                }
                if (user != null) {
                    synchronized (pending) {
                        if (pending.size() < MAX_PENDING || pending.containsKey(user)) {
                            pending.putIfAbsent(user, cursor);
                        }
                    }
                }
                if (!pause()) {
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
                    connection.setTimeout(Duration.ofSeconds(35));
                    connection.sync().ping();
                    readerHealthy = true;
                    reported = false;
                    while (!closed && subscriptions > 0) {
                        @SuppressWarnings("unchecked") // Lettuce's generic varargs contain only String stream offsets here.
                        var records = connection.sync().xread(XReadArgs.Builder.block(30000).count(100), XReadArgs.StreamOffset.from(key, cursor));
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
                if (subscriptions > 0 && !closed) {
                    readerHealthy = false;
                    if (!reported) {
                        LOG.warn("AI chat stream reader degraded: {}", ex.getClass().getSimpleName());
                        reported = true;
                    }
                    if (!pause()) {
                        return;
                    }
                }
            } finally {
                readerConnection = null;
            }
        }
    }

    private boolean pause() {
        try {
            Thread.sleep(5000);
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
        if (readerConnection != null) {
            readerConnection.closeAsync();
        }
        if (publisherConnection != null) {
            publisherConnection.closeAsync();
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
                if (subscriptions == 0 && readerConnection != null) {
                    readerConnection.closeAsync();
                }
            }
        }
    }
}
