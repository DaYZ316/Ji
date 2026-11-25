package io.github.dayz316.ji.support;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.service.AiModels.Protocol;
import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.identity.internal.config.ProfileCacheProperties;

import java.time.Duration;

/**
 * Small typed configuration values for tests that do not start a Spring context.
 */
public final class TestConfig {
    private TestConfig() {
    }

    public static AiProperties.Upstream upstream(boolean allowLocal) {
        return new AiProperties.Upstream(allowLocal, 8, Duration.ofSeconds(10), Duration.ofSeconds(120));
    }

    public static AiProperties.Stream stream(boolean enabled, String namespace, String redisUrl) {
        return new AiProperties.Stream(enabled, namespace, redisUrl, 64, 4, Duration.ofSeconds(10));
    }

    public static AiProperties.Research research(boolean enabled, String key) {
        return new AiProperties.Research(enabled, key, 3, 6, 90, 30, 300, 7);
    }

    public static AiProperties properties(AiProperties.Upstream upstream) {
        return new AiProperties(null, upstream, null, null, null, null, null, null, null);
    }

    public static AiProperties properties(AiProperties.Stream stream) {
        return new AiProperties(null, null, null, null, stream, null, null, null, null);
    }

    public static ProfileCacheProperties profileCache(boolean enabled, String namespace, String redisUrl) {
        return new ProfileCacheProperties(enabled, namespace, Duration.ofSeconds(60), redisUrl);
    }

    public static AuthProperties auth(AuthProperties.OAuthProvider github, AuthProperties.OAuthProvider google) {
        return new AuthProperties("", false, null, github, google, null);
    }

    public static AuthProperties.OAuthProvider oauth(String clientId, String clientSecret, String callbackUrl) {
        return new AuthProperties.OAuthProvider(clientId, clientSecret, callbackUrl);
    }

    public static AiProperties.Builtin builtin(boolean enabled, String baseUrl, String key, String model) {
        return new AiProperties.Builtin(enabled, "迹内置 AI", baseUrl, key, model, Protocol.CHAT_COMPLETIONS, "", "");
    }
}
