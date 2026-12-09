package io.github.dayz316.ji.shared.internal.config;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.identity.internal.config.AvatarStorageProperties;
import io.github.dayz316.ji.identity.internal.config.ProfileCacheProperties;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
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
        var avatar = bind(environment, "app.identity.avatar-storage", AvatarStorageProperties.class);
        var security = bind(environment, "app.security", SecurityHardeningProperties.class);
        ai.validate();
        auth.validate(false);
        cache.validate();
        avatar.validate(false);
        security.validate();
        assertEquals(4, ai.tasks().maxConcurrency());
        assertEquals(Duration.ofSeconds(1), ai.tasks().pollInterval());
        assertEquals(8, ai.upstream().maxConcurrency());
        assertEquals(Duration.ofSeconds(10), ai.upstream().connectTimeout());
        assertEquals(Duration.ofSeconds(120), ai.upstream().requestTimeout());
        assertEquals(64, ai.stream().maxConnections());
        assertEquals(8, ai.stream().maxConnectionsPerUser());
        assertEquals(Duration.ofSeconds(10), ai.stream().heartbeatInterval());
        assertEquals(Duration.ofSeconds(60), cache.ttl());
        assertFalse(avatar.enabled());
        assertEquals("avatars", avatar.keyPrefix());
        assertEquals("auto", avatar.region());
        assertEquals(Duration.ofHours(1), auth.cleanup().interval());
        assertTrue(security.rateLimit().enabled());
        assertEquals(0, security.rateLimit().trustProxyHops());
        assertEquals(5, security.rateLimit().register().maxRequests());
        assertEquals(10, security.rateLimit().avatarWrite().maxRequests());
        assertEquals(262_144L, security.bodyLimit().defaultMaxBytes());
        assertEquals(4_194_304L, security.bodyLimit().mealParseMaxBytes());
        assertEquals(2_097_152L, security.bodyLimit().avatarMaxBytes());
    }

    @Test
    void environmentOverridesBecomeTypedValues() throws Exception {
        var environment = environment()
            .withProperty("AI_TASK_MAX_CONCURRENCY", "9")
            .withProperty("AI_SSE_MAX_CONNECTIONS_PER_USER", "2")
            .withProperty("AI_LIMIT_FREE_BYOK", "3")
            .withProperty("USER_PROFILE_CACHE_TTL", "90s")
            .withProperty("SECURITY_TRUST_PROXY_HOPS", "1")
            .withProperty("RATE_LIMIT_REGISTER_MAX", "8")
            .withProperty("RATE_LIMIT_AVATAR_WRITE_MAX", "4")
            .withProperty("BODY_LIMIT_MEAL_PARSE_BYTES", "5242880")
            .withProperty("BODY_LIMIT_AVATAR_BYTES", "3145728")
            .withProperty("AVATAR_STORAGE_ENABLED", "true")
            .withProperty("AVATAR_R2_ENDPOINT", "https://acct.r2.cloudflarestorage.com")
            .withProperty("AVATAR_R2_BUCKET", "ji-avatars")
            .withProperty("AVATAR_R2_ACCESS_KEY_ID", "access-id")
            .withProperty("AVATAR_R2_SECRET_ACCESS_KEY", "secret-key")
            .withProperty("AVATAR_PUBLIC_BASE_URL", "https://cdn.ji.example");
        var ai = bind(environment, "app.ai", AiProperties.class);
        var cache = bind(environment, "app.identity.profile-cache", ProfileCacheProperties.class);
        var avatar = bind(environment, "app.identity.avatar-storage", AvatarStorageProperties.class);
        var security = bind(environment, "app.security", SecurityHardeningProperties.class);
        avatar.validate(true);
        security.validate();
        assertEquals(9, ai.tasks().maxConcurrency());
        assertEquals(3, ai.limits().free().byok());
        assertEquals(2, ai.stream().maxConnectionsPerUser());
        assertEquals(Duration.ofSeconds(90), cache.ttl());
        assertTrue(avatar.enabled());
        assertEquals("ji-avatars", avatar.bucket());
        assertEquals("https://cdn.ji.example", avatar.publicBaseUrl());
        assertEquals(1, security.rateLimit().trustProxyHops());
        assertEquals(8, security.rateLimit().register().maxRequests());
        assertEquals(4, security.rateLimit().avatarWrite().maxRequests());
        assertEquals(5_242_880L, security.bodyLimit().mealParseMaxBytes());
        assertEquals(3_145_728L, security.bodyLimit().avatarMaxBytes());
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
        var localProd = bind(environment().withProperty("AI_ALLOW_LOCAL_API", "true"), "app.ai", AiProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, () -> localProd.validate(true)).getMessage()
            .contains("AI_ALLOW_LOCAL_API"));
        var proxyHops = bind(environment().withProperty("SECURITY_TRUST_PROXY_HOPS", "11"),
            "app.security", SecurityHardeningProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, proxyHops::validate).getMessage()
            .contains("SECURITY_TRUST_PROXY_HOPS"));
        var maxKeys = bind(environment().withProperty("RATE_LIMIT_MAX_KEYS", "10"),
            "app.security", SecurityHardeningProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, maxKeys::validate).getMessage()
            .contains("RATE_LIMIT_MAX_KEYS"));
        var bodyLimit = bind(environment().withProperty("BODY_LIMIT_MEAL_PARSE_BYTES", "1024"),
            "app.security", SecurityHardeningProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, bodyLimit::validate).getMessage()
            .contains("BODY_LIMIT_MEAL_PARSE_BYTES"));
        var avatarLimit = bind(environment().withProperty("BODY_LIMIT_AVATAR_BYTES", "1024"),
            "app.security", SecurityHardeningProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, avatarLimit::validate).getMessage()
            .contains("BODY_LIMIT_AVATAR_BYTES"));
        var avatarMissingEndpoint = bind(environment().withProperty("AVATAR_STORAGE_ENABLED", "true"),
            "app.identity.avatar-storage", AvatarStorageProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, () -> avatarMissingEndpoint.validate(true))
            .getMessage().contains("AVATAR_R2_ENDPOINT"));
        var avatarMissingKey = bind(environment()
                .withProperty("AVATAR_STORAGE_ENABLED", "true")
                .withProperty("AVATAR_R2_ENDPOINT", "https://acct.r2.cloudflarestorage.com")
                .withProperty("AVATAR_R2_BUCKET", "ji-avatars"),
            "app.identity.avatar-storage", AvatarStorageProperties.class);
        assertTrue(assertThrows(IllegalStateException.class, () -> avatarMissingKey.validate(true))
            .getMessage().contains("AVATAR_R2_ACCESS_KEY_ID"));
    }

    @Test
    void featureFlagsValidateOnlyWhatTheyEnable() throws Exception {
        var disabled = bind(environment(), "app.ai", AiProperties.class);
        assertDoesNotThrow(() -> disabled.validate());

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
            .withProperty("TAVILY_API_KEY", "sentinel-tavily")
            .withProperty("AVATAR_R2_ACCESS_KEY_ID", "sentinel-r2-id")
            .withProperty("AVATAR_R2_SECRET_ACCESS_KEY", "sentinel-r2-secret");
        var ai = bind(environment, "app.ai", AiProperties.class);
        var auth = bind(environment, "app.auth", AuthProperties.class);
        var avatar = bind(environment, "app.identity.avatar-storage", AvatarStorageProperties.class);
        assertFalse(ai.toString().contains("sentinel-tavily"));
        assertFalse(ai.toString().contains("AAAAAAAA"));
        assertFalse(auth.toString().contains("sentinel-secret"));
        assertFalse(auth.toString().contains("dGVzdC"));
        assertFalse(avatar.toString().contains("sentinel-r2-id"));
        assertFalse(avatar.toString().contains("sentinel-r2-secret"));
    }
}
