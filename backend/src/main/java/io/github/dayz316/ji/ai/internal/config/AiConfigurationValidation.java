package io.github.dayz316.ji.ai.internal.config;

import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

/**
 * Fails startup on contradictory AI limits and resource settings.
 */
@Component
public class AiConfigurationValidation {
    public AiConfigurationValidation(AiProperties properties, Environment environment) {
        properties.validate(environment.acceptsProfiles(Profiles.of("prod")));
    }
}
