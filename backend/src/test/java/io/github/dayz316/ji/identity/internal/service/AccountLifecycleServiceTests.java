package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import io.github.dayz316.ji.identity.api.AccountDataExporter;
import io.github.dayz316.ji.identity.api.AccountDataPurger;
import io.github.dayz316.ji.identity.api.OnboardingStep;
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
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.jspecify.annotations.NonNull;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AccountLifecycleServiceTests {
    private static final Instant NOW = Instant.parse("2026-12-11T09:00:00Z");
    private static final Clock CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    @BeforeAll
    static void initMybatisLambdaCache() {
        var assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, UserAccount.class);
        TableInfoHelper.initTableInfo(assistant, UserProfile.class);
        TableInfoHelper.initTableInfo(assistant, OAuthIdentity.class);
        TableInfoHelper.initTableInfo(assistant, OAuthFlow.class);
        TableInfoHelper.initTableInfo(assistant, LoginSession.class);
        TableInfoHelper.initTableInfo(assistant, UserStatusChange.class);
    }

    private static TransactionTemplate immediateTransactions() {
        return new TransactionTemplate() {
            @Override
            public <T> T execute(@NonNull TransactionCallback<T> action) {
                return action.doInTransaction(new SimpleTransactionStatus());
            }
        };
    }

    @Test
    @SuppressWarnings("unchecked")
    void exportOmitsSensitiveCredentialsAndIncludesOrderedSections() {
        UUID userId = UUID.randomUUID();
        UserMapper users = mock(UserMapper.class);
        UserProfileMapper profiles = mock(UserProfileMapper.class);
        OAuthIdentityMapper oauthIdentities = mock(OAuthIdentityMapper.class);
        OAuthFlowMapper oauthFlows = mock(OAuthFlowMapper.class);
        SessionMapper sessions = mock(SessionMapper.class);
        UserStatusChangeMapper statusChanges = mock(UserStatusChangeMapper.class);
        IdentityService identity = mock(IdentityService.class);
        UserProfileService profileService = mock(UserProfileService.class);
        UserProfileCache profileCache = mock(UserProfileCache.class);
        R2AvatarStorageClient avatarStorage = mock(R2AvatarStorageClient.class);

        var user = new UserAccount();
        user.id = userId;
        user.username = "Alice_01";
        user.nickname = "Alice";
        user.role = UserRole.USER;
        user.status = UserStatus.ACTIVE;
        user.locale = "zh-CN";
        user.onboardingStep = OnboardingStep.COMPLETED;
        user.passwordHash = "{pbkdf2-v5_8}secret-hash";
        user.createdAt = NOW.minusSeconds(3600);
        when(users.selectById(userId)).thenReturn(user);

        var profile = new UserProfileService.Profile("Alice", null, null, null, null, NOW, null,
            "alice@example.com", OnboardingStep.COMPLETED, "Hypertrophy", null, "Gym", null);
        when(profileService.view(userId)).thenReturn(profile);

        var oauth = new OAuthIdentity();
        oauth.id = UUID.randomUUID();
        oauth.userId = userId;
        oauth.provider = "github";
        oauth.subject = "secret-provider-subject";
        oauth.displayName = "alice-gh";
        oauth.createdAt = NOW;
        when(oauthIdentities.selectList(any())).thenReturn(List.of(oauth));

        AccountDataExporter second = new AccountDataExporter() {
            @Override
            public String section() {
                return "training";
            }

            @Override
            public int order() {
                return 300;
            }

            @Override
            public Object exportData(UUID uid) {
                return Map.of("plans", List.of());
            }
        };
        AccountDataExporter first = new AccountDataExporter() {
            @Override
            public String section() {
                return "ai";
            }

            @Override
            public int order() {
                return 100;
            }

            @Override
            public Object exportData(UUID uid) {
                return Map.of("connections", List.of());
            }
        };

        var service = new AccountLifecycleService(users, profiles, oauthIdentities, oauthFlows, sessions,
            statusChanges, identity, profileService, profileCache, avatarStorage,
            List.of(second, first), List.of(), immediateTransactions(), CLOCK);

        Map<String, Object> exported = service.exportAccount(userId);
        assertEquals(1, exported.get("schemaVersion"));
        assertEquals(NOW, exported.get("exportedAt"));

        var accountMap = (Map<String, Object>) exported.get("account");
        assertEquals("Alice_01", accountMap.get("username"));
        assertEquals(true, accountMap.get("passwordEnabled"));
        assertFalse(accountMap.containsKey("passwordHash"));

        var oauthList = (List<Map<String, Object>>) exported.get("oauthIdentities");
        assertEquals(1, oauthList.size());
        assertEquals("github", oauthList.getFirst().get("provider"));
        assertEquals("alice-gh", oauthList.getFirst().get("displayName"));
        assertFalse(oauthList.getFirst().containsKey("subject"));

        assertTrue(exported.containsKey("ai"));
        assertTrue(exported.containsKey("training"));
    }

    @Test
    void deleteRejectsAdminAndConfirmUsernameMismatch() {
        UUID userId = UUID.randomUUID();
        UserMapper users = mock(UserMapper.class);
        UserProfileMapper profiles = mock(UserProfileMapper.class);
        OAuthIdentityMapper oauthIdentities = mock(OAuthIdentityMapper.class);
        OAuthFlowMapper oauthFlows = mock(OAuthFlowMapper.class);
        SessionMapper sessions = mock(SessionMapper.class);
        UserStatusChangeMapper statusChanges = mock(UserStatusChangeMapper.class);
        IdentityService identity = mock(IdentityService.class);
        UserProfileService profileService = mock(UserProfileService.class);
        UserProfileCache profileCache = mock(UserProfileCache.class);
        R2AvatarStorageClient avatarStorage = mock(R2AvatarStorageClient.class);

        var admin = new UserAccount();
        admin.id = userId;
        admin.username = "RootAdmin";
        admin.role = UserRole.ADMIN;
        admin.status = UserStatus.ACTIVE;
        when(users.selectById(userId)).thenReturn(admin);

        var service = new AccountLifecycleService(users, profiles, oauthIdentities, oauthFlows, sessions,
            statusChanges, identity, profileService, profileCache, avatarStorage,
            List.of(), List.of(), immediateTransactions(), CLOCK);

        var adminErr = assertThrows(ApiProblem.class, () -> service.deleteAccount(userId, "RootAdmin", "pass"));
        assertEquals(403, adminErr.status);
        assertEquals("ADMIN_ACCOUNT_PROTECTED", adminErr.code);

        admin.role = UserRole.USER;
        var mismatch = assertThrows(ApiProblem.class, () -> service.deleteAccount(userId, "WrongUser", "pass"));
        assertEquals(400, mismatch.status);
        assertEquals("ACCOUNT_DELETE_CONFIRM_MISMATCH", mismatch.code);
        verifyNoInteractions(identity);
    }

    @Test
    void deleteTranslatesInvalidCredentialsToWrongPasswordAndDeletesAllOrdered() {
        UUID userId = UUID.randomUUID();
        UserMapper users = mock(UserMapper.class);
        UserProfileMapper profiles = mock(UserProfileMapper.class);
        OAuthIdentityMapper oauthIdentities = mock(OAuthIdentityMapper.class);
        OAuthFlowMapper oauthFlows = mock(OAuthFlowMapper.class);
        SessionMapper sessions = mock(SessionMapper.class);
        UserStatusChangeMapper statusChanges = mock(UserStatusChangeMapper.class);
        IdentityService identity = mock(IdentityService.class);
        UserProfileService profileService = mock(UserProfileService.class);
        UserProfileCache profileCache = mock(UserProfileCache.class);
        R2AvatarStorageClient avatarStorage = mock(R2AvatarStorageClient.class);

        var user = new UserAccount();
        user.id = userId;
        user.username = "Runner99";
        user.role = UserRole.USER;
        user.status = UserStatus.ACTIVE;
        user.passwordHash = "encoded";
        user.avatarUrl = "https://cdn.ji.example/avatars/" + userId + "/pic.jpg";
        when(users.selectById(userId)).thenReturn(user);
        when(identity.lockActiveUser(userId)).thenReturn(user);

        List<String> purgeOrder = new ArrayList<>();
        AccountDataPurger p2 = new AccountDataPurger() {
            @Override
            public int order() {
                return 300;
            }

            @Override
            public void purgeUserData(UUID uid) {
                purgeOrder.add("training");
            }
        };
        AccountDataPurger p1 = new AccountDataPurger() {
            @Override
            public int order() {
                return 100;
            }

            @Override
            public void purgeUserData(UUID uid) {
                purgeOrder.add("ai");
            }
        };

        var service = new AccountLifecycleService(users, profiles, oauthIdentities, oauthFlows, sessions,
            statusChanges, identity, profileService, profileCache, avatarStorage,
            List.of(), List.of(p2, p1), immediateTransactions(), CLOCK);

        when(identity.verifyCredentials("Runner99", "bad-pass"))
            .thenThrow(new ApiProblem(401, "INVALID_CREDENTIALS", "problem.invalidCredentials"));
        var wrongPw = assertThrows(ApiProblem.class, () -> service.deleteAccount(userId, "runner99", "bad-pass"));
        assertEquals(400, wrongPw.status);
        assertEquals("WRONG_PASSWORD", wrongPw.code);
        verify(users, never()).deleteById((java.io.Serializable) any());

        reset(identity);
        when(identity.lockActiveUser(userId)).thenReturn(user);
        when(identity.verifyCredentials("Runner99", "good-pass")).thenReturn(user);
        when(avatarStorage.isEnabled()).thenReturn(true);
        when(avatarStorage.extractManagedKey(userId, user.avatarUrl))
            .thenReturn(Optional.of("avatars/" + userId + "/pic.jpg"));

        service.deleteAccount(userId, "runner99", "good-pass");

        assertEquals(List.of("ai", "training"), purgeOrder);
        verify(oauthFlows).delete(any());
        verify(oauthIdentities).delete(any());
        verify(sessions).delete(any());
        verify(statusChanges).delete(any());
        verify(profiles).delete(any());
        verify(users).deleteById(userId);
        verify(profileCache).evictAfterCommit(userId);
        verify(avatarStorage).deleteObject("avatars/" + userId + "/pic.jpg");
    }

    @Test
    void deleteAllowsPasswordlessOAuthUserWithoutPassword() {
        UUID userId = UUID.randomUUID();
        UserMapper users = mock(UserMapper.class);
        UserProfileMapper profiles = mock(UserProfileMapper.class);
        OAuthIdentityMapper oauthIdentities = mock(OAuthIdentityMapper.class);
        OAuthFlowMapper oauthFlows = mock(OAuthFlowMapper.class);
        SessionMapper sessions = mock(SessionMapper.class);
        UserStatusChangeMapper statusChanges = mock(UserStatusChangeMapper.class);
        IdentityService identity = mock(IdentityService.class);
        UserProfileService profileService = mock(UserProfileService.class);
        UserProfileCache profileCache = mock(UserProfileCache.class);
        R2AvatarStorageClient avatarStorage = mock(R2AvatarStorageClient.class);

        var oauthOnly = new UserAccount();
        oauthOnly.id = userId;
        oauthOnly.username = "gh_user_1";
        oauthOnly.role = UserRole.USER;
        oauthOnly.status = UserStatus.ACTIVE;
        oauthOnly.passwordHash = null;
        when(users.selectById(userId)).thenReturn(oauthOnly);
        when(identity.lockActiveUser(userId)).thenReturn(oauthOnly);
        when(avatarStorage.isEnabled()).thenReturn(false);

        var service = new AccountLifecycleService(users, profiles, oauthIdentities, oauthFlows, sessions,
            statusChanges, identity, profileService, profileCache, avatarStorage,
            List.of(), List.of(), immediateTransactions(), CLOCK);

        service.deleteAccount(userId, "gh_user_1", null);
        verify(identity, never()).verifyCredentials(any(), any());
        verify(users).deleteById(userId);
    }
}
