package io.github.dayz316.ji.identity.internal.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;

/**
 * Optional Redis cache for user profile projections; never stores authorization state.
 */
@ConfigurationProperties("app.identity.profile-cache")
@Validated
public record ProfileCacheProperties(boolean enabled, String namespace, Duration ttl, String redisUrl) {
    public ProfileCacheProperties {
        namespace = namespace == null ? "ji:dev" : namespace.strip();
        ttl = ttl == null ? Duration.ofSeconds(60) : ttl;
        redisUrl = redisUrl == null ? "" : redisUrl.strip();
    }

    public void validate() {
        if (ttl.compareTo(Duration.ofSeconds(1)) < 0 || ttl.compareTo(Duration.ofMinutes(5)) > 0) {
            throw new IllegalStateException("USER_PROFILE_CACHE_TTL must be between 1s and 5m");
        }
        if (enabled && redisUrl.isBlank()) {
            throw new IllegalStateException("启用资料缓存需要 REDIS_URL");
        }
        if (enabled && !namespace.matches("[a-zA-Z0-9:_-]+")) {
            throw new IllegalStateException("USER_PROFILE_CACHE_NAMESPACE must contain only letters, digits, ':', '_' or '-'");
        }
    }

    public String prefix() {
        return namespace + ":user-profile:v1:";
    }

    @Override
    public String toString() {
        return "ProfileCacheProperties[enabled=" + enabled + ", namespace=" + namespace + ", ttl=" + ttl + ", redisUrl=<redacted>]";
    }
}
