package io.github.dayz316.ji.ai.internal.config;

import org.springframework.stereotype.Component;

/**
 * Fails startup on contradictory AI limits and resource settings.
 */
@Component
public class AiConfigurationValidation {
    public AiConfigurationValidation(AiProperties properties) {
        properties.validate();
    }
}
