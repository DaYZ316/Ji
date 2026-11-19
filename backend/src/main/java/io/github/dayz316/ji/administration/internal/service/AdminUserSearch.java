package io.github.dayz316.ji.administration.internal.service;

import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.identity.api.UserManagement;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.membership.api.MembershipAdministration;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.MembershipView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class AdminUserSearch {
    private final UserDirectory users;
    private final MembershipQueries memberships;
    private final MembershipAdministration membershipChanges;
    private final UserManagement management;

    public AdminUserSearch(UserDirectory users, MembershipQueries memberships,
                           MembershipAdministration membershipChanges, UserManagement management) {
        this.users = users;
        this.memberships = memberships;
        this.membershipChanges = membershipChanges;
        this.management = management;
    }

    @Transactional(readOnly = true)
    public Result list(String query, int page, int size, UserStatus status) {
        var found = users.search(query, page, size, status);
        var tiers = memberships.tiersFor(found.items().stream().map(UserDirectory.UserSummary::id).toList());
        var rows = found.items().stream()
            .map(u -> new Row(u.id(), u.username(), u.role(), tiers.get(u.id()), u.createdAt(), u.nickname(), u.avatarUrl(), u.status())).toList();
        return new Result(rows, found.page(), found.size(), found.totalElements(), found.totalPages());
    }

    @Transactional(readOnly = true)
    public Detail detail(UUID id) {
        return new Detail(management.detail(id), memberships.current(id));
    }

    @Transactional
    public Detail changeStatus(UUID actor, UUID id, UserStatus status, String reason) {
        management.changeStatus(actor, id, status, reason);
        return detail(id);
    }

    @Transactional
    public Detail changeMembership(UUID actor, UUID id, MembershipTier tier) {
        management.detail(id);
        membershipChanges.change(id, tier, "管理员调整会员等级（操作者 " + actor + "）");
        return detail(id);
    }

    public record Detail(UserManagement.Detail user, MembershipView membership) {
    }

    public record Row(UUID id, String username, UserRole role, MembershipTier tier, Instant createdAt, String nickname,
                      String avatarUrl, UserStatus status) {
    }

    public record Result(List<Row> items, int page, int size, long totalElements, int totalPages) {
    }
}
