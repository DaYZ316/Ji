package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class DefaultUserDirectory implements UserDirectory {
    private final UserMapper users;

    public DefaultUserDirectory(UserMapper users) {
        this.users = users;
    }

    @Override
    @Transactional(readOnly = true)
    public UserPage search(String query, int page, int size, UserStatus status) {
        if (page < 0 || size < 1 || size > 100 || query.length() > 128 || (long) page * size > Integer.MAX_VALUE) {
            throw new ApiProblem(400, "INVALID_PAGINATION", "problem.invalidPagination");
        }
        String escaped = query.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        var filter = Wrappers.lambdaQuery(UserAccount.class)
            .select(UserAccount::getId, UserAccount::getUsername, UserAccount::getRole, UserAccount::getCreatedAt, UserAccount::getNickname, UserAccount::getAvatarUrl, UserAccount::getStatus)
            .eq(status != null, UserAccount::getStatus, status)
            .like(UserAccount::getNormalizedUsername, escaped)
            .orderByDesc(UserAccount::getCreatedAt, UserAccount::getId);
        var found = users.selectPage(new Page<>((long) page + 1, size), filter);
        var items = found.getRecords().stream().map(u -> new UserSummary(u.id, u.username, u.role, u.createdAt, u.nickname, u.avatarUrl, u.status)).toList();
        return new UserPage(items, page, size, found.getTotal(), Math.toIntExact(found.getPages()));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> usernamesFor(Collection<UUID> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        var rows = users.selectList(Wrappers.lambdaQuery(UserAccount.class)
            .select(UserAccount::getId, UserAccount::getUsername)
            .in(UserAccount::getId, userIds));
        Map<UUID, String> map = new HashMap<>(rows.size());
        for (var row : rows) {
            map.put(row.id, row.username);
        }
        return Map.copyOf(map);
    }

    @Override
    @Transactional(readOnly = true)
    public String language(UUID userId) {
        var row = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).select(UserAccount::getLocale).eq(UserAccount::getId, userId));
        return row == null ? null : row.locale;
    }

    @Override
    @Transactional(readOnly = true)
    public UserRole role(UUID userId) {
        var row = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).select(UserAccount::getRole).eq(UserAccount::getId, userId));
        if (row == null) {
            throw new ApiProblem(404, "USER_NOT_FOUND", "problem.userNotFound");
        }
        return row.role;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void lockExisting(UUID userId) {
        if (users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE")) == null) {
            throw new ApiProblem(404, "USER_NOT_FOUND", "problem.userNotFound");
        }
    }
}
