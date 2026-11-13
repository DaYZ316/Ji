package io.github.dayz316.ji.identity.api;

import java.time.Instant;
import java.util.UUID;

/**
 * Account management without exposing private body measurements or persistence.
 */
public interface UserManagement {
    Detail detail(UUID userId);

    void changeStatus(UUID actorId, UUID userId, UserStatus status, String reason);

    record Detail(UUID id, String username, String nickname, UserRole role, UserStatus status,
                  Instant createdAt, Change latestStatusChange) {
    }

    record Change(UUID actorId, String actorUsername, UserStatus previousStatus, UserStatus status,
                  String reason, Instant createdAt) {
    }
}
