package io.github.dayz316.ji.identity.api;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * User summaries and locking without exposing account persistence.
 */
public interface UserDirectory {
    UserPage search(String query, int page, int size, UserStatus status);

    Map<UUID, String> usernamesFor(Collection<UUID> userIds);

    /**
     * The account's saved interface language, or null when the user has never chosen one.
     */
    String language(UUID userId);

    /**
     * The account's current role. Authorization decisions must read it from the database rather
     * than trusting a client-supplied value or a stale token claim.
     */
    UserRole role(UUID userId);

    /**
     * Requires an existing transaction; holds the user lock until it completes.
     */
    void lockExisting(UUID userId);

    record UserSummary(UUID id, String username, UserRole role, Instant createdAt, String nickname, String avatarUrl,
                       UserStatus status) {
    }

    record UserPage(List<UserSummary> items, int page, int size, long totalElements, int totalPages) {
    }
}
