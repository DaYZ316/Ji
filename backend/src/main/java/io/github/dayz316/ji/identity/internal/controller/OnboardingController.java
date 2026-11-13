package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender;
import io.github.dayz316.ji.identity.internal.service.UserProfileService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users/me/onboarding")
public class OnboardingController {
    private final UserProfileService profiles;
    private final jakarta.validation.Validator validator;
    private final tools.jackson.databind.json.JsonMapper mapper;

    public OnboardingController(UserProfileService profiles, jakarta.validation.Validator validator, tools.jackson.databind.json.JsonMapper mapper) {
        this.profiles = profiles;
        this.validator = validator;
        this.mapper = mapper;
    }

    @PutMapping("/identity")
    public UserProfileService.Profile identity(@AuthenticationPrincipal UUID user, @Valid @RequestBody IdentityRequest body) {
        var changes = new HashMap<String, Object>();
        changes.put("nickname", body.nickname());
        changes.put("email", body.email());
        return profiles.onboarding(user, "identity", changes, validator, mapper);
    }

    @PutMapping("/body")
    public UserProfileService.Profile body(@AuthenticationPrincipal UUID user, @Valid @RequestBody BodyRequest body) {
        var changes = new HashMap<String, Object>();
        changes.put("gender", body.gender());
        changes.put("birthDate", body.birthDate());
        changes.put("heightCm", body.heightCm());
        changes.put("weightKg", body.weightKg());
        return profiles.onboarding(user, "body", changes, validator, mapper);
    }

    @PostMapping("/skip")
    public UserProfileService.Profile skip(@AuthenticationPrincipal UUID user) {
        return profiles.onboarding(user, "skip", Map.of(), validator, mapper);
    }

    public record IdentityRequest(
        @NotBlank(message = "{validation.required}") @Size(max = 32, message = "{validation.nickname}") String nickname,
        @Email(message = "{validation.email}") @Size(max = 254, message = "{validation.email}") String email) {
        public IdentityRequest {
            nickname = nickname == null ? null : nickname.strip();
            email = email == null ? null : email.strip();
        }
    }

    public record BodyRequest(Gender gender, @PastOrPresent(message = "{validation.birthDate}") LocalDate birthDate,
                              @DecimalMin(value = "0", inclusive = false, message = "{validation.height}") @DecimalMax(value = "300", message = "{validation.height}") @Digits(integer = 3, fraction = 1, message = "{validation.height}") BigDecimal heightCm,
                              @DecimalMin(value = "0", inclusive = false, message = "{validation.weight}") @DecimalMax(value = "1000", message = "{validation.weight}") @Digits(integer = 4, fraction = 2, message = "{validation.weight}") BigDecimal weightKg) {
    }
}
