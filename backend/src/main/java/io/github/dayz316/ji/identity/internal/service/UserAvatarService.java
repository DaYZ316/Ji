package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

/**
 * Coordinates avatar sanitization, external R2 object persistence outside DB transactions,
 * atomic user record updates, profile cache eviction, and best-effort stale object cleanup.
 */
@Service
public class UserAvatarService {
    private final UserMapper users;
    private final UserProfileCache profileCache;
    private final AvatarImageProcessor processor;
    private final R2AvatarStorageClient storage;
    private final TransactionTemplate transactions;

    public UserAvatarService(UserMapper users, UserProfileCache profileCache, AvatarImageProcessor processor,
                             R2AvatarStorageClient storage, TransactionTemplate transactions) {
        this.users = users;
        this.profileCache = profileCache;
        this.processor = processor;
        this.storage = storage;
        this.transactions = transactions;
    }

    public String upload(UUID userId, byte[] rawBytes) {
        if (!storage.isEnabled()) {
            throw new ApiProblem(503, "AVATAR_STORAGE_UNAVAILABLE", "problem.avatarStorageUnavailable");
        }
        var current = users.selectById(userId);
        if (current == null || current.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        byte[] sanitized = processor.process(rawBytes);
        String newKey = storage.objectKey(userId, UUID.randomUUID());
        String newUrl = storage.publicUrl(newKey);
        storage.putObject(newKey, sanitized, "image/jpeg");

        String previousUrl;
        try {
            previousUrl = transactions.execute(status -> {
                var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class)
                    .eq(UserAccount::getId, userId).last("FOR UPDATE"));
                if (user == null || user.status != UserStatus.ACTIVE) {
                    throw ApiProblem.unauthorized();
                }
                String oldUrl = user.avatarUrl;
                users.update(Wrappers.lambdaUpdate(UserAccount.class)
                    .eq(UserAccount::getId, userId)
                    .set(UserAccount::getAvatarUrl, newUrl));
                profileCache.evictAfterCommit(userId);
                return oldUrl;
            });
        } catch (RuntimeException ex) {
            storage.deleteObject(newKey);
            throw ex;
        }

        storage.extractManagedKey(userId, previousUrl)
            .filter(oldKey -> !oldKey.equals(newKey))
            .ifPresent(storage::deleteObject);
        return newUrl;
    }

    public void remove(UUID userId) {
        String previousUrl = transactions.execute(status -> {
            var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class)
                .eq(UserAccount::getId, userId).last("FOR UPDATE"));
            if (user == null || user.status != UserStatus.ACTIVE) {
                throw ApiProblem.unauthorized();
            }
            String oldUrl = user.avatarUrl;
            if (oldUrl != null) {
                users.update(Wrappers.lambdaUpdate(UserAccount.class)
                    .eq(UserAccount::getId, userId)
                    .set(UserAccount::getAvatarUrl, null));
                profileCache.evictAfterCommit(userId);
            }
            return oldUrl;
        });
        if (storage.isEnabled() && previousUrl != null) {
            storage.extractManagedKey(userId, previousUrl).ifPresent(storage::deleteObject);
        }
    }
}
