package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;
import io.github.dayz316.ji.training.api.TrainingModels.PlanItemInput;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanExercise;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.internal.service.TrainingRules.*;

/**
 * Exercise availability checks, locking and snapshot conversion shared by plan and workout writes.
 */
@Component
public class TrainingExerciseSupport {
    private final ExerciseService catalog;
    private final ExerciseStorage storage;
    private final JsonMapper json;

    public TrainingExerciseSupport(ExerciseService catalog, ExerciseStorage storage, JsonMapper json) {
        this.catalog = catalog;
        this.storage = storage;
        this.json = json;
    }

    public void lockExercises(List<UUID> ids) {
        for (var id : ids.stream().distinct().sorted().toList()) {
            storage.lock(id);
        }
    }

    public Detail detail(UUID user, UUID id) {
        return catalog.detail(user, id);
    }

    public Detail resolve(UUID user, PlanItemInput input, TrainingPlanExercise old) {
        var current = catalog.planningDetail(user, input.exerciseId());
        if (current.isEmpty() && old == null) {
            throw conflict("TRAINING_EXERCISE_UNAVAILABLE", "problem.trainingExerciseUnavailable");
        }
        var detail = current.orElseGet(() -> snapshot(old.snapshot));
        if (detail.recordType() != input.recordType()) {
            throw conflict("TRAINING_TYPE_CHANGED", "problem.trainingTypeChanged");
        }
        if (input.sets().isEmpty() || input.sets().size() > 30) {
            throw invalid();
        }
        for (var target : input.sets()) {
            validateValues(input.recordType(), target.values());
        }
        return detail;
    }

    public void requireActive(UUID user, UUID id, RecordType type) {
        Detail d;
        try {
            d = catalog.detail(user, id);
        } catch (ApiProblem ex) {
            if (ex.status != 404) {
                throw ex;
            }
            throw conflict("TRAINING_EXERCISE_UNAVAILABLE", "problem.trainingExerciseUnavailable");
        }
        if (d.status() != Status.ACTIVE) {
            throw conflict("TRAINING_EXERCISE_UNAVAILABLE", "problem.trainingExerciseUnavailable");
        }
        if (d.recordType() != type) {
            throw conflict("TRAINING_TYPE_CHANGED", "problem.trainingTypeChanged");
        }
    }

    public Detail snapshot(String value) {
        return json.readValue(value, Detail.class);
    }

    public String toSnapshot(Detail detail) {
        return json.writeValueAsString(detail);
    }
}
