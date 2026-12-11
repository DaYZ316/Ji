package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.AccountDataExporter;
import io.github.dayz316.ji.identity.api.AccountDataPurger;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.entity.OAuthFlow;
import io.github.dayz316.ji.identity.internal.entity.OAuthIdentity;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.entity.UserProfile;
import io.github.dayz316.ji.identity.internal.entity.UserStatusChange;
import io.github.dayz316.ji.identity.internal.mapper.OAuthFlowMapper;
import io.github.dayz316.ji.identity.internal.mapper.OAuthIdentityMapper;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserProfileMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserStatusChangeMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Coordinates full sanitized account data export and atomic self-service account deletion.
 */
@Service
public class AccountLifecycleService {
    private static final int EXPORT_SCHEMA_VERSION = 1;

    private final UserMapper users;
    private final UserProfileMapper profiles;
    private final OAuthIdentityMapper oauthIdentities;
    private final OAuthFlowMapper oauthFlows;
    private final SessionMapper sessions;
    private final UserStatusChangeMapper statusChanges;
    private final IdentityService identity;
    private final UserProfileService profileService;
    private final UserProfileCache profileCache;
    private final R2AvatarStorageClient avatarStorage;
    private final List<AccountDataExporter> exporters;
    private final List<AccountDataPurger> purgers;
    private final TransactionTemplate transactions;
    private final Clock clock;

    public AccountLifecycleService(UserMapper users,
                                   UserProfileMapper profiles,
                                   OAuthIdentityMapper oauthIdentities,
                                   OAuthFlowMapper oauthFlows,
                                   SessionMapper sessions,
                                   UserStatusChangeMapper statusChanges,
                                   IdentityService identity,
                                   UserProfileService profileService,
                                   UserProfileCache profileCache,
                                   R2AvatarStorageClient avatarStorage,
                                   List<AccountDataExporter> exporters,
                                   List<AccountDataPurger> purgers,
                                   TransactionTemplate transactions,
                                   Clock clock) {
        this.users = users;
        this.profiles = profiles;
        this.oauthIdentities = oauthIdentities;
        this.oauthFlows = oauthFlows;
        this.sessions = sessions;
        this.statusChanges = statusChanges;
        this.identity = identity;
        this.profileService = profileService;
        this.profileCache = profileCache;
        this.avatarStorage = avatarStorage;
        this.exporters = exporters.stream()
            .sorted(Comparator.comparingInt(AccountDataExporter::order))
            .toList();
        this.purgers = purgers.stream()
            .sorted(Comparator.comparingInt(AccountDataPurger::order))
            .toList();
        this.transactions = transactions;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> exportAccount(UUID userId) {
        UserAccount user = users.selectById(userId);
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        var account = new LinkedHashMap<String, Object>();
        account.put("id", user.id);
        account.put("username", user.username);
        account.put("nickname", user.nickname);
        account.put("role", user.role);
        account.put("status", user.status);
        account.put("locale", user.locale);
        account.put("onboardingStep", user.onboardingStep);
        account.put("passwordEnabled", user.passwordHash != null);
        account.put("avatarUrl", user.avatarUrl);
        account.put("createdAt", user.createdAt);

        UserProfileService.Profile profile = profileService.view(userId);
        List<Map<String, Object>> identities = oauthIdentities.selectList(
                Wrappers.lambdaQuery(OAuthIdentity.class)
                    .eq(OAuthIdentity::getUserId, userId)
                    .orderByAsc(OAuthIdentity::getId))
            .stream()
            .map(row -> {
                var item = new LinkedHashMap<String, Object>();
                item.put("provider", row.provider);
                item.put("displayName", row.displayName);
                item.put("createdAt", row.createdAt);
                return (Map<String, Object>) item;
            })
            .toList();

        var root = new LinkedHashMap<String, Object>();
        root.put("schemaVersion", EXPORT_SCHEMA_VERSION);
        root.put("exportedAt", clock.instant());
        root.put("account", account);
        root.put("profile", profile);
        root.put("oauthIdentities", identities);
        for (AccountDataExporter exporter : exporters) {
            root.put(exporter.section(), exporter.exportData(userId));
        }
        return root;
    }

    public void deleteAccount(UUID userId, String confirmUsername, String password) {
        UserAccount snapshot = users.selectById(userId);
        if (snapshot == null || snapshot.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        if (snapshot.role == UserRole.ADMIN) {
            throw new ApiProblem(403, "ADMIN_ACCOUNT_PROTECTED", "problem.adminAccountDeleteProtected");
        }
        String normalizedConfirm = confirmUsername == null ? "" : confirmUsername.strip();
        if (!snapshot.username.equalsIgnoreCase(normalizedConfirm)) {
            throw new ApiProblem(400, "ACCOUNT_DELETE_CONFIRM_MISMATCH", "problem.accountDeleteConfirmMismatch");
        }
        boolean verifiedPassword = false;
        if (snapshot.passwordHash != null) {
            if (password == null || password.isBlank()) {
                throw new ApiProblem(400, "VALIDATION_ERROR", "problem.validation");
            }
            try {
                identity.verifyCredentials(snapshot.username, password);
            } catch (ApiProblem ex) {
                if ("INVALID_CREDENTIALS".equals(ex.code)) {
                    throw new ApiProblem(400, "WRONG_PASSWORD", "problem.wrongPassword");
                }
                throw ex;
            }
            verifiedPassword = true;
        }
        final boolean passwordChecked = verifiedPassword;
        String oldAvatarUrl = transactions.execute(status -> {
            UserAccount locked = identity.lockActiveUser(userId);
            if (locked.role == UserRole.ADMIN) {
                throw new ApiProblem(403, "ADMIN_ACCOUNT_PROTECTED", "problem.adminAccountDeleteProtected");
            }
            if (!locked.username.equalsIgnoreCase(normalizedConfirm)) {
                throw new ApiProblem(400, "ACCOUNT_DELETE_CONFIRM_MISMATCH", "problem.accountDeleteConfirmMismatch");
            }
            if (locked.passwordHash != null && !passwordChecked) {
                throw new ApiProblem(409, "CONFLICT", "problem.conflict");
            }
            String avatarUrl = locked.avatarUrl;
            for (AccountDataPurger purger : purgers) {
                purger.purgeUserData(userId);
            }
            oauthFlows.delete(new QueryWrapper<OAuthFlow>().eq("initiator_user_id", userId));
            oauthIdentities.delete(Wrappers.lambdaQuery(OAuthIdentity.class).eq(OAuthIdentity::getUserId, userId));
            sessions.delete(Wrappers.lambdaQuery(LoginSession.class).eq(LoginSession::getUserId, userId));
            statusChanges.delete(Wrappers.lambdaQuery(UserStatusChange.class).eq(UserStatusChange::getUserId, userId));
            profiles.delete(Wrappers.lambdaQuery(UserProfile.class).eq(UserProfile::getUserId, userId));
            users.deleteById(userId);
            profileCache.evictAfterCommit(userId);
            return avatarUrl;
        });

        if (avatarStorage.isEnabled() && oldAvatarUrl != null) {
            avatarStorage.extractManagedKey(userId, oldAvatarUrl).ifPresent(avatarStorage::deleteObject);
        }
    }
}
