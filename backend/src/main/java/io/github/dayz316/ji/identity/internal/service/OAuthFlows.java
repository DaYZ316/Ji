package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Purpose;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Stage;
import io.github.dayz316.ji.identity.internal.mapper.OAuthFlowMapper;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.Objects;

@Service
@Transactional
public class OAuthFlows {
    private final OAuthFlowMapper flows;
    private final TokenService tokens;
    private final Clock clock;
    private final IdentityService identity;

    public OAuthFlows(OAuthFlowMapper flows, TokenService tokens, Clock clock, IdentityService identity) {
        this.flows = flows;
        this.tokens = tokens;
        this.clock = clock;
        this.identity = identity;
    }

    private static boolean equal(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    public static ApiProblem invalid() {
        return new ApiProblem(410, "OAUTH_FLOW_EXPIRED", "problem.oauthFlowExpired");
    }

    public static String safeReturnTo(String value) {
        if (value == null || value.length() > 2048) {
            return "/home";
        }
        try {
            var uri = URI.create(value).normalize();
            String path = uri.getPath();
            if (!value.startsWith("/") || value.startsWith("//") || uri.isAbsolute() || uri.getRawAuthority() != null
                || path == null || path.startsWith("//") || path.contains("\\") || path.codePoints().anyMatch(Character::isISOControl)
                || path.matches("(?i)^/(login|register|api|oauth|welcome)(/.*)?$")) {
                return "/home";
            }
            return uri.toASCIIString();
        } catch (IllegalArgumentException exception) {
            return "/home";
        }
    }

    public Started start(String provider, String purpose, String returnTo, IdentityService.BrowserSession actor) {
        return start(provider, purpose, returnTo, actor, false);
    }

    public Started start(String provider, String purpose, String returnTo, IdentityService.BrowserSession actor, boolean localCallback) {
        if (!java.util.Set.of("LOGIN", "BIND", "PASSWORD_SETUP").contains(purpose)) {
            throw new ApiProblem(400, "OAUTH_PURPOSE_INVALID", "problem.request");
        }
        if (!"LOGIN".equals(purpose) && actor == null) {
            throw ApiProblem.unauthorized();
        }
        // Keep the user -> flow order, including foreign-key checks while inserting a flow.
        if (actor != null) {
            identity.lockActiveUser(actor.userId());
        }
        String handle = tokens.refresh(), verifier = tokens.refresh(), state = tokens.refresh();
        var flow = new OAuthFlow();
        flow.idHash = tokens.hash(handle);
        flow.stateHash = tokens.hash(state);
        flow.verifierHash = tokens.hash(verifier + (localCallback ? ".local" : ""));
        flow.provider = provider;
        flow.purpose = Purpose.valueOf(purpose);
        flow.stage = Stage.AUTHORIZING;
        flow.returnTo = "LOGIN".equals(purpose) ? safeReturnTo(returnTo) : "/account";
        if (actor != null) {
            flow.initiatorUserId = actor.userId();
            flow.initiatorSessionId = actor.sessionId();
        }
        flow.expiresAt = clock.instant().plusSeconds(600);
        flows.insert(flow);
        return new Started(state, verifier, handle + "." + verifier + (localCallback ? ".local" : ""));
    }

    public OAuthFlow consumeAuthorization(String provider, String state, String cookie, IdentityService.BrowserSession actor) {
        var flow = require(cookie, actor, Stage.AUTHORIZING, true);
        if (!flow.provider.equals(provider) || state == null || state.length() != 43 || !equal(flow.stateHash, tokens.hash(state))) {
            throw invalid();
        }
        flows.update(Wrappers.lambdaUpdate(OAuthFlow.class).eq(OAuthFlow::getIdHash, flow.idHash)
            .eq(OAuthFlow::getStage, Stage.AUTHORIZING).set(OAuthFlow::getStage, Stage.EXCHANGING));
        return flow;
    }

    public OAuthFlow require(String cookie, IdentityService.BrowserSession actor, Stage stage, boolean lock) {
        if (cookie == null || !cookie.matches("[A-Za-z0-9_-]{43}\\.[A-Za-z0-9_-]{43}(\\.local)?")) {
            throw invalid();
        }
        String[] values = cookie.split("\\.", 2);
        var query = Wrappers.lambdaQuery(OAuthFlow.class).eq(OAuthFlow::getIdHash, tokens.hash(values[0]));
        if (lock) {
            query.last("FOR UPDATE");
        }
        var flow = flows.selectOne(query);
        if (flow == null || !equal(flow.verifierHash, tokens.hash(values[1])) || !clock.instant().isBefore(flow.expiresAt)
            || (stage != null && stage != flow.stage)) {
            throw invalid();
        }
        var expected = flow.initiatorUserId == null ? null : new IdentityService.BrowserSession(flow.initiatorUserId, flow.initiatorSessionId);
        if (!Objects.equals(actor, expected)) {
            throw new ApiProblem(409, "OAUTH_CONTEXT_CHANGED", "problem.oauthContextChanged");
        }
        return flow;
    }

    public void pending(OAuthFlow flow, OAuthProvider.ExternalIdentity identity) {
        flows.update(Wrappers.lambdaUpdate(OAuthFlow.class).eq(OAuthFlow::getIdHash, flow.idHash)
            .eq(OAuthFlow::getStage, Stage.EXCHANGING).set(OAuthFlow::getStage, Stage.PENDING)
            .set(OAuthFlow::getSubject, identity.subject()).set(OAuthFlow::getDisplayName, identity.displayName())
            .set(OAuthFlow::getProfileName, identity.profileName()).set(OAuthFlow::getAvatarUrl, identity.avatarUrl())
            .set(OAuthFlow::getProfileUrl, identity.profileUrl()).set(OAuthFlow::getEmail, identity.email()));
    }

    public void delete(OAuthFlow flow) {
        flows.deleteById(flow.idHash);
    }

    public void cancel(String cookie) {
        if (cookie == null || !cookie.matches("[A-Za-z0-9_-]{43}\\.[A-Za-z0-9_-]{43}(\\.local)?")) {
            return;
        }
        String[] values = cookie.split("\\.", 2);
        var flow = flows.selectById(tokens.hash(values[0]));
        if (flow != null && equal(flow.verifierHash, tokens.hash(values[1]))) {
            flows.deleteById(flow.idHash);
        }
    }

    public record Started(String state, String verifier, String cookie) {
    }
}
