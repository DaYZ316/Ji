package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.api.TrainingModels.Mutation;
import io.github.dayz316.ji.training.api.TrainingModels.WeeklyProgressionView;
import io.github.dayz316.ji.training.internal.service.TrainingProgressionService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/training-progressions")
public class TrainingProgressionController {
    private final TrainingProgressionService progressions;

    public TrainingProgressionController(TrainingProgressionService progressions) {
        this.progressions = progressions;
    }

    @GetMapping("/latest")
    public WeeklyProgressionView latest(@AuthenticationPrincipal UUID user,
                                        @RequestParam(defaultValue = "UTC") String timeZone) {
        return progressions.latest(user, timeZone);
    }

    @PostMapping("/{id}/apply")
    public WeeklyProgressionView apply(@AuthenticationPrincipal UUID user,
                                       @PathVariable UUID id,
                                       @Valid @RequestBody Mutation input) {
        return progressions.apply(user, id, input);
    }

    @PostMapping("/{id}/dismiss")
    public WeeklyProgressionView dismiss(@AuthenticationPrincipal UUID user,
                                         @PathVariable UUID id,
                                         @Valid @RequestBody Mutation input) {
        return progressions.dismiss(user, id, input);
    }
}
