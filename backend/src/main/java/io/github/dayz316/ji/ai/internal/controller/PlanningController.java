package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.PlanningService;
import io.github.dayz316.ji.training.api.TrainingModels.Plan;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;

@RestController
@RequestMapping("/api/v1/ai/plan-sessions")
public class PlanningController {
    private final PlanningService planning;

    public PlanningController(PlanningService planning) {
        this.planning = planning;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Session create(@AuthenticationPrincipal UUID user, @Valid @RequestBody Mutation input) {
        return planning.create(user, input);
    }

    @GetMapping("/current")
    public ResponseEntity<Session> current(@AuthenticationPrincipal UUID user) {
        var session = planning.current(user);
        return session == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(session);
    }

    @GetMapping("/{id}")
    public Session get(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return planning.get(user, id);
    }

    @PostMapping("/{id}/turns")
    public Session turn(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody TurnInput input) {
        return planning.turn(user, id, input);
    }

    @PutMapping("/{id}/draft")
    public Session draft(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody DraftInput input) {
        return planning.draft(user, id, input);
    }

    @PostMapping("/{id}/save")
    public Plan save(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        return planning.save(user, id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void discard(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        planning.discard(user, id, input);
    }
}
