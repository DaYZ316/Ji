package io.github.dayz316.ji.shared.internal.config;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.identity.internal.config.ProfileCacheProperties;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.env.MockEnvironment;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

class ConfigurationBindingTests {
    private MockEnvironment environment() throws Exception {
        var environment = new MockEnvironment();
        var loader = new YamlPropertySourceLoader();
        for (var source : loader.load("application", new ClassPathResource("application.yml")))
            environment.getPropertySources().addLast(source);
        return environment;
    }

    private <T> T bind(MockEnvironment environment, String prefix, Class<T> type) {
        return Binder.get(environment)
            .bind(prefix, Bindable.of(type)).orElseThrow(() -> new IllegalStateException("missing " + prefix));
    }

    @Test
    void defaultsComeFromTheSharedYaml() throws Exception {
        var environment = environment();
        var ai = bind(environment, "app.ai", AiProperties.class);
        var auth = bind(environment, "app.auth", AuthProperties.class);
        var cache = bind(environment, "app.identity.profile-cache", ProfileCacheProperties.class);
        ai.validate();
        auth.validate(false);
        cache.validate();
        assertEquals(4, ai.tasks().maxConcurrency());
        assertEquals(Duration.ofSeconds(1), ai.tasks().pollInterval());
        assertEquals(8, ai.upstream().maxConcurrency());
        assertEquals(Duration.ofSeconds(10), ai.upstream().connectTimeout());
        assertEquals(Duration.ofSeconds(120), ai.upstream().requestTimeout());
        assertEquals(64, ai.stream().maxConnections());
        assertEquals(4, ai.stream().maxConnectionsPerUser());
        assertEquals(Duration.ofSeconds(10), ai.stream().heartbeatInterval());
        assertEquals(Duration.ofSeconds(60), cache.ttl());
        assertEquals(Duration.ofHours(1), auth.cleanup().interval());
    }

    @Test
    void environmentOverridesBecomeTypedValues() throws Exception {
        var environment = environment()
            .withProperty("AI_TASK_MAX_CONCURRENCY", "9")
            .withProperty("AI_SSE_MAX_CONNECTIONS_PER_USER", "2")
            .withProperty("AI_LIMIT_FREE_BYOK", "3")
            .withProperty("USER_PROFILE_CACHE_TTL", "90s");
        var ai = bind(environment, "app.ai", AiProperties.class);
        var cache = bind(environment, "app.identity.profile-cache", ProfileCacheProperties.class);
        assertEquals(9, ai.tasks().maxConcurrency());
        assertEquals(3, ai.limits().free().byok());
        assertEquals(2, ai.stream().maxConnectionsPerUser());
        assertEquals(Duration.ofSeconds(90), cache.ttl());
    }

    @Test
    void invalidAndContradictoryValuesFailClosed() throws Exception {
        var ai = bind(environment().withProperty("AI_TASK_MAX_CONCURRENCY", "99"), "app.ai", AiProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, ai::validate).getMessage().contains("AI_TASK_MAX_CONCURRENCY"));
        var timeout = bind(environment().withProperty("AI_UPSTREAM_CONNECT_TIMEOUT", "3m"),
            "app.ai", AiProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, timeout::validate).getMessage()
            .contains("AI_UPSTREAM_CONNECT_TIMEOUT"));
        var stream = bind(environment().withProperty("AI_SSE_MAX_CONNECTIONS_PER_USER", "65"),
            "app.ai", AiProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, stream::validate).getMessage()
            .contains("AI_SSE_MAX_CONNECTIONS_PER_USER"));
    }

    @Test
    void featureFlagsValidateOnlyWhatTheyEnable() throws Exception {
        var disabled = bind(environment(), "app.ai", AiProperties.class);
        assertDoesNotThrow(disabled::validate);

        var builtin = bind(environment().withProperty("AI_BUILTIN_ENABLED", "true"), "app.ai", AiProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, builtin::validate).getMessage()
            .contains("AI_BUILTIN_API_KEY"));

        var research = bind(environment().withProperty("AI_RESEARCH_ENABLED", "true"), "app.ai", AiProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, research::validate).getMessage()
            .contains("TAVILY_API_KEY"));

        var stream = bind(environment().withProperty("AI_CHAT_STREAM_ENABLED", "true"), "app.ai", AiProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, stream::validate).getMessage().contains("REDIS_URL"));
    }

    @Test
    void partialOAuthNamesTheMissingVariables() throws Exception {
        var auth = bind(environment().withProperty("GITHUB_OAUTH_CLIENT_ID", "client"),
            "app.auth", AuthProperties.class);
        var failure = assertThrows(IllegalStateException.class, () -> auth.validate(false));
        assertTrue(failure.getMessage().contains("GITHUB_OAUTH_CLIENT_SECRET"));
        assertTrue(failure.getMessage().contains("GITHUB_OAUTH_CALLBACK_URL"));
        assertFalse(failure.getMessage().contains("client"));
    }

    @Test
    void secretsNeverAppearInConfigurationToString() throws Exception {
        var environment = environment()
            .withProperty("AI_ENCRYPTION_KEY", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
            .withProperty("AUTH_SIGNING_KEY", "dGVzdC1vbmx5LXJhbmRvbS1rZXktMzItYnl0ZXMtbG9uZyE=")
            .withProperty("GITHUB_OAUTH_CLIENT_SECRET", "sentinel-secret")
            .withProperty("TAVILY_API_KEY", "sentinel-tavily");
        var ai = bind(environment, "app.ai", AiProperties.class);
        var auth = bind(environment, "app.auth", AuthProperties.class);
        assertFalse(ai.toString().contains("sentinel-tavily"));
        assertFalse(ai.toString().contains("AAAAAAAA"));
        assertFalse(auth.toString().contains("sentinel-secret"));
        assertFalse(auth.toString().contains("dGVzdC"));
    }
}
