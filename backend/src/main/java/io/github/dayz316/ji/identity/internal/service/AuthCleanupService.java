package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow;
import io.github.dayz316.ji.identity.internal.mapper.OAuthFlowMapper;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class AuthCleanupService {
    private static final String BATCH_LOCK = "LIMIT 500 FOR UPDATE SKIP LOCKED";
    private final OAuthFlowMapper flows;
    private final SessionMapper sessions;

    public AuthCleanupService(OAuthFlowMapper flows, SessionMapper sessions) {
        this.flows = flows;
        this.sessions = sessions;
    }

    @Transactional(timeout = 10)
    public int expiredFlows(Instant now) {
        var ids = flows.selectList(Wrappers.lambdaQuery(OAuthFlow.class).select(OAuthFlow::getIdHash)
                .le(OAuthFlow::getExpiresAt, now).orderByAsc(OAuthFlow::getExpiresAt, OAuthFlow::getIdHash).last(BATCH_LOCK))
            .stream().map(OAuthFlow::getIdHash).toList();
        return ids.isEmpty() ? 0 : flows.deleteByIds(ids);
    }

    @Transactional(timeout = 10)
    public int expiredSessions(Instant cutoff) {
        var ids = sessions.selectList(Wrappers.lambdaQuery(LoginSession.class).select(LoginSession::getId)
                .le(LoginSession::getExpiresAt, cutoff).orderByAsc(LoginSession::getExpiresAt, LoginSession::getId).last(BATCH_LOCK))
            .stream().map(LoginSession::getId).toList();
        return ids.isEmpty() ? 0 : sessions.deleteByIds(ids);
    }

    @Transactional(timeout = 10)
    public int revokedSessions(Instant cutoff) {
        var ids = sessions.selectList(Wrappers.lambdaQuery(LoginSession.class).select(LoginSession::getId)
                .isNotNull(LoginSession::getRevokedAt).le(LoginSession::getRevokedAt, cutoff)
                .orderByAsc(LoginSession::getRevokedAt, LoginSession::getId).last(BATCH_LOCK))
            .stream().map(LoginSession::getId).toList();
        return ids.isEmpty() ? 0 : sessions.deleteByIds(ids);
    }
}
