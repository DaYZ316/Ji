package io.github.dayz316.ji.shared.internal.config;

import org.springframework.stereotype.Component;

/**
 * Fails startup on invalid rate-limit or request-body size boundaries.
 */
@Component
public class SecurityHardeningValidation {
    public SecurityHardeningValidation(SecurityHardeningProperties properties) {
        properties.validate();
    }
}
