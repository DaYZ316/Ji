package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.security.AccessTokenFilter;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.identity.internal.service.AuthCleanupService;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import javax.sql.DataSource;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class AuthCleanupTests extends InfrastructureTestSupport {
    // Earlier than other suites' clocks so global cleanup cannot consume their fixtures.
    private static final Instant NOW = Instant.parse("2020-01-15T00:00:00Z");
    private static final Instant CUTOFF = NOW.minus(Duration.ofDays(7));
    @Autowired
    DataSource dataSource;
    @Autowired
    AuthCleanupService cleanup;
    @Autowired
    SessionMapper sessions;
    @Autowired
    UserMapper users;
    @Autowired
    PlatformTransactionManager transactions;
    private UUID user;

    @BeforeEach
    void account() throws Exception {
        user = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.prepareStatement(
            "INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES (?,?,?,?,?)")) {
            sql.setObject(1, user);
            sql.setString(2, user.toString().replace("-", ""));
            sql.setString(3, user.toString().replace("-", ""));
            sql.setString(4, "test-only");
            sql.setTimestamp(5, Timestamp.from(NOW));
            sql.executeUpdate();
        }
    }

    @AfterEach
    void removeFixtures() throws Exception {
        SecurityContextHolder.clearContext();
        try (var connection = dataSource.getConnection()) {
            for (String table : new String[]{"login_session", "app_user"}) {
                try (var sql = connection.prepareStatement("DELETE FROM " + table + " WHERE " + (table.equals("app_user") ? "id" : "user_id") + "=?")) {
                    sql.setObject(1, user);
                    sql.executeUpdate();
                }
            }
        }
    }

    @Test
    void retentionBoundariesCascadeAndRepeatedCleanupPreserveUsableData() throws Exception {
        UUID expired = session(CUTOFF, null), recent = session(CUTOFF.plusNanos(1000), null);
        UUID revoked = session(NOW.plusSeconds(60), CUTOFF), recentRevocation = session(NOW.plusSeconds(60), CUTOFF.plusNanos(1000));
        UUID active = session(NOW.plusSeconds(60), null);
        String expiredFlow = flow(active, NOW), pendingFlow = flow(active, NOW.plusSeconds(60));
        String dependentFlow = flow(expired, NOW.plusSeconds(60));
        assertEquals(1, cleanup.expiredFlows(NOW));
        assertFalse(flowExists(expiredFlow));
        assertEquals(1, cleanup.expiredSessions(CUTOFF));
        assertFalse(flowExists(dependentFlow));
        assertEquals(1, cleanup.revokedSessions(CUTOFF));
        assertNull(sessions.selectById(expired));
        assertNull(sessions.selectById(revoked));
        for (UUID retained : new UUID[]{recent, recentRevocation, active}) assertNotNull(sessions.selectById(retained));
        assertTrue(flowExists(pendingFlow));
        assertEquals(0, cleanup.expiredFlows(NOW));
        assertEquals(0, cleanup.expiredSessions(CUTOFF));
        assertEquals(0, cleanup.revokedSessions(CUTOFF));
        assertNotNull(users.selectById(user));
    }

    @Test
    void selectionIsLimitedAndSkipsRowsLockedByAnotherConnection() throws Exception {
        UUID locked = session(CUTOFF.minusSeconds(1), null);
        for (int i = 0; i < 501; i++) session(CUTOFF, null);
        try (var connection = dataSource.getConnection(); var sql = connection.prepareStatement("SELECT id FROM login_session WHERE id=? FOR UPDATE")) {
            connection.setAutoCommit(false);
            sql.setObject(1, locked);
            sql.executeQuery().close();
            try (var executor = Executors.newSingleThreadExecutor()) {
                var result = executor.submit(() -> cleanup.expiredSessions(CUTOFF));
                assertEquals(500, result.get(5, TimeUnit.SECONDS));
            }
            assertNotNull(sessions.selectById(locked));
            assertEquals(1, cleanup.expiredSessions(CUTOFF));
            connection.rollback();
        }
        assertEquals(1, cleanup.expiredSessions(CUTOFF));
        assertEquals(0, cleanup.expiredSessions(CUTOFF));
    }

    @Test
    void failedTransactionRestoresSessionAndItsCascadedFlow() throws Exception {
        UUID session = session(CUTOFF, null);
        String flow = flow(session, NOW.plusSeconds(60));
        assertThrows(IllegalStateException.class, () -> new TransactionTemplate(transactions).executeWithoutResult(status -> {
            assertEquals(1, cleanup.expiredSessions(CUTOFF));
            throw new IllegalStateException("test rollback");
        }));
        assertNotNull(sessions.selectById(session));
        assertTrue(flowExists(flow));
    }

    @Test
    void signedTokenCannotAuthenticateAfterItsRevokedSessionIsRemoved() throws Exception {
        UUID id = session(NOW.plusSeconds(60), null);
        var clock = Clock.fixed(NOW, ZoneOffset.UTC);
        var tokens = new TokenService(
            new io.github.dayz316.ji.identity.internal.config.AuthProperties("", false, null,
                io.github.dayz316.ji.support.TestConfig.oauth("", "", ""),
                io.github.dayz316.ji.support.TestConfig.oauth("", "", ""), null),
            clock);
        String token = tokens.access(sessions.selectById(id));
        var filter = new AccessTokenFilter(tokens, sessions, users, clock);
        authenticate(filter, token);
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        try (var connection = dataSource.getConnection(); var sql = connection.prepareStatement("UPDATE login_session SET revoked_at=? WHERE id=?")) {
            sql.setTimestamp(1, Timestamp.from(CUTOFF));
            sql.setObject(2, id);
            sql.executeUpdate();
        }
        authenticate(filter, token);
        assertNull(SecurityContextHolder.getContext().getAuthentication());
        assertEquals(1, cleanup.revokedSessions(CUTOFF));
        // Signature and access expiry are still valid; absence of the session must reject it.
        assertNotNull(tokens.decode(token));
        authenticate(filter, token);
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    private void authenticate(AccessTokenFilter filter, String token) throws Exception {
        SecurityContextHolder.clearContext();
        var request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        filter.doFilter(request, new MockHttpServletResponse(), (req, response) -> {
        });
    }

    private UUID session(Instant expiry, Instant revoked) {
        var session = new LoginSession();
        session.id = UUID.randomUUID();
        session.userId = user;
        session.refreshHash = UUID.randomUUID().toString();
        session.createdAt = NOW.minus(Duration.ofDays(40));
        session.expiresAt = expiry;
        session.revokedAt = revoked;
        sessions.insert(session);
        return session.id;
    }

    private String flow(UUID session, Instant expiry) throws Exception {
        String id = UUID.randomUUID().toString();
        try (var connection = dataSource.getConnection(); var sql = connection.prepareStatement(
            "INSERT INTO oauth_flow(id_hash,state_hash,verifier_hash,provider,purpose,stage,return_to,initiator_user_id,initiator_session_id,expires_at) VALUES (?,?,?,'test',1,0,'/account',?,?,?)")) {
            sql.setString(1, id);
            sql.setString(2, id);
            sql.setString(3, "test-only");
            sql.setObject(4, user);
            sql.setObject(5, session);
            sql.setTimestamp(6, Timestamp.from(expiry));
            sql.executeUpdate();
        }
        return id;
    }

    private boolean flowExists(String id) throws Exception {
        try (var connection = dataSource.getConnection(); var sql = connection.prepareStatement("SELECT 1 FROM oauth_flow WHERE id_hash=?")) {
            sql.setString(1, id);
            try (var rows = sql.executeQuery()) {
                return rows.next();
            }
        }
    }
}
