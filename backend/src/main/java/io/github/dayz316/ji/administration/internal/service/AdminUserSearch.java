package io.github.dayz316.ji.administration.internal.service;

import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipTier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class AdminUserSearch {
    private final UserDirectory users;
    private final MembershipQueries memberships;

    public AdminUserSearch(UserDirectory users, MembershipQueries memberships) {
        this.users = users;
        this.memberships = memberships;
    }

    @Transactional(readOnly = true)
    public Result list(String query, int page, int size) {
        var found = users.search(query, page, size);
        var tiers = memberships.tiersFor(found.items().stream().map(UserDirectory.UserSummary::id).toList());
        var rows = found.items().stream()
            .map(u -> new Row(u.id(), u.username(), u.role(), tiers.get(u.id()), u.createdAt())).toList();
        return new Result(rows, found.page(), found.size(), found.totalElements(), found.totalPages());
    }

    public record Row(UUID id, String username, UserRole role, MembershipTier tier, Instant createdAt) {}

    public record Result(List<Row> items, int page, int size, long totalElements, int totalPages) {}
}
