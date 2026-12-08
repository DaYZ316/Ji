package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.api.TrainingModels.TrainingPreferencesInput;
import io.github.dayz316.ji.training.api.TrainingModels.TrainingPreferencesView;
import io.github.dayz316.ji.training.internal.service.TrainingPreferenceService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/training-preferences")
public class TrainingPreferenceController {
    private final TrainingPreferenceService preferenceService;

    public TrainingPreferenceController(TrainingPreferenceService preferenceService) {
        this.preferenceService = preferenceService;
    }

    @GetMapping
    public TrainingPreferencesView get(@AuthenticationPrincipal UUID user) {
        return preferenceService.get(user);
    }

    @PutMapping
    public TrainingPreferencesView save(@AuthenticationPrincipal UUID user,
                                        @Valid @RequestBody TrainingPreferencesInput input) {
        return preferenceService.save(user, input);
    }
}
