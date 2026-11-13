package io.github.dayz316.ji.training.api;

import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.*;

public interface ExerciseAdministration {
    Page listSystem(String query, Status status, Muscle muscle, Equipment equipment,
                    Category category, RecordType recordType, int page, int size);

    Detail systemDetail(UUID id);

    Detail saveSystem(UUID actor, UUID id, AdminInput input);

    Detail systemStatus(UUID actor, UUID id, Status status);
}
