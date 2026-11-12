package io.github.dayz316.ji.ai.internal.config;

import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Component;

import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/** Per-instance protection for both SSE families; it is not cluster-wide rate limiting. */
@Component
public class AiSseLimits implements AutoCloseable {
    private final Semaphore instance;
    private final ConcurrentHashMap<UUID, AtomicInteger> perUser = new ConcurrentHashMap<>();
    private final int max;
    private final int maxPerUser;
    private volatile boolean closed;

    public AiSseLimits(AiProperties properties) {
        var stream = properties.stream();
        this.max = stream.maxConnections();
        this.instance = new Semaphore(max);
        this.maxPerUser = stream.maxConnectionsPerUser();
    }

    public Lease acquire(UUID user) {
        if (closed) throw new ApiProblem(503, "AI_UPSTREAM_BUSY", "problem.ai.AI_UPSTREAM_BUSY").retryAfter(5);
        if (!instance.tryAcquire()) throw limit();
        var count = perUser.computeIfAbsent(user, ignored -> new AtomicInteger());
        synchronized (count) {
            if (count.get() >= maxPerUser) {
                instance.release();
                if (count.get() == 0) perUser.remove(user, count);
                throw limit();
            }
            count.incrementAndGet();
        }
        return new Lease(user, count);
    }

    private static ApiProblem limit() {
        return new ApiProblem(429, "AI_STREAM_LIMIT", "problem.ai.AI_STREAM_LIMIT").retryAfter(5);
    }

    public int active() {
        return max - instance.availablePermits();
    }

    @Override
    public void close() {
        closed = true;
    }

    public final class Lease implements AutoCloseable {
        private final UUID user;
        private final AtomicInteger count;
        private final AtomicBoolean released = new AtomicBoolean();

        private Lease(UUID user, AtomicInteger count) {
            this.user = user;
            this.count = count;
        }

        @Override
        public void close() {
            if (!released.compareAndSet(false, true)) return;
            synchronized (count) {
                if (count.decrementAndGet() == 0) perUser.remove(user, count);
            }
            instance.release();
        }
    }
}
