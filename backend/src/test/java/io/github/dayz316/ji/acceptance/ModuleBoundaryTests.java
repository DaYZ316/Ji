package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.support.SqlStatementCounter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
@Import(SqlStatementCounter.Configuration.class)
class ModuleBoundaryTests extends InfrastructureTestSupport {
    @Autowired
    UserDirectory users;
    @Autowired
    IdentityService identity;
    @Autowired
    TokenService tokens;
    @Autowired
    MembershipQueries queries;
    @Autowired
    MembershipService memberships;
    @Autowired
    PlatformTransactionManager transactions;
    @Autowired
    SqlStatementCounter statements;

    private UUID register() {
        var name = "boundary_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        return UUID.fromString(tokens.decode(identity.register(name, "test-password-12345").accessToken()).getSubject());
    }

    @Test
    void userLockRequiresTheCallingTransactionAndRetainsMissingUserError() {
        var id = register();
        assertThrows(IllegalTransactionStateException.class, () -> users.lockExisting(id));
        var tx = new TransactionTemplate(transactions);
        tx.executeWithoutResult(status -> users.lockExisting(id));
        var problem = assertThrows(ApiProblem.class,
            () -> tx.executeWithoutResult(status -> users.lockExisting(UUID.randomUUID())));
        assertEquals(404, problem.status);
        assertEquals("USER_NOT_FOUND", problem.code);
    }

    @Test
    void userLockSurvivesTheApiCallUntilTheCallingTransactionCompletes() throws Exception {
        var id = register();
        var tx = new TransactionTemplate(transactions);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var started = new CountDownLatch(1);
            var contender = tx.execute(status -> {
                users.lockExisting(id);
                var future = executor.submit(() -> {
                    started.countDown();
                    tx.executeWithoutResult(other -> users.lockExisting(id));
                });
                try {
                    assertTrue(started.await(5, TimeUnit.SECONDS));
                    assertThrows(TimeoutException.class, () -> future.get(300, TimeUnit.MILLISECONDS));
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new AssertionError(e);
                }
                return future;
            });
            assertNotNull(contender);
            contender.get(5, TimeUnit.SECONDS);
        }
    }

    @Test
    void batchMembershipQueriesUseOneSelectAndSkipAnEmptyPage() {
        var active = register();
        var scheduled = register();
        var free = register();
        var now = Instant.now();
        memberships.grant(active, MembershipTier.PREMIUM, now.minusSeconds(60), null, "模块批量查询验收");
        memberships.grant(scheduled, MembershipTier.MEMBER, now.plusSeconds(3600), null, "模块未来订阅验收");
        statements.reset();
        assertEquals(Map.of(active, MembershipTier.PREMIUM, scheduled, MembershipTier.FREE, free, MembershipTier.FREE),
            queries.tiersFor(List.of(active, scheduled, free)));
        assertEquals(1, statements.count());
        statements.reset();
        assertEquals(Map.of(), queries.tiersFor(List.of()));
        assertEquals(0, statements.count());
    }
}
