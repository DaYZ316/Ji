package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.entity.UserProfile;
import io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserProfileMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Service
public class UserProfileService {
    private final UserMapper users;
    private final UserProfileMapper profiles;
    private final Clock clock;

    public UserProfileService(UserMapper users, UserProfileMapper profiles, Clock clock) {
        this.users = users;
        this.profiles = profiles;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Profile view(UUID userId) {
        var user = users.selectById(userId);
        if (user == null || user.status != UserStatus.ACTIVE) throw ApiProblem.unauthorized();
        return view(user.nickname, profiles.selectById(userId));
    }

    @Transactional
    public Profile save(UUID userId, String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) throw ApiProblem.unauthorized();
        String normalized = nickname == null || nickname.isBlank() ? null : nickname.strip();
        var existing = profiles.selectById(userId);
        var profile = new UserProfile();
        profile.userId = userId;
        profile.gender = gender;
        profile.birthDate = birthDate;
        profile.heightCm = heightCm;
        profile.weightKg = weightKg;
        profile.updatedAt = clock.instant();
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, userId).set(UserAccount::getNickname, normalized));
        if (existing == null) profiles.insert(profile);
        else profiles.update(Wrappers.lambdaUpdate(UserProfile.class).eq(UserProfile::getUserId, userId)
            .set(UserProfile::getGender, gender).set(UserProfile::getBirthDate, birthDate)
            .set(UserProfile::getHeightCm, heightCm).set(UserProfile::getWeightKg, weightKg)
            .set(UserProfile::getUpdatedAt, profile.updatedAt));
        return view(normalized, profile);
    }

    private Profile view(String nickname, UserProfile profile) {
        return profile == null ? new Profile(nickname, null, null, null, null, null)
            : new Profile(nickname, profile.gender, profile.birthDate, profile.heightCm, profile.weightKg, profile.updatedAt);
    }

    public record Profile(String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg, Instant updatedAt) {}
}
