package io.github.dayz316.ji.ai.internal.config;

import io.github.dayz316.ji.ai.internal.service.AiEditService;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.PlanningService;
import io.github.dayz316.ji.ai.internal.service.ResearchService;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@Profile("!identity-cli & !membership-cli")
@ConditionalOnProperty(name = "app.ai.cleanup.enabled", havingValue = "true", matchIfMissing = true)
public class AiCleanupConfiguration {
    private final AiService ai;
    private final AiEditService aiEdit;
    private final PlanningService planning;
    private final ResearchService research;
    private final MeterRegistry meters;

    public AiCleanupConfiguration(AiService ai, AiEditService aiEdit, PlanningService planning, ResearchService research, MeterRegistry meters) {
        this.ai = ai;
        this.aiEdit = aiEdit;
        this.planning = planning;
        this.research = research;
        this.meters = meters;
    }

    @Scheduled(initialDelay = 60000, fixedDelayString = "${app.ai.cleanup.interval:1h}")
    public void cleanup() {
        long start = System.nanoTime();
        try {
            ai.cleanup();
            aiEdit.cleanup();
            planning.cleanup();
            research.cleanup();
        } finally {
            Timer.builder("ji.ai.cleanup.duration").register(meters)
                .record(System.nanoTime() - start, java.util.concurrent.TimeUnit.NANOSECONDS);
        }
    }
}
