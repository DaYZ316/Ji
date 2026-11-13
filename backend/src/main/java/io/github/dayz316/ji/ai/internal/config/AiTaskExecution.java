package io.github.dayz316.ji.ai.internal.config;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.service.TaskRunner;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Metrics;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Claims queued database rows and runs them on the dedicated task executor. The database remains
 * the queue; the local semaphore only limits this instance's actual work.
 */
@Configuration
@EnableScheduling
@Profile("!identity-cli & !membership-cli")
@ConditionalOnProperty(name = "app.ai.tasks.enabled", havingValue = "true", matchIfMissing = true)
public class AiTaskExecution implements AutoCloseable {
    private final AiPlanOperationMapper operations;
    private final TaskRunner runner;
    private final ExecutorService executor;
    private final Semaphore slots;
    private final int maxConcurrency;
    private final MeterRegistry meters;
    private final AtomicInteger running = new AtomicInteger();
    private final io.micrometer.core.instrument.Gauge runningGauge;
    private volatile boolean accepting = true;

    @org.springframework.beans.factory.annotation.Autowired
    public AiTaskExecution(AiPlanOperationMapper operations, TaskRunner runner, AiProperties properties,
                           @Qualifier("aiTaskExecutor") ExecutorService executor, MeterRegistry meters) {
        this.operations = operations;
        this.runner = runner;
        this.executor = executor;
        this.maxConcurrency = properties.tasks().maxConcurrency();
        this.slots = new Semaphore(maxConcurrency);
        this.meters = meters;
        this.runningGauge = io.micrometer.core.instrument.Gauge.builder("ji.ai.tasks.running", running,
            java.util.concurrent.atomic.AtomicInteger::get).register(meters);
    }

    /**
     * Test/support constructor without a Spring meter registry.
     */
    public AiTaskExecution(AiPlanOperationMapper operations, TaskRunner runner, AiProperties properties,
                           ExecutorService executor) {
        this(operations, runner, properties, executor, Metrics.globalRegistry);
    }

    @Scheduled(initialDelay = 1000, fixedDelayString = "${app.ai.tasks.poll-interval:1s}")
    public void dispatch() {
        if (!accepting) {
            return;
        }
        runner.recover();
        var queued = operations.selectList(new QueryWrapper<AiPlanOperation>().eq("status", 0).eq("stage", "QUEUED")
            .orderByAsc("created_at", "id").last("LIMIT " + maxConcurrency));
        for (var op : queued) {
            if (!accepting || !slots.tryAcquire()) {
                break;
            }
            if (!claim(op)) {
                slots.release();
                continue;
            }
            try {
                executor.submit(() -> {
                    running.incrementAndGet();
                    try {
                        runner.run(op.userId, op.sessionId, op.id, op.message);
                    } finally {
                        running.decrementAndGet();
                        slots.release();
                    }
                });
            } catch (RejectedExecutionException rejected) {
                slots.release();
                Counter.builder("ji.ai.tasks.rejected").register(meters).increment();
                restore(op);
            }
        }
    }

    private boolean claim(AiPlanOperation op) {
        return operations.update(null, new UpdateWrapper<AiPlanOperation>()
            .eq("id", op.id).eq("status", 0).eq("stage", "QUEUED").set("stage", "ASSESS")) == 1;
    }

    /**
     * Only the same still-queued operation may return to the database queue after a rejected submit.
     */
    private void restore(AiPlanOperation op) {
        operations.update(null, new UpdateWrapper<AiPlanOperation>()
            .eq("id", op.id).eq("status", 0).eq("stage", "ASSESS").set("stage", "QUEUED"));
    }

    @Override
    public void close() {
        accepting = false;
        meters.remove(runningGauge);
    }
}
