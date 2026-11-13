package io.github.dayz316.ji.identity.internal.service;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.mockito.Mockito.*;

class AuthCleanupJobTests {
    final AuthCleanupService cleanup = mock(AuthCleanupService.class);
    final Instant now = Instant.parse("2026-10-29T00:00:00Z");
    final Instant cutoff = now.minus(Duration.ofDays(7));
    final AuthCleanupJob job = new AuthCleanupJob(cleanup, Clock.fixed(now, ZoneOffset.UTC),
        new io.micrometer.core.instrument.simple.SimpleMeterRegistry());

    @Test
    void capsWorkAndProcessesFlowsBeforeSessions() {
        when(cleanup.expiredFlows(now)).thenReturn(500);
        when(cleanup.expiredSessions(cutoff)).thenReturn(500, 1);
        job.run();
        var order = inOrder(cleanup);
        order.verify(cleanup, times(10)).expiredFlows(now);
        order.verify(cleanup, times(2)).expiredSessions(cutoff);
        order.verify(cleanup).revokedSessions(cutoff);
        verifyNoMoreInteractions(cleanup);
    }

    @Test
    void failedCategoryStopsItsBatchesAndDoesNotDisableLaterRuns() {
        when(cleanup.expiredFlows(now)).thenThrow(new IllegalStateException("test failure")).thenReturn(0);
        job.run();
        job.run();
        verify(cleanup, times(2)).expiredFlows(now);
        verify(cleanup, times(2)).expiredSessions(cutoff);
        verify(cleanup, times(2)).revokedSessions(cutoff);
    }
}
