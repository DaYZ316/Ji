package io.github.dayz316.ji.ai.internal.config;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.PlanningService;
import io.github.dayz316.ji.ai.internal.service.ResearchService;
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
    public AiCleanupConfiguration(AiService ai,PlanningService planning,ResearchService research) { this.ai=ai; this.planning=planning; this.research=research; }
    @Scheduled(initialDelay=60000,fixedDelayString="${app.ai.cleanup.interval:1h}")
    public void cleanup() { ai.cleanup(); planning.cleanup(); research.cleanup(); }
}
