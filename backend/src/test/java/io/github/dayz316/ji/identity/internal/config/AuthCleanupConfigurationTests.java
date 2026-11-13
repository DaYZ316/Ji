package io.github.dayz316.ji.identity.internal.config;

import io.github.dayz316.ji.identity.internal.service.AuthCleanupJob;
import io.github.dayz316.ji.identity.internal.service.AuthCleanupService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor;

import java.time.Clock;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

class AuthCleanupConfigurationTests {
    final ApplicationContextRunner runner = new ApplicationContextRunner()
        .withUserConfiguration(AuthCleanupConfiguration.class, AuthCleanupJob.class)
        .withBean(AuthCleanupService.class, () -> mock(AuthCleanupService.class))
        .withBean(Clock.class, Clock::systemUTC)
        .withBean(io.micrometer.core.instrument.MeterRegistry.class,
            io.micrometer.core.instrument.simple.SimpleMeterRegistry::new);

    @Test
    void enabledByDefaultAndCanBeDisabled() {
        runner.run(context -> {
            assertEquals(1, context.getBeansOfType(AuthCleanupJob.class).size());
            assertEquals(1, context.getBeansOfType(ScheduledAnnotationBeanPostProcessor.class).size());
        });
        runner.withPropertyValues("app.auth.cleanup.enabled=false").run(context -> {
            assertTrue(context.getBeansOfType(AuthCleanupJob.class).isEmpty());
            assertTrue(context.getBeansOfType(ScheduledAnnotationBeanPostProcessor.class).isEmpty());
        });
    }

    @Test
    void cliProfilesNeverStartScheduledCleanupEvenWhenEnabled() {
        for (String profile : new String[]{"identity-cli", "membership-cli"}) {
            runner.withInitializer(context -> context.getEnvironment().setActiveProfiles(profile))
                .withPropertyValues("app.auth.cleanup.enabled=true").run(context -> {
                    assertTrue(context.getBeansOfType(AuthCleanupJob.class).isEmpty());
                    assertTrue(context.getBeansOfType(ScheduledAnnotationBeanPostProcessor.class).isEmpty());
                });
        }
    }
}
