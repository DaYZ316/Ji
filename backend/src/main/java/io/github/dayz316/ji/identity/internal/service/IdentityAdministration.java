package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.UUID;

@Service
public class IdentityAdministration {
    private final UserMapper users;
    private final PasswordEncoder passwords;
    private final Clock clock;

    public IdentityAdministration(UserMapper users, PasswordEncoder passwords, Clock clock) {
        this.users = users;
        this.passwords = passwords;
        this.clock = clock;
    }

    @Transactional
    public UUID initialize(String password) {
        if (password == null || password.isBlank() || password.length() > 128) {
            throw new IllegalArgumentException("请通过 ADMIN_INITIAL_PASSWORD 提供 1～128 位初始密码");
        }
        if (users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getNormalizedUsername, "admin").last("FOR UPDATE")) != null) {
            throw new IllegalStateException("admin 已存在，未修改账号；请核对用户 UUID 后使用提升命令");
        }
        var user = new UserAccount();
        user.id = UUID.randomUUID();
        user.username = "admin";
        user.normalizedUsername = "admin";
        user.passwordHash = passwords.encode(password);
        user.createdAt = clock.instant();
        user.role = UserRole.ADMIN;
        user.onboardingStep = io.github.dayz316.ji.identity.api.OnboardingStep.COMPLETED;
        users.insert(user);
        return user.id;
    }

    @Transactional
    public void promote(UUID id) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, id).last("FOR UPDATE"));
        if (user == null) {
            throw new ApiProblem(404, "USER_NOT_FOUND", "problem.userNotFound");
        }
        if (user.status != UserStatus.ACTIVE) {
            throw new ApiProblem(409, "USER_DISABLED", "problem.userDisabled");
        }
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, id).set(UserAccount::getRole, UserRole.ADMIN));
    }
}
