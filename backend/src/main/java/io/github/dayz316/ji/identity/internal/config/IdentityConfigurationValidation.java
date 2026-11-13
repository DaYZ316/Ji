package io.github.dayz316.ji.identity.internal.config;

import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

/**
 * Fails startup on contradictory authentication settings, after all properties have been bound.
 */
@Component
public class IdentityConfigurationValidation {
    public IdentityConfigurationValidation(AuthProperties auth, ProfileCacheProperties cache, Environment environment) {
        auth.validate(environment.acceptsProfiles(Profiles.of("prod")));
        cache.validate();
    }
}
