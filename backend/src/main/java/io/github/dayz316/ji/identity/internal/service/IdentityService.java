package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional(noRollbackFor = ApiProblem.class)
public class IdentityService {
    private final UserMapper users;
    private final SessionMapper sessions;
    private final TokenService tokens;
    private final PasswordEncoder passwords;
    private final Clock clock;
    private final String dummyHash;
    private final UserProfileCache profileCache;

    public IdentityService(UserMapper users, SessionMapper sessions, TokenService tokens, PasswordEncoder passwords, Clock clock, UserProfileCache profileCache) {
        this.users = users;
        this.sessions = sessions;
        this.tokens = tokens;
        this.passwords = passwords;
        this.clock = clock;
        this.profileCache = profileCache;
        dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    public LoginResult register(String username, String password) {
        return loginSession(createAccount(username, password).id);
    }

    public UserAccount createAccount(String username, String password) {
        String normalized = username.toLowerCase(Locale.ROOT);
        if (users.selectOne(Wrappers.lambdaQuery(UserAccount.class)
            .eq(UserAccount::getNormalizedUsername, normalized).last("FOR UPDATE")) != null) {
            throw new ApiProblem(409, "USERNAME_TAKEN", "problem.usernameTaken");
        }
        var user = new UserAccount();
        user.id = UUID.randomUUID();
        user.username = username;
        user.normalizedUsername = normalized;
        user.passwordHash = passwords.encode(password);
        user.createdAt = clock.instant();
        user.onboardingStep = io.github.dayz316.ji.identity.api.OnboardingStep.IDENTITY;
        users.insert(user);
        return user;
    }

    public void setOAuthAvatar(UUID id, String avatarUrl) {
        if (avatarUrl != null) {
            users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, id).set(UserAccount::getAvatarUrl, avatarUrl));
            profileCache.evictAfterCommit(id);
        }
    }

    public LoginResult login(String username, String password) {
        return loginSession(verifyCredentials(username, password).id);
    }

    // Separate transaction preserves lockout counters even when the later binding transaction rolls back.
    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = ApiProblem.class)
    public UserAccount verifyCredentials(String username, String password) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class)
            .eq(UserAccount::getNormalizedUsername, username.toLowerCase(Locale.ROOT)).last("FOR UPDATE"));
        boolean matches = passwords.matches(password, user == null || user.passwordHash == null ? dummyHash : user.passwordHash);
        var now = clock.instant();
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw invalidLogin();
        }
        if (user.lockedUntil != null && now.isBefore(user.lockedUntil)) {
            throw invalidLogin();
        }
        if (user.lockedUntil != null) {
            user.failedAttempts = 0;
            user.lockedUntil = null;
        }
        if (!matches || user.passwordHash == null) {
            user.failedAttempts++;
            if (user.failedAttempts >= 5) {
                user.lockedUntil = now.plusSeconds(900);
            }
            updateLoginState(user);
            throw invalidLogin();
        }
        user.failedAttempts = 0;
        user.lockedUntil = null;
        updateLoginState(user);
        return user;
    }

    public UserAccount lockActiveUser(UUID id) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, id).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        return user;
    }

    public LoginResult issueSession(UUID id, boolean revokeExisting) {
        lockActiveUser(id);
        if (revokeExisting) {
            revokeSessions(id);
        }
        return loginSession(id);
    }

    private void revokeSessions(UUID id) {
        sessions.selectList(Wrappers.lambdaQuery(LoginSession.class).eq(LoginSession::getUserId, id)
            .isNull(LoginSession::getRevokedAt).orderByAsc(LoginSession::getId).last("FOR UPDATE"));
        sessions.update(Wrappers.lambdaUpdate(LoginSession.class).eq(LoginSession::getUserId, id)
            .isNull(LoginSession::getRevokedAt).set(LoginSession::getRevokedAt, clock.instant())
            .setIncrBy(LoginSession::getVersion, 1));
    }

    public void setInitialPassword(UUID id, String password) {
        var user = lockActiveUser(id);
        if (user.passwordHash != null) {
            throw new ApiProblem(409, "PASSWORD_ALREADY_CONFIGURED", "problem.oauthChanged");
        }
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, id)
            .isNull(UserAccount::getPasswordHash).set(UserAccount::getPasswordHash, passwords.encode(password)));
    }

    public BrowserSession browserSession(String refresh) {
        if (refresh == null || refresh.length() > 256) {
            return null;
        }
        var hash = tokens.hash(refresh);
        var session = sessions.selectOne(Wrappers.lambdaQuery(LoginSession.class)
            .and(w -> w.eq(LoginSession::getRefreshHash, hash).or().eq(LoginSession::getPreviousRefreshHash, hash)));
        if (session == null || session.revokedAt != null || !clock.instant().isBefore(session.expiresAt)) {
            return null;
        }
        var user = users.selectById(session.userId);
        return user == null || user.status != UserStatus.ACTIVE ? null : new BrowserSession(user.id, session.id);
    }

    private void updateLoginState(UserAccount user) {
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, user.id)
            .set(UserAccount::getFailedAttempts, user.failedAttempts).set(UserAccount::getLockedUntil, user.lockedUntil));
    }

    private ApiProblem invalidLogin() {
        return new ApiProblem(401, "INVALID_CREDENTIALS", "problem.invalidCredentials");
    }

    private LoginResult loginSession(UUID userId) {
        var session = new LoginSession();
        session.id = UUID.randomUUID();
        session.userId = userId;
        session.createdAt = clock.instant();
        session.expiresAt = session.createdAt.plus(Duration.ofDays(30));
        String refresh = tokens.refresh();
        session.refreshHash = tokens.hash(refresh);
        sessions.insert(session);
        return result(session, refresh);
    }

    private LoginResult result(LoginSession session, String refresh) {
        return new LoginResult(tokens.access(session), clock.instant().plusSeconds(900), refresh, session.expiresAt);
    }

    private LoginSession lockSession(String hash) {
        return sessions.selectOne(Wrappers.lambdaQuery(LoginSession.class)
            .and(w -> w.eq(LoginSession::getRefreshHash, hash).or().eq(LoginSession::getPreviousRefreshHash, hash))
            .last("FOR UPDATE"));
    }

    public LoginResult refresh(String refresh) {
        if (refresh == null || refresh.length() > 256) {
            throw ApiProblem.unauthorized();
        }
        var hash = tokens.hash(refresh);
        var candidate = sessions.selectOne(Wrappers.lambdaQuery(LoginSession.class)
            .and(w -> w.eq(LoginSession::getRefreshHash, hash).or().eq(LoginSession::getPreviousRefreshHash, hash)));
        if (candidate == null) {
            throw ApiProblem.unauthorized();
        }
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, candidate.userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        var session = lockSession(hash);
        if (session == null || session.revokedAt != null || !clock.instant().isBefore(session.expiresAt)) {
            throw ApiProblem.unauthorized();
        }
        if (!session.refreshHash.equals(hash)) {
            throw new ApiProblem(409, "REFRESH_SUPERSEDED", "problem.refreshSuperseded");
        }
        String next = tokens.refresh();
        int updated = sessions.update(Wrappers.lambdaUpdate(LoginSession.class)
            .eq(LoginSession::getId, session.id).eq(LoginSession::getVersion, session.version)
            .set(LoginSession::getPreviousRefreshHash, session.refreshHash).set(LoginSession::getRefreshHash, tokens.hash(next))
            .setIncrBy(LoginSession::getVersion, 1));
        if (updated != 1) {
            throw new ApiProblem(409, "REFRESH_SUPERSEDED", "problem.refreshSuperseded");
        }
        return result(session, next);
    }

    public void logout(String refresh) {
        if (refresh == null || refresh.length() > 256) {
            return;
        }
        var hash = tokens.hash(refresh);
        var candidate = sessions.selectOne(Wrappers.lambdaQuery(LoginSession.class)
            .and(w -> w.eq(LoginSession::getRefreshHash, hash).or().eq(LoginSession::getPreviousRefreshHash, hash)));
        if (candidate == null) {
            return;
        }
        users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, candidate.userId).last("FOR UPDATE"));
        var session = lockSession(hash);
        if (session != null && session.revokedAt == null) {
            sessions.update(Wrappers.lambdaUpdate(LoginSession.class).eq(LoginSession::getId, session.id)
                .isNull(LoginSession::getRevokedAt).set(LoginSession::getRevokedAt, clock.instant())
                .setIncrBy(LoginSession::getVersion, 1));
        }
    }

    public UserView me(UUID id) {
        var user = users.selectById(id);
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        return new UserView(user.id, user.username, user.createdAt, user.role, user.nickname, user.status, user.passwordHash != null, user.avatarUrl, user.onboardingStep, user.locale);
    }

    public void changePassword(UUID id, String current, String next) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, id).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        if (user.passwordHash == null) {
            throw new ApiProblem(400, "PASSWORD_NOT_CONFIGURED", "problem.passwordNotConfigured");
        }
        if (!passwords.matches(current, user.passwordHash)) {
            throw new ApiProblem(400, "WRONG_PASSWORD", "problem.wrongPassword");
        }
        sessions.selectList(Wrappers.lambdaQuery(LoginSession.class)
            .eq(LoginSession::getUserId, id).isNull(LoginSession::getRevokedAt).orderByAsc(LoginSession::getId).last("FOR UPDATE"));
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, id)
            .set(UserAccount::getPasswordHash, passwords.encode(next)));
        sessions.update(Wrappers.lambdaUpdate(LoginSession.class).eq(LoginSession::getUserId, id)
            .isNull(LoginSession::getRevokedAt).set(LoginSession::getRevokedAt, clock.instant())
            .setIncrBy(LoginSession::getVersion, 1));
    }

    public void language(UUID id, String locale) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, id).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, id).set(UserAccount::getLocale, locale));
    }

    public record LoginResult(String accessToken, Instant expiresAt, String refreshToken, Instant refreshExpiresAt) {
    }

    public record BrowserSession(UUID userId, UUID sessionId) {
    }

    public record UserView(UUID id, String username, Instant createdAt, UserRole role, String nickname,
                           UserStatus status, boolean passwordEnabled, String avatarUrl,
                           io.github.dayz316.ji.identity.api.OnboardingStep onboardingStep, String locale) {
    }
}
