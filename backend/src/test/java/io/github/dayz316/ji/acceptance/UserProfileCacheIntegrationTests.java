package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.mapper.UserProfileMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.utility.DockerImageName;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

// Reuse the complete user-module regression with caching enabled and an isolated Redis.
class UserProfileCacheIntegrationTests extends UserModuleTests {
    static final GenericContainer<?> REDIS = new GenericContainer<>(DockerImageName.parse("redis:7-alpine"))
        .withExposedPorts(6379);

    static {
        REDIS.start();
    }

    @Autowired
    StringRedisTemplate redis;
    @MockitoSpyBean
    UserProfileMapper profileRows;

    @DynamicPropertySource
    static void cacheProperties(DynamicPropertyRegistry properties) {
        properties.add("app.identity.profile-cache.enabled", () -> true);
        properties.add("app.identity.profile-cache.namespace", () -> "ji:cache-test");
        properties.add("REDIS_URL", () -> "redis://" + REDIS.getHost() + ":" + REDIS.getMappedPort(6379));
    }

    String key(Browser user) {
        return "ji:cache-test:user-profile:v1:" + user.id;
    }

    @Test
    void readsHitRedisWritesEvictAndRolledBackWritesKeepTheCommittedCache() throws Exception {
        var user = new Browser();
        user.register();
        user.send("PUT", "/users/me/profile", Map.of("nickname", "原资料", "heightCm", 175.1, "weightKg", 65.25, "birthDate", "2000-01-02"), true);
        clearInvocations(profileRows);
        var first = user.send("GET", "/users/me/profile", null, false);
        var second = user.send("GET", "/users/me/profile", null, false);
        assertEquals(200, first.statusCode(), first.body());
        assertEquals(first.body(), second.body());
        verify(profileRows, times(1)).selectById(user.id);
        assertTrue(first.headers().firstValue("Cache-Control").orElseThrow().contains("no-store"));
        long ttl = redis.getExpire(key(user), TimeUnit.MILLISECONDS);
        assertTrue(ttl > 0 && ttl <= 60_000, "TTL=" + ttl);
        String cached = redis.opsForValue().get(key(user));
        assertThrows(IllegalStateException.class, () -> new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            profiles.save(user.id, "回滚", null, null, null, null);
            assertEquals("回滚", profiles.view(user.id).nickname());
            assertEquals(cached, redis.opsForValue().get(key(user)));
            throw new IllegalStateException("rollback");
        }));
        assertEquals(cached, redis.opsForValue().get(key(user)));
        var patch = user.send("PATCH", "/users/me/profile", Map.of("nickname", "新资料"), true);
        assertEquals("新资料", json(patch).get("nickname").asString());
        assertNull(redis.opsForValue().get(key(user)));
        assertEquals("新资料", json(user.send("GET", "/users/me/profile", null, false)).get("nickname").asString());
        identity.setOAuthAvatar(user.id, "https://example.com/avatar.png");
        assertNull(redis.opsForValue().get(key(user)));
        assertEquals("https://example.com/avatar.png", profiles.view(user.id).avatarUrl());
        var onboarding = user.send("PUT", "/users/me/onboarding/identity", Map.of("nickname", "引导"), true);
        assertEquals("BODY", json(onboarding).get("onboardingStep").asString());
        assertNull(redis.opsForValue().get(key(user)));
        user.send("GET", "/users/me/profile", null, false);
        var skipped = user.send("POST", "/users/me/onboarding/skip", null, true);
        assertEquals("COMPLETED", json(skipped).get("onboardingStep").asString());
        assertNull(redis.opsForValue().get(key(user)));
        user.send("GET", "/users/me/profile", null, false);
        redis.expire(key(user), Duration.ofMillis(1));
        Thread.sleep(20);
        assertFalse(Boolean.TRUE.equals(redis.hasKey(key(user))));
        clearInvocations(profileRows);
        profiles.view(user.id);
        verify(profileRows).selectById(user.id);
    }

    @Test
    void cacheCannotBypassDisabledAccountsOrRevokedSessions() throws Exception {
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        var user = new Browser();
        user.register();
        assertEquals(200, user.send("GET", "/users/me/profile", null, false).statusCode());
        management.changeStatus(admin.id, user.id, UserStatus.DISABLED, "缓存权限测试");
        assertEquals(401, user.send("GET", "/users/me/profile", null, false).statusCode());
        assertThrows(io.github.dayz316.ji.shared.api.ApiProblem.class, () -> profiles.view(user.id));
        management.changeStatus(admin.id, user.id, UserStatus.ACTIVE, "恢复");
        user.login(user.username);
        assertEquals(200, user.send("GET", "/users/me/profile", null, false).statusCode());
        user.send("POST", "/auth/logout", null, true);
        assertEquals(401, user.send("GET", "/users/me/profile", null, false).statusCode());
    }

    @Test
    void redisOutageKeepsProfileAndHealthAvailable() throws Exception {
        var user = new Browser();
        user.register();
        profiles.save(user.id, "可降级", null, null, null, null);
        profiles.view(user.id);
        var docker = REDIS.getDockerClient();
        docker.pauseContainerCmd(REDIS.getContainerId()).exec();
        try {
            assertEquals("可降级", profiles.view(user.id).nickname());
            assertEquals("可保存", profiles.save(user.id, "可保存", null, null, null, null).nickname());
            assertEquals(200, get("/actuator/health").statusCode());
            assertEquals(200, get("/actuator/health/liveness").statusCode());
        } finally {
            docker.unpauseContainerCmd(REDIS.getContainerId()).exec();
        }
    }
}
