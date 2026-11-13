package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender;
import io.github.dayz316.ji.identity.internal.entity.UserProfile.TrainingExperience;
import io.github.dayz316.ji.identity.internal.service.UserProfileService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users/me/profile")
public class UserProfileController {
    private final UserProfileService profiles;
    private final jakarta.validation.Validator validator;
    private final tools.jackson.databind.json.JsonMapper mapper;

    public UserProfileController(UserProfileService profiles, jakarta.validation.Validator validator, tools.jackson.databind.json.JsonMapper mapper) {
        this.profiles = profiles;
        this.validator = validator;
        this.mapper = mapper;
    }

    @GetMapping
    public UserProfileService.Profile get(@AuthenticationPrincipal UUID user) {
        return profiles.view(user);
    }

    @PatchMapping
    public UserProfileService.Profile patch(@AuthenticationPrincipal UUID user, @RequestBody java.util.Map<String, Object> body) {
        return profiles.patch(user, body, validator, mapper);
    }

    @PutMapping
    public UserProfileService.Profile save(@AuthenticationPrincipal UUID user, @Valid @RequestBody ProfileRequest body) {
        return profiles.save(user, body.nickname(), body.gender(), body.birthDate(), body.heightCm(), body.weightKg(), body.email(),
            body.trainingGoal(), body.trainingExperience(), body.trainingLocation(), body.trainingLimitations());
    }

    public record ProfileRequest(
        @Size(max = 32, message = "{validation.nickname}") String nickname,
        Gender gender,
        @PastOrPresent(message = "{validation.birthDate}") LocalDate birthDate,
        @DecimalMin(value = "0", inclusive = false, message = "{validation.height}")
        @DecimalMax(value = "300", message = "{validation.height}")
        @Digits(integer = 3, fraction = 1, message = "{validation.height}") BigDecimal heightCm,
        @DecimalMin(value = "0", inclusive = false, message = "{validation.weight}")
        @DecimalMax(value = "1000", message = "{validation.weight}")
        @Digits(integer = 4, fraction = 2, message = "{validation.weight}") BigDecimal weightKg,
        @Email(message = "{validation.email}") @Size(max = 254, message = "{validation.email}") String email,
        @Size(max = 200, message = "{validation.trainingGoal}") String trainingGoal,
        TrainingExperience trainingExperience,
        @Size(max = 200, message = "{validation.trainingLocation}") String trainingLocation,
        @Size(max = 500, message = "{validation.trainingLimitations}") String trainingLimitations) {
        public ProfileRequest(String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg) {
            this(nickname, gender, birthDate, heightCm, weightKg, null);
        }

        public ProfileRequest(String nickname, Gender gender, LocalDate birthDate, BigDecimal heightCm, BigDecimal weightKg, String email) {
            this(nickname, gender, birthDate, heightCm, weightKg, email, null, null, null, null);
        }

        public ProfileRequest {
            nickname = clean(nickname);
            email = clean(email);
            trainingGoal = clean(trainingGoal);
            trainingLocation = clean(trainingLocation);
            trainingLimitations = clean(trainingLimitations);
        }

        private static String clean(String value) {
            return value == null || value.isBlank() ? null : value.strip();
        }
    }
}
