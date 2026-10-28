package io.github.dayz316.ji.identity.internal.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@Profile("!identity-cli & !membership-cli")
@ConditionalOnProperty(name = "app.auth.cleanup.enabled", havingValue = "true", matchIfMissing = true)
public class AuthCleanupConfiguration {
}
