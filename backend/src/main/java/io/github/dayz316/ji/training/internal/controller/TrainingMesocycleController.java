package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.api.TrainingModels.MesocycleInput;
import io.github.dayz316.ji.training.api.TrainingModels.MesocycleView;
import io.github.dayz316.ji.training.api.TrainingModels.Mutation;
import io.github.dayz316.ji.training.internal.service.TrainingMesocycleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/training-mesocycles")
public class TrainingMesocycleController {
    private final TrainingMesocycleService mesocycles;

    public TrainingMesocycleController(TrainingMesocycleService mesocycles) {
        this.mesocycles = mesocycles;
    }

    @GetMapping("/active")
    public MesocycleView active(@AuthenticationPrincipal UUID user,
                                @RequestParam(defaultValue = "UTC") String timeZone) {
        return mesocycles.active(user, timeZone);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MesocycleView create(@AuthenticationPrincipal UUID user,
                                @Valid @RequestBody MesocycleInput input) {
        return mesocycles.create(user, input);
    }

    @PostMapping("/{id}/archive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archive(@AuthenticationPrincipal UUID user,
                        @PathVariable UUID id,
                        @Valid @RequestBody Mutation input) {
        mesocycles.archive(user, id, input);
    }
}
