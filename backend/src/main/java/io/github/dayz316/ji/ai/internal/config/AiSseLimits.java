package io.github.dayz316.ji.ai.internal.config;

import io.github.dayz316.ji.shared.api.ApiProblem;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Metrics;
import org.springframework.stereotype.Component;

import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Per-instance protection for both SSE families; it is not cluster-wide rate limiting.
 */
@Component
public class AiSseLimits implements AutoCloseable {
    private final Semaphore instance;
    private final ConcurrentHashMap<UUID, AtomicInteger> perUser = new ConcurrentHashMap<>();
    private final int max;
    private final int maxPerUser;
    private final MeterRegistry meters;
    private final io.micrometer.core.instrument.Gauge connectionsGauge;
    private volatile boolean closed;

    @org.springframework.beans.factory.annotation.Autowired
    public AiSseLimits(AiProperties properties, MeterRegistry meters) {
        var stream = properties.stream();
        this.max = stream.maxConnections();
        this.instance = new Semaphore(max);
        this.maxPerUser = stream.maxConnectionsPerUser();
        this.meters = meters;
        this.connectionsGauge = io.micrometer.core.instrument.Gauge.builder("ji.ai.sse.connections", this,
            AiSseLimits::active).register(meters);
    }

    /**
     * Test/support constructor without a Spring meter registry.
     */
    public AiSseLimits(AiProperties properties) {
        this(properties, Metrics.globalRegistry);
    }

    public Lease acquire(UUID user) {
        if (closed) {
            throw new ApiProblem(503, "AI_UPSTREAM_BUSY", "problem.ai.AI_UPSTREAM_BUSY").retryAfter(5);
        }
        if (!instance.tryAcquire()) {
            throw limit();
        }
        var count = perUser.computeIfAbsent(user, ignored -> new AtomicInteger());
        synchronized (count) {
            if (count.get() >= maxPerUser) {
                instance.release();
                if (count.get() == 0) {
                    perUser.remove(user, count);
                }
                throw limit();
            }
            count.incrementAndGet();
        }
        return new Lease(user, count);
    }

    private ApiProblem limit() {
        Counter.builder("ji.ai.sse.rejected").register(meters).increment();
        return new ApiProblem(429, "AI_STREAM_LIMIT", "problem.ai.AI_STREAM_LIMIT").retryAfter(5);
    }

    public int active() {
        return max - instance.availablePermits();
    }

    @Override
    public void close() {
        closed = true;
        meters.remove(connectionsGauge);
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
            if (!released.compareAndSet(false, true)) {
                return;
            }
            synchronized (count) {
                if (count.decrementAndGet() == 0) {
                    perUser.remove(user, count);
                }
            }
            instance.release();
        }
    }
}
