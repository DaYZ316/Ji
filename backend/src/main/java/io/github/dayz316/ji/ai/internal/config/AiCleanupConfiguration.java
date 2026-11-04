package io.github.dayz316.ji.ai.internal.config;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.PlanningService;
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
    public AiCleanupConfiguration(AiService ai,PlanningService planning) { this.ai=ai; this.planning=planning; }
    @Scheduled(initialDelay=60000,fixedDelay=3600000)
    public void cleanup() { ai.cleanup(); planning.cleanup(); }
}
