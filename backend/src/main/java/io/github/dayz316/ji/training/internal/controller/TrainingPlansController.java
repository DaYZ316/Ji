package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.internal.service.TrainingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.TrainingModels.*;

@RestController
@RequestMapping("/api/v1/training-plans")
public class TrainingPlansController {
    private final TrainingService training;

    public TrainingPlansController(TrainingService training) {
        this.training = training;
    }

    @GetMapping
    public List<PlanSummary> list(@AuthenticationPrincipal UUID user) {
        return training.plans(user);
    }

    @GetMapping("/{id}")
    public Plan detail(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return training.plan(user, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Plan create(@AuthenticationPrincipal UUID user, @Valid @RequestBody PlanInput input) {
        return training.savePlan(user, null, input);
    }

    @PutMapping("/{id}")
    public Plan update(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody PlanInput input) {
        return training.savePlan(user, id, input);
    }

    @PostMapping("/{id}/copy")
    @ResponseStatus(HttpStatus.CREATED)
    public Plan copy(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        return training.copyPlan(user, id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        training.deletePlan(user, id, input);
    }
}
