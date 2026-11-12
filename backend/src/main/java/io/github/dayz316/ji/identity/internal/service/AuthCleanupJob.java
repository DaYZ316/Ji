package io.github.dayz316.ji.identity.internal.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.function.IntSupplier;

@Component
@Profile("!identity-cli & !membership-cli")
@ConditionalOnProperty(name = "app.auth.cleanup.enabled", havingValue = "true", matchIfMissing = true)
public class AuthCleanupJob {
    private static final Logger log = LoggerFactory.getLogger(AuthCleanupJob.class);
    private final AuthCleanupService cleanup;
    private final Clock clock;

    public AuthCleanupJob(AuthCleanupService cleanup, Clock clock) {
        this.cleanup = cleanup;
        this.clock = clock;
    }

    @Scheduled(initialDelay = 60_000, fixedDelayString = "${app.auth.cleanup.interval:1h}")
    public void run() {
        var now = clock.instant();
        var cutoff = now.minus(Duration.ofDays(7));
        clean("oauth_flow", () -> cleanup.expiredFlows(now));
        clean("expired_session", () -> cleanup.expiredSessions(cutoff));
        clean("revoked_session", () -> cleanup.revokedSessions(cutoff));
    }

    private void clean(String category, IntSupplier batch) {
        long start = System.nanoTime();
        int deleted = 0;
        try {
            for (int i = 0; i < 10; i++) {
                int count = batch.getAsInt();
                deleted += count;
                if (count < 500) break;
            }
            if (deleted > 0) log.info("Auth cleanup category={} deleted={} elapsedMs={}", category, deleted,
                Duration.ofNanos(System.nanoTime() - start).toMillis());
        } catch (RuntimeException exception) {
            // Database exception messages can contain statement parameters; log only the error type.
            log.error("Auth cleanup failed category={} deleted={} elapsedMs={} errorType={}", category, deleted,
                Duration.ofNanos(System.nanoTime() - start).toMillis(), exception.getClass().getSimpleName());
        }
    }
}
