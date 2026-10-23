package dev.ji.identity;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

@Service
@Transactional(noRollbackFor = ApiProblem.class)
public class IdentityService {
    private final UserRepository users;
    private final SessionRepository sessions;
    private final TokenService tokens;
    private final PasswordEncoder passwords;
    private final Clock clock;
    private final String dummyHash;
    public IdentityService(UserRepository users, SessionRepository sessions, TokenService tokens, PasswordEncoder passwords, Clock clock) {
        this.users = users; this.sessions = sessions; this.tokens = tokens; this.passwords = passwords; this.clock = clock;
        dummyHash = passwords.encode(UUID.randomUUID().toString());
    }
    public record LoginResult(String accessToken, Instant expiresAt, String refreshToken, Instant refreshExpiresAt) {}
    public record UserView(UUID id, String username, Instant createdAt) {}
    public LoginResult register(String username, String password) {
        String normalized = username.toLowerCase(Locale.ROOT);
        if (users.lockByName(normalized).isPresent()) throw new ApiProblem(409, "USERNAME_TAKEN", "用户名已被使用。");
        var user = new UserAccount(); user.id = UUID.randomUUID(); user.username = username;
        user.normalizedUsername = normalized; user.passwordHash = passwords.encode(password); user.createdAt = clock.instant();
        users.saveAndFlush(user);
        return loginSession(user.id);
    }
    public LoginResult login(String username, String password) {
        var user = users.lockByName(username.toLowerCase(Locale.ROOT)).orElse(null);
        boolean matches = passwords.matches(password, user == null ? dummyHash : user.passwordHash);
        var now = clock.instant();
        if (user == null) throw invalidLogin();
        if (user.lockedUntil != null && now.isBefore(user.lockedUntil)) throw invalidLogin();
        if (user.lockedUntil != null) { user.failedAttempts = 0; user.lockedUntil = null; }
        if (!matches) {
            user.failedAttempts++;
            if (user.failedAttempts >= 5) user.lockedUntil = now.plusSeconds(900);
            throw invalidLogin();
        }
        user.failedAttempts = 0; user.lockedUntil = null;
        return loginSession(user.id);
    }
    private ApiProblem invalidLogin() { return new ApiProblem(401, "INVALID_CREDENTIALS", "用户名或密码错误；多次失败后请稍后重试。"); }
    private LoginResult loginSession(UUID userId) {
        var session = new LoginSession(); session.id = UUID.randomUUID(); session.userId = userId;
        session.createdAt = clock.instant(); session.expiresAt = session.createdAt.plus(Duration.ofDays(30));
        String refresh = tokens.refresh(); session.refreshHash = tokens.hash(refresh); sessions.save(session);
        return result(session, refresh);
    }
    private LoginResult result(LoginSession session, String refresh) {
        return new LoginResult(tokens.access(session), clock.instant().plusSeconds(900), refresh, session.expiresAt);
    }
    public LoginResult refresh(String refresh) {
        if (refresh == null || refresh.length() > 256) throw ApiProblem.unauthorized();
        var hash = tokens.hash(refresh);
        var session = sessions.lockByRefresh(hash).orElseThrow(ApiProblem::unauthorized);
        if (session.revokedAt != null || !clock.instant().isBefore(session.expiresAt)) throw ApiProblem.unauthorized();
        if (!session.refreshHash.equals(hash)) throw new ApiProblem(409, "REFRESH_SUPERSEDED", "登录凭据已更新，请重试。");
        String next = tokens.refresh(); session.previousRefreshHash = session.refreshHash; session.refreshHash = tokens.hash(next);
        sessions.flush();
        return result(session, next);
    }
    public void logout(String refresh) {
        if (refresh == null || refresh.length() > 256) return;
        sessions.lockByRefresh(tokens.hash(refresh)).ifPresent(s -> { if (s.revokedAt == null) s.revokedAt = clock.instant(); });
    }
    public UserView me(UUID id) {
        var user = users.findById(id).orElseThrow(ApiProblem::unauthorized);
        return new UserView(user.id, user.username, user.createdAt);
    }
    public void changePassword(UUID id, String current, String next) {
        var user = users.lockById(id).orElseThrow(ApiProblem::unauthorized);
        if (!passwords.matches(current, user.passwordHash)) throw new ApiProblem(400, "WRONG_PASSWORD", "原密码错误。");
        user.passwordHash = passwords.encode(next);
        sessions.lockActiveByUser(id).forEach(s -> s.revokedAt = clock.instant());
        sessions.flush();
    }
}
