package io.github.dayz316.ji.administration.internal.controller;

import io.github.dayz316.ji.training.api.ExerciseAdministration;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.*;

@RestController
@RequestMapping("/api/v1/admin/exercises")
public class AdminExercisesController {
    private final ExerciseAdministration exercises;

    public AdminExercisesController(ExerciseAdministration exercises) {
        this.exercises = exercises;
    }

    @GetMapping
    public Page list(@RequestParam(defaultValue = "") String query, @RequestParam(required = false) Status status,
                     @RequestParam(required = false) Muscle muscle, @RequestParam(required = false) Equipment equipment,
                     @RequestParam(required = false) Category category, @RequestParam(required = false) RecordType recordType,
                     @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return exercises.listSystem(query, status, muscle, equipment, category, recordType, page, size);
    }

    @GetMapping("/{id}")
    public Detail detail(@PathVariable UUID id) {
        return exercises.systemDetail(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Detail create(@AuthenticationPrincipal UUID actor, @Valid @RequestBody AdminInput input) {
        return exercises.saveSystem(actor, null, input);
    }

    @PutMapping("/{id}")
    public Detail update(@AuthenticationPrincipal UUID actor, @PathVariable UUID id, @Valid @RequestBody AdminInput input) {
        return exercises.saveSystem(actor, id, input);
    }

    @PutMapping("/{id}/status")
    public Detail status(@AuthenticationPrincipal UUID actor, @PathVariable UUID id, @Valid @RequestBody StatusInput input) {
        return exercises.systemStatus(actor, id, input.status());
    }
}
