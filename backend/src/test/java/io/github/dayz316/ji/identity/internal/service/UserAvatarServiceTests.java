package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.jspecify.annotations.NonNull;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UserAvatarServiceTests {
    @BeforeAll
    static void initMybatisLambdaCache() {
        TableInfoHelper.initTableInfo(new MapperBuilderAssistant(new MybatisConfiguration(), ""), UserAccount.class);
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
    void rejectsUploadWhenStorageIsDisabled() {
        UserMapper users = mock(UserMapper.class);
        UserProfileCache cache = mock(UserProfileCache.class);
        AvatarImageProcessor processor = mock(AvatarImageProcessor.class);
        R2AvatarStorageClient storage = mock(R2AvatarStorageClient.class);
        when(storage.isEnabled()).thenReturn(false);

        var service = new UserAvatarService(users, cache, processor, storage, immediateTransactions());
        var problem = assertThrows(ApiProblem.class, () -> service.upload(UUID.randomUUID(), new byte[] {1}));
        assertEquals(503, problem.status);
        assertEquals("AVATAR_STORAGE_UNAVAILABLE", problem.code);
        verifyNoInteractions(users, processor);
    }

    @Test
    void uploadsNewAvatarUpdatesDbEvictsCacheAndDeletesOldManagedObject() {
        UUID userId = UUID.randomUUID();
        UserMapper users = mock(UserMapper.class);
        UserProfileCache cache = mock(UserProfileCache.class);
        AvatarImageProcessor processor = mock(AvatarImageProcessor.class);
        R2AvatarStorageClient storage = mock(R2AvatarStorageClient.class);

        var account = new UserAccount();
        account.id = userId;
        account.status = UserStatus.ACTIVE;
        account.avatarUrl = "https://cdn.ji.example/avatars/" + userId + "/old.jpg";

        when(storage.isEnabled()).thenReturn(true);
        when(users.selectById(userId)).thenReturn(account);
        when(users.selectOne(any())).thenReturn(account);
        when(processor.process(any())).thenReturn(new byte[] {10, 20});
        when(storage.objectKey(eq(userId), any())).thenReturn("avatars/" + userId + "/new.jpg");
        when(storage.publicUrl("avatars/" + userId + "/new.jpg"))
            .thenReturn("https://cdn.ji.example/avatars/" + userId + "/new.jpg");
        when(storage.extractManagedKey(userId, account.avatarUrl))
            .thenReturn(Optional.of("avatars/" + userId + "/old.jpg"));

        var service = new UserAvatarService(users, cache, processor, storage, immediateTransactions());
        String result = service.upload(userId, new byte[] {1, 2, 3});

        assertEquals("https://cdn.ji.example/avatars/" + userId + "/new.jpg", result);
        verify(storage).putObject("avatars/" + userId + "/new.jpg", new byte[] {10, 20}, "image/jpeg");
        verify(users).update(any());
        verify(cache).evictAfterCommit(userId);
        verify(storage).deleteObject("avatars/" + userId + "/old.jpg");
    }

    @Test
    void cleansUpNewlyUploadedObjectIfDbTransactionFails() {
        UUID userId = UUID.randomUUID();
        UserMapper users = mock(UserMapper.class);
        UserProfileCache cache = mock(UserProfileCache.class);
        AvatarImageProcessor processor = mock(AvatarImageProcessor.class);
        R2AvatarStorageClient storage = mock(R2AvatarStorageClient.class);

        var account = new UserAccount();
        account.id = userId;
        account.status = UserStatus.ACTIVE;

        when(storage.isEnabled()).thenReturn(true);
        when(users.selectById(userId)).thenReturn(account);
        when(users.selectOne(any())).thenReturn(account);
        when(processor.process(any())).thenReturn(new byte[] {10});
        when(storage.objectKey(eq(userId), any())).thenReturn("avatars/" + userId + "/new.jpg");
        when(storage.publicUrl("avatars/" + userId + "/new.jpg"))
            .thenReturn("https://cdn.ji.example/avatars/" + userId + "/new.jpg");
        when(users.update(any())).thenThrow(new IllegalStateException("db down"));

        var service = new UserAvatarService(users, cache, processor, storage, immediateTransactions());
        assertThrows(IllegalStateException.class, () -> service.upload(userId, new byte[] {1}));

        verify(storage).deleteObject("avatars/" + userId + "/new.jpg");
        verify(cache, never()).evictAfterCommit(any());
    }

    @Test
    void removeClearsOAuthUrlEvenWhenStorageDisabledAndDeletesManagedObjectWhenEnabled() {
        UUID userId = UUID.randomUUID();
        UserMapper users = mock(UserMapper.class);
        UserProfileCache cache = mock(UserProfileCache.class);
        AvatarImageProcessor processor = mock(AvatarImageProcessor.class);
        R2AvatarStorageClient storage = mock(R2AvatarStorageClient.class);

        var oauthUser = new UserAccount();
        oauthUser.id = userId;
        oauthUser.status = UserStatus.ACTIVE;
        oauthUser.avatarUrl = "https://avatars.githubusercontent.com/u/123";

        when(storage.isEnabled()).thenReturn(false);
        when(users.selectOne(any())).thenReturn(oauthUser);

        var service = new UserAvatarService(users, cache, processor, storage, immediateTransactions());
        service.remove(userId);

        verify(users).update(any());
        verify(cache).evictAfterCommit(userId);
        verify(storage, never()).deleteObject(any());

        when(storage.isEnabled()).thenReturn(true);
        oauthUser.avatarUrl = "https://cdn.ji.example/avatars/" + userId + "/old.jpg";
        when(storage.extractManagedKey(userId, oauthUser.avatarUrl))
            .thenReturn(Optional.of("avatars/" + userId + "/old.jpg"));

        service.remove(userId);
        verify(storage).deleteObject("avatars/" + userId + "/old.jpg");
    }
}
