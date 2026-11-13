package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Purpose;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Stage;
import io.github.dayz316.ji.identity.internal.entity.OAuthIdentity;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.entity.UserProfile;
import io.github.dayz316.ji.identity.internal.mapper.OAuthIdentityMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserProfileMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@Transactional
public class OAuthAccounts {
    private final OAuthIdentityMapper identities;
    private final OAuthFlows flows;
    private final IdentityService identity;
    private final OAuthProviders providers;
    private final Clock clock;
    private final UserProfileMapper profiles;
    private final UserProfileCache profileCache;

    public OAuthAccounts(OAuthIdentityMapper identities, OAuthFlows flows, IdentityService identity, OAuthProviders providers, Clock clock, UserProfileMapper profiles, UserProfileCache profileCache) {
        this.identities = identities;
        this.flows = flows;
        this.identity = identity;
        this.providers = providers;
        this.clock = clock;
        this.profiles = profiles;
        this.profileCache = profileCache;
    }

    public static ApiProblem changed() {
        return new ApiProblem(409, "OAUTH_BINDING_CHANGED", "problem.oauthChanged");
    }

    public static ApiProblem owned() {
        return new ApiProblem(409, "OAUTH_IDENTITY_IN_USE", "problem.oauthIdentityInUse");
    }

    public Completion complete(String cookie, String refresh, OAuthProvider.ExternalIdentity external) {
        var actor = identity.browserSession(refresh);
        var candidate = flows.require(cookie, actor, Stage.EXCHANGING, false);
        var owner = bySubject(candidate.provider, external.subject());
        UUID userId = actor == null ? owner == null ? null : owner.userId : actor.userId();
        if (userId != null) {
            identity.lockActiveUser(userId);
        }
        var flow = flows.require(cookie, identity.browserSession(refresh), Stage.EXCHANGING, true);
        owner = bySubject(flow.provider, external.subject());
        if (flow.purpose == Purpose.LOGIN && owner != null) {
            if (!owner.userId.equals(userId)) {
                throw changed();
            }
            var login = identity.issueSession(owner.userId, false);
            flows.delete(flow);
            return new Completion(login, flow.returnTo);
        }
        if (flow.purpose != Purpose.LOGIN && owner != null && !owner.userId.equals(flow.initiatorUserId)) {
            throw owned();
        }
        if (flow.purpose == Purpose.PASSWORD_SETUP) {
            var user = identity.lockActiveUser(flow.initiatorUserId);
            if (user.passwordHash != null || owner == null || !owner.userId.equals(user.id)) {
                throw changed();
            }
        }
        flows.pending(flow, external);
        return new Completion(null, flow.returnTo);
    }

    public PendingView pending(String cookie, IdentityService.BrowserSession actor) {
        var flow = flows.require(cookie, actor, Stage.PENDING, false);
        String username = flow.initiatorUserId == null ? null : identity.me(flow.initiatorUserId).username();
        return new PendingView(flow.provider, providers.name(flow.provider), flow.displayName, flow.purpose.name(), username, flow.returnTo, flow.expiresAt, flow.profileName, flow.avatarUrl, flow.profileUrl, flow.email);
    }

    public BindOutcome bind(String cookie, String refresh, UserAccount verified, boolean replace, UUID expectedBindingId) {
        var user = lockVerified(verified);
        var actor = identity.browserSession(refresh);
        var flow = flows.require(cookie, actor, Stage.PENDING, true);
        if (flow.purpose == Purpose.PASSWORD_SETUP || (flow.initiatorUserId != null && !flow.initiatorUserId.equals(user.id))) {
            throw changed();
        }
        var owner = bySubject(flow.provider, flow.subject);
        if (owner != null && !owner.userId.equals(user.id)) {
            throw owned();
        }
        var old = byUser(user.id, flow.provider);
        if (old != null && !old.subject.equals(flow.subject)) {
            if (!replace) {
                return new BindOutcome(null, null, new ReplacementView(user.username, view(old), flow.displayName));
            }
            if (!old.id.equals(expectedBindingId)) {
                throw changed();
            }
        } else if (replace) {
            // A stale confirmation cannot target a replacement that has disappeared or changed.
            if (old == null || !old.id.equals(expectedBindingId)) {
                throw changed();
            }
        }
        boolean replaced = old != null && !old.subject.equals(flow.subject);
        if (replaced) {
            identities.deleteById(old.id);
        }
        if (owner == null) {
            insert(user.id, flow);
        }
        var login = identity.issueSession(user.id, replaced);
        flows.delete(flow);
        return new BindOutcome(login, flow.returnTo, null);
    }

    public BindOutcome register(String cookie, String refresh, String username, String password) {
        var candidate = flows.require(cookie, identity.browserSession(refresh), Stage.PENDING, false);
        if (candidate.purpose != Purpose.LOGIN || candidate.initiatorUserId != null) {
            throw changed();
        }
        var user = identity.createAccount(username, password);
        var flow = flows.require(cookie, identity.browserSession(refresh), Stage.PENDING, true);
        if (flow.purpose != Purpose.LOGIN || flow.initiatorUserId != null) {
            throw changed();
        }
        if (bySubject(flow.provider, flow.subject) != null) {
            throw owned();
        }
        insert(user.id, flow);
        identity.setOAuthAvatar(user.id, flow.avatarUrl);
        if (flow.email != null) {
            var profile = new UserProfile();
            profile.userId = user.id;
            profile.email = flow.email;
            profile.updatedAt = clock.instant();
            profiles.insert(profile);
            profileCache.evictAfterCommit(user.id);
        }
        var login = identity.issueSession(user.id, false);
        flows.delete(flow);
        return new BindOutcome(login, flow.returnTo, null);
    }

    public IdentityService.LoginResult setupPassword(String cookie, String refresh, UUID currentUser, String password) {
        identity.lockActiveUser(currentUser);
        var flow = flows.require(cookie, identity.browserSession(refresh), Stage.PENDING, true);
        if (flow.purpose != Purpose.PASSWORD_SETUP || !currentUser.equals(flow.initiatorUserId)) {
            throw changed();
        }
        var bound = bySubject(flow.provider, flow.subject);
        if (bound == null || !bound.userId.equals(currentUser)) {
            throw changed();
        }
        identity.setInitialPassword(currentUser, password);
        var login = identity.issueSession(currentUser, true);
        flows.delete(flow);
        return login;
    }

    public IdentityService.LoginResult unlink(UUID currentUser, String refresh, UserAccount verified, String provider, UUID expectedId) {
        if (!currentUser.equals(verified.id)) {
            throw changed();
        }
        var user = lockVerified(verified);
        var actor = identity.browserSession(refresh);
        if (actor == null || !actor.userId().equals(currentUser)) {
            throw changed();
        }
        var bound = byUser(user.id, provider);
        if (bound == null || !bound.id.equals(expectedId)) {
            throw changed();
        }
        // Credentials have just been validated; password login remains available after the removal.
        if (user.passwordHash == null) {
            throw new ApiProblem(409, "OAUTH_LAST_LOGIN_METHOD", "problem.oauthLastLoginMethod");
        }
        identities.deleteById(bound.id);
        return identity.issueSession(user.id, true);
    }

    public List<BindingView> bindings(UUID userId) {
        return identities.selectList(Wrappers.lambdaQuery(OAuthIdentity.class).eq(OAuthIdentity::getUserId, userId)
            .orderByAsc(OAuthIdentity::getProvider)).stream().map(this::view).toList();
    }

    public void validateManagementStart(UUID userId, String provider, String purpose) {
        var user = identity.lockActiveUser(userId);
        if ("PASSWORD_SETUP".equals(purpose)) {
            if (user.passwordHash != null || byUser(userId, provider) == null) {
                throw changed();
            }
        } else if (user.passwordHash == null) {
            throw new ApiProblem(400, "PASSWORD_NOT_CONFIGURED", "problem.oauthPasswordRequired");
        }
    }

    private UserAccount lockVerified(UserAccount verified) {
        var user = identity.lockActiveUser(verified.id);
        if (user.passwordHash == null || !Objects.equals(user.passwordHash, verified.passwordHash)
            || (user.lockedUntil != null && clock.instant().isBefore(user.lockedUntil))) {
            throw changed();
        }
        return user;
    }

    private void insert(UUID userId, OAuthFlow flow) {
        var bound = new OAuthIdentity();
        bound.id = UUID.randomUUID();
        bound.userId = userId;
        bound.provider = flow.provider;
        bound.subject = flow.subject;
        bound.displayName = flow.displayName;
        bound.createdAt = clock.instant();
        identities.insert(bound);
    }

    private OAuthIdentity bySubject(String provider, String subject) {
        return identities.selectOne(Wrappers.lambdaQuery(OAuthIdentity.class).eq(OAuthIdentity::getProvider, provider).eq(OAuthIdentity::getSubject, subject));
    }

    private OAuthIdentity byUser(UUID userId, String provider) {
        return identities.selectOne(Wrappers.lambdaQuery(OAuthIdentity.class).eq(OAuthIdentity::getUserId, userId).eq(OAuthIdentity::getProvider, provider));
    }

    private BindingView view(OAuthIdentity bound) {
        return new BindingView(bound.id, bound.provider, providers.name(bound.provider), bound.displayName);
    }

    public record Completion(IdentityService.LoginResult login, String returnTo) {
    }

    public record BindingView(UUID id, String provider, String providerName, String displayName) {
    }

    public record ReplacementView(String username, BindingView existing, String incomingDisplayName) {
    }

    public record BindOutcome(IdentityService.LoginResult login, String returnTo, ReplacementView replacement) {
    }

    public record PendingView(String provider, String providerName, String displayName, String purpose, String username,
                              String returnTo, java.time.Instant expiresAt, String profileName, String avatarUrl,
                              String profileUrl, String email) {
    }
}
