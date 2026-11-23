package io.github.dayz316.ji.identity.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.OnboardingStep;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.entity.UserProfile;
import io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender;
import io.github.dayz316.ji.identity.internal.entity.UserProfile.TrainingExperience;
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
public class UserProfileService implements io.github.dayz316.ji.identity.api.TrainingProfileQueries, io.github.dayz316.ji.identity.api.TrainingProfileUpdates {
    private final UserMapper users;
    private final UserProfileMapper profiles;
    private final Clock clock;
    private final UserProfileCache cache;
    private final jakarta.validation.Validator agentValidator;
    private final tools.jackson.databind.json.JsonMapper agentMapper;

    public UserProfileService(UserMapper users, UserProfileMapper profiles, Clock clock, UserProfileCache cache,
                              jakarta.validation.Validator agentValidator, tools.jackson.databind.json.JsonMapper agentMapper) {
        this.users = users;
        this.profiles = profiles;
        this.clock = clock;
        this.cache = cache;
        this.agentValidator = agentValidator;
        this.agentMapper = agentMapper;
    }

    @Transactional(readOnly = true)
    public Profile view(UUID userId) {
        var startedAt = clock.instant();
        var user = users.selectById(userId);
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        return cache.getOrLoad(userId, startedAt,
            () -> view(user.nickname, user.avatarUrl, user.onboardingStep, profiles.selectById(userId)));
    }

    @Override
    @Transactional(readOnly = true)
    public Body trainingProfile(UUID userId) {
        var profile = view(userId);
        Integer age = profile.birthDate() == null ? null
            : java.time.Period.between(profile.birthDate(), LocalDate.now(clock.withZone(java.time.ZoneId.of("Asia/Shanghai")))).getYears();
        return new Body(profile.gender() == null ? null : profile.gender().name(), age,
            profile.heightCm(), profile.weightKg(), profile.updatedAt(), profile.trainingGoal(),
            profile.trainingExperience() == null ? null : profile.trainingExperience().name(),
            profile.trainingLocation(), profile.trainingLimitations());
    }

    @Override
    @Transactional
    public void confirmTrainingPreference(UUID userId, String field, String expected, String value) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        var row = profiles.selectById(userId);
        String current = switch (field) {
            case "trainingGoal" -> row == null ? null : row.trainingGoal;
            case "trainingExperience" ->
                row == null || row.trainingExperience == null ? null : row.trainingExperience.name();
            case "trainingLocation" -> row == null ? null : row.trainingLocation;
            case "trainingLimitations" -> row == null ? null : row.trainingLimitations;
            default -> throw new ApiProblem(400, "AI_RESPONSE_INVALID", "problem.ai.AI_RESPONSE_INVALID");
        };
        if (!java.util.Objects.equals(current, expected)) {
            throw new ApiProblem(409, "AI_PLANNING_CONFLICT", "problem.ai.AI_PLANNING_CONFLICT");
        }
        if (value == null || value.isBlank() || value.length() > ("trainingLimitations".equals(field) ? 500 : 200)) {
            throw new ApiProblem(400, "AI_RESPONSE_INVALID", "problem.ai.AI_RESPONSE_INVALID");
        }
        TrainingExperience experience = row == null ? null : row.trainingExperience;
        if ("trainingExperience".equals(field)) {
            try {
                experience = TrainingExperience.valueOf(value);
            } catch (IllegalArgumentException ex) {
                throw new ApiProblem(400, "AI_RESPONSE_INVALID", "problem.ai.AI_RESPONSE_INVALID");
            }
        }
        save(userId, user.nickname, row == null ? null : row.gender, row == null ? null : row.birthDate, row == null ? null : row.heightCm,
            row == null ? null : row.weightKg, row == null ? null : row.email,
            "trainingGoal".equals(field) ? value : row == null ? null : row.trainingGoal, experience,
            "trainingLocation".equals(field) ? value : row == null ? null : row.trainingLocation,
            "trainingLimitations".equals(field) ? value : row == null ? null : row.trainingLimitations);
    }

    @Override
    @Transactional
    public void syncLatestWeightKg(UUID userId, BigDecimal weightKg) {
        if (weightKg == null) {
            return;
        }
        Instant now = clock.instant();
        var existing = profiles.selectById(userId);
        if (existing == null) {
            var row = new UserProfile();
            row.userId = userId;
            row.weightKg = weightKg;
            row.updatedAt = now;
            profiles.insert(row);
        } else {
            profiles.update(Wrappers.lambdaUpdate(UserProfile.class).eq(UserProfile::getUserId, userId)
                .set(UserProfile::getWeightKg, weightKg).set(UserProfile::getUpdatedAt, now));
        }
        cache.evictAfterCommit(userId);
    }

    @Transactional
    public Profile save(UUID userId, String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg) {
        return save(userId, nickname, gender, birthDate, heightCm, weightKg, null);
    }

    @Transactional
    public Profile save(UUID userId, String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg, String email) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        var existing = profiles.selectById(userId);
        return save(userId, nickname, gender, birthDate, heightCm, weightKg, email,
            existing == null ? null : existing.trainingGoal, existing == null ? null : existing.trainingExperience,
            existing == null ? null : existing.trainingLocation, existing == null ? null : existing.trainingLimitations);
    }

    @Transactional
    public Profile save(UUID userId, String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg,
                        String email, String trainingGoal, TrainingExperience trainingExperience, String trainingLocation, String trainingLimitations) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        String normalized = nickname == null || nickname.isBlank() ? null : nickname.strip();
        var existing = profiles.selectById(userId);
        var profile = new UserProfile();
        profile.userId = userId;
        profile.email = email == null || email.isBlank() ? null : email.strip();
        profile.gender = gender;
        profile.birthDate = birthDate;
        profile.heightCm = heightCm;
        profile.weightKg = weightKg;
        profile.trainingGoal = trainingGoal;
        profile.trainingExperience = trainingExperience;
        profile.trainingLocation = trainingLocation;
        profile.trainingLimitations = trainingLimitations;
        profile.updatedAt = clock.instant();
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, userId).set(UserAccount::getNickname, normalized));
        if (existing == null) {
            profiles.insert(profile);
        } else {
            profiles.update(Wrappers.lambdaUpdate(UserProfile.class).eq(UserProfile::getUserId, userId)
                .set(UserProfile::getEmail, profile.email).set(UserProfile::getGender, gender).set(UserProfile::getBirthDate, birthDate)
                .set(UserProfile::getHeightCm, heightCm).set(UserProfile::getWeightKg, weightKg)
                .set(UserProfile::getTrainingGoal, trainingGoal).set(UserProfile::getTrainingExperience, trainingExperience)
                .set(UserProfile::getTrainingLocation, trainingLocation).set(UserProfile::getTrainingLimitations, trainingLimitations)
                .set(UserProfile::getUpdatedAt, profile.updatedAt));
        }
        cache.evictAfterCommit(userId);
        return view(normalized, user.avatarUrl, user.onboardingStep, profile);
    }

    @Transactional
    public Profile patch(UUID userId, java.util.Map<String, Object> changes, jakarta.validation.Validator validator, tools.jackson.databind.json.JsonMapper mapper) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        if (!java.util.Set.of("nickname", "gender", "birthDate", "heightCm", "weightKg", "email", "trainingGoal", "trainingExperience", "trainingLocation", "trainingLimitations").containsAll(changes.keySet())) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
        }
        var current = view(user.nickname, user.avatarUrl, user.onboardingStep, profiles.selectById(userId));
        var merged = new java.util.HashMap<String, Object>();
        merged.put("nickname", current.nickname());
        merged.put("gender", current.gender());
        merged.put("birthDate", current.birthDate());
        merged.put("email", current.email());
        merged.put("heightCm", current.heightCm());
        merged.put("weightKg", current.weightKg());
        merged.put("trainingGoal", current.trainingGoal());
        merged.put("trainingExperience", current.trainingExperience());
        merged.put("trainingLocation", current.trainingLocation());
        merged.put("trainingLimitations", current.trainingLimitations());
        merged.putAll(changes);
        io.github.dayz316.ji.identity.internal.controller.UserProfileController.ProfileRequest request;
        try {
            request = mapper.convertValue(merged, io.github.dayz316.ji.identity.internal.controller.UserProfileController.ProfileRequest.class);
        } catch (RuntimeException ex) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
        }
        var violations = validator.validate(request);
        if (!violations.isEmpty()) {
            throw new jakarta.validation.ConstraintViolationException(violations);
        }
        save(userId, request.nickname(), request.gender(), request.birthDate(), request.heightCm(), request.weightKg(), request.email(),
            request.trainingGoal(), request.trainingExperience(), request.trainingLocation(), request.trainingLimitations());
        return view(userId);
    }

    private Object agentValue(Profile profile, String field) {
        return switch (field) {
            case "gender" -> profile.gender() == null ? null : profile.gender().name();
            case "heightCm" -> profile.heightCm();
            case "weightKg" -> profile.weightKg();
            case "trainingGoal" -> profile.trainingGoal();
            case "trainingExperience" ->
                profile.trainingExperience() == null ? null : profile.trainingExperience().name();
            case "trainingLocation" -> profile.trainingLocation();
            case "trainingLimitations" -> profile.trainingLimitations();
            default -> throw new ApiProblem(400, "AI_RESPONSE_INVALID", "problem.ai.AI_RESPONSE_INVALID");
        };
    }

    private Object agentInput(String field, String value) {
        return value != null && java.util.Set.of("heightCm", "weightKg").contains(field) ? new BigDecimal(value) : value;
    }

    @Override
    @Transactional(readOnly = true)
    public Object previewAgentChange(UUID userId, String field, String value) {
        var current = view(userId);
        var before = agentValue(current, field);
        var changes = new java.util.HashMap<String, Object>();
        changes.put(field, agentInput(field, value));
        var request = agentMapper.convertValue(changes, io.github.dayz316.ji.identity.internal.controller.UserProfileController.ProfileRequest.class);
        var violations = agentValidator.validate(request);
        if (!violations.isEmpty()) {
            throw new jakarta.validation.ConstraintViolationException(violations);
        }
        var preview = new java.util.LinkedHashMap<String, Object>();
        preview.put("field", field);
        preview.put("before", before);
        preview.put("after", agentInput(field, value));
        return preview;
    }

    @Override
    @Transactional
    public void applyAgentChange(UUID userId, String field, String value, Object expected) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        var current = view(user.nickname, user.avatarUrl, user.onboardingStep, profiles.selectById(userId));
        var before = agentMapper.valueToTree(agentValue(current, field));
        var previous = agentMapper.valueToTree(expected);
        if (!(before.isNumber() && previous.isNumber() ? before.decimalValue().compareTo(previous.decimalValue()) == 0 : before.equals(previous))) {
            throw new ApiProblem(409, "AI_PLANNING_CONFLICT", "problem.ai.AI_PLANNING_CONFLICT");
        }
        previewAgentChange(userId, field, value);
        var changes = new java.util.HashMap<String, Object>();
        changes.put(field, agentInput(field, value));
        patch(userId, changes, agentValidator, agentMapper);
    }

    @Transactional
    public Profile onboarding(UUID userId, String action, java.util.Map<String, Object> changes, jakarta.validation.Validator validator, tools.jackson.databind.json.JsonMapper mapper) {
        var user = users.selectOne(Wrappers.lambdaQuery(UserAccount.class).eq(UserAccount::getId, userId).last("FOR UPDATE"));
        if (user == null || user.status != UserStatus.ACTIVE) {
            throw ApiProblem.unauthorized();
        }
        if (user.onboardingStep == OnboardingStep.COMPLETED) {
            return view(userId);
        }
        if (!"identity".equals(action) && user.onboardingStep != OnboardingStep.BODY) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT);
        }
        if (!"skip".equals(action)) {
            patch(userId, changes, validator, mapper);
        }
        OnboardingStep next = "identity".equals(action) ? OnboardingStep.BODY : OnboardingStep.COMPLETED;
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, userId).set(UserAccount::getOnboardingStep, next));
        cache.evictAfterCommit(userId);
        return view(userId);
    }

    private Profile view(String nickname, String avatarUrl, OnboardingStep onboardingStep, UserProfile profile) {
        return profile == null ? new Profile(nickname, null, null, null, null, null, avatarUrl, null, onboardingStep, null, null, null, null)
            : new Profile(nickname, profile.gender, profile.birthDate, profile.heightCm, profile.weightKg, profile.updatedAt, avatarUrl, profile.email, onboardingStep,
            profile.trainingGoal, profile.trainingExperience, profile.trainingLocation, profile.trainingLimitations);
    }

    public record Profile(String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg,
                          Instant updatedAt, String avatarUrl, String email, OnboardingStep onboardingStep,
                          String trainingGoal, TrainingExperience trainingExperience, String trainingLocation,
                          String trainingLimitations) {
    }
}
