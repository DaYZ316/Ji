package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender;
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

    public UserProfileController(UserProfileService profiles) { this.profiles = profiles; }

    @GetMapping
    public UserProfileService.Profile get(@AuthenticationPrincipal UUID user) { return profiles.view(user); }

    @PutMapping
    public UserProfileService.Profile save(@AuthenticationPrincipal UUID user, @Valid @RequestBody ProfileRequest body) {
        return profiles.save(user, body.nickname(), body.gender(), body.birthDate(), body.heightCm(), body.weightKg());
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
        @Digits(integer = 4, fraction = 2, message = "{validation.weight}") BigDecimal weightKg) {
        public ProfileRequest { nickname = nickname == null ? null : nickname.strip(); }
    }
}
