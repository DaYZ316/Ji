package io.github.dayz316.ji.ai.internal.config;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AiSseLimitsTests {
    @Test
    void instanceAndUserCapsAreReleasedExactlyOnce() {
        var meters = new io.micrometer.core.instrument.simple.SimpleMeterRegistry();
        var limits = new AiSseLimits(new AiProperties(null, null, null, null,
            new AiProperties.Stream(false, "", "", 2, 1, java.time.Duration.ofSeconds(10)), null, null, null, null), meters);
        var first = UUID.randomUUID();
        var second = UUID.randomUUID();
        var one = limits.acquire(first);
        assertThrows(ApiProblem.class, () -> limits.acquire(first));
        var two = limits.acquire(second);
        assertThrows(ApiProblem.class, () -> limits.acquire(UUID.randomUUID()));
        assertEquals(2.0, meters.get("ji.ai.sse.connections").gauge().value());
        assertEquals(2.0, meters.get("ji.ai.sse.rejected").counter().count());
        one.close();
        one.close();
        assertThrows(ApiProblem.class, () -> limits.acquire(second));
        two.close();
        var replacement = limits.acquire(second);
        replacement.close();
        var three = limits.acquire(first);
        three.close();
        assertEquals(0.0, meters.get("ji.ai.sse.connections").gauge().value());
    }

    @Test
    void shutdownRejectsNewSubscriptionsWithoutReleasingOthers() {
        var limits = new AiSseLimits(new AiProperties(null, null, null, null,
            new AiProperties.Stream(false, "", "", 2, 1, java.time.Duration.ofSeconds(10)), null, null, null, null),
            new io.micrometer.core.instrument.simple.SimpleMeterRegistry());
        var lease = limits.acquire(UUID.randomUUID());
        limits.close();
        assertEquals(503, assertThrows(ApiProblem.class, () -> limits.acquire(UUID.randomUUID())).status);
        lease.close();
    }
}
