package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserManagement;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.entity.UserStatusChange;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserStatusChangeMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.UUID;

@Service
public class DefaultUserManagement implements UserManagement {
    private final UserMapper users;
    private final SessionMapper sessions;
    private final UserStatusChangeMapper changes;
    private final Clock clock;

    public DefaultUserManagement(UserMapper users, SessionMapper sessions, UserStatusChangeMapper changes, Clock clock) {
        this.users = users;
        this.sessions = sessions;
        this.changes = changes;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public Detail detail(UUID userId) {
        var user = users.selectById(userId);
        if (user == null) {
            throw new ApiProblem(404, "USER_NOT_FOUND", "problem.userNotFound");
        }
        var latest = changes.selectOne(Wrappers.lambdaQuery(UserStatusChange.class).eq(UserStatusChange::getUserId, userId)
            .orderByDesc(UserStatusChange::getCreatedAt, UserStatusChange::getChangeOrder).last("LIMIT 1"));
        var actor = latest == null ? null : users.selectById(latest.actorId);
        var change = latest == null ? null : new Change(latest.actorId, actor.username, latest.previousStatus, latest.status, latest.reason, latest.createdAt);
        return new Detail(user.id, user.username, user.nickname, user.role, user.status, user.createdAt, change);
    }

    @Override
    @Transactional
    public void changeStatus(UUID actorId, UUID userId, UserStatus status, String reason) {
        var actor = users.selectById(actorId);
        if (actor == null || actor.status != UserStatus.ACTIVE || actor.role != UserRole.ADMIN) {
            throw new ApiProblem(403, "FORBIDDEN", "problem.denied");
        }
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null) {
            throw new ApiProblem(404, "USER_NOT_FOUND", "problem.userNotFound");
        }
        if (user.role != UserRole.USER) {
            throw new ApiProblem(403, "ADMIN_ACCOUNT_PROTECTED", "problem.adminProtected");
        }
        if (status == null || reason == null || reason.strip().isEmpty() || reason.strip().length() > 200) {
            throw new ApiProblem(400, "VALIDATION_ERROR", "problem.validation");
        }
        if (user.status == status) {
            return;
        }
        var now = clock.instant();
        if (status == UserStatus.DISABLED) {
            sessions.selectList(Wrappers.lambdaQuery(LoginSession.class).eq(LoginSession::getUserId, userId)
                .isNull(LoginSession::getRevokedAt).orderByAsc(LoginSession::getId).last("FOR UPDATE"));
            sessions.update(Wrappers.lambdaUpdate(LoginSession.class).eq(LoginSession::getUserId, userId)
                .isNull(LoginSession::getRevokedAt).set(LoginSession::getRevokedAt, now).setIncrBy(LoginSession::getVersion, 1));
        }
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, userId).set(UserAccount::getStatus, status));
        var change = new UserStatusChange();
        change.id = UUID.randomUUID();
        change.userId = userId;
        change.actorId = actorId;
        change.previousStatus = user.status;
        change.status = status;
        change.reason = reason.strip();
        change.createdAt = now;
        changes.insert(change);
    }
}
