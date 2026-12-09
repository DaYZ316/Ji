package io.github.dayz316.ji.identity.internal.config;

import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

/**
 * Fails startup on contradictory authentication settings, after all properties have been bound.
 */
@Component
public class IdentityConfigurationValidation {
    public IdentityConfigurationValidation(AuthProperties auth, ProfileCacheProperties cache,
                                           AvatarStorageProperties avatarStorage, Environment environment) {
        boolean prod = environment.acceptsProfiles(Profiles.of("prod"));
        auth.validate(prod);
        cache.validate();
        avatarStorage.validate(prod);
    }
}
