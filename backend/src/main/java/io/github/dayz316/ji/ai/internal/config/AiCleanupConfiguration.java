package io.github.dayz316.ji.ai.internal.config;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.PlanningService;
import io.github.dayz316.ji.ai.internal.service.ResearchService;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.context.annotation.*;
import org.springframework.scheduling.annotation.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
@Configuration(proxyBeanMethods=false)
@EnableScheduling
@Profile("!identity-cli & !membership-cli")
@ConditionalOnProperty(name="app.ai.cleanup.enabled",havingValue="true",matchIfMissing=true)
public class AiCleanupConfiguration {
    private final AiService ai;
    private final PlanningService planning;
    private final ResearchService research;
    private final MeterRegistry meters;
    public AiCleanupConfiguration(AiService ai,PlanningService planning,ResearchService research,MeterRegistry meters) {
        this.ai=ai; this.planning=planning; this.research=research; this.meters=meters;
    }
    @Scheduled(initialDelay=60000,fixedDelayString="${app.ai.cleanup.interval:1h}")
    public void cleanup() {
        long start=System.nanoTime();
        try { ai.cleanup(); planning.cleanup(); research.cleanup(); }
        finally { Timer.builder("ji.ai.cleanup.duration").register(meters)
            .record(System.nanoTime()-start,java.util.concurrent.TimeUnit.NANOSECONDS); }
    }
}
