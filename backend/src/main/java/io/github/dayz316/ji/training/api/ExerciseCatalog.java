package io.github.dayz316.ji.training.api;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExerciseCatalog {
    record Reference(UUID id, String name, String englishName, String instructions) {}
    List<Reference> candidates(UUID user, String query, int page, int size);
    Reference reference(UUID user, UUID id);
    Optional<Reference> match(UUID user, String exactName);
    record PlanningCandidate(UUID id, String name, String englishName, ExerciseModels.Origin origin,
        ExerciseModels.RecordType recordType, List<ExerciseModels.Muscle> muscles,
        List<ExerciseModels.Equipment> equipment, ExerciseModels.Category category, String difficulty,
        String instructions) {}
    record CandidatePool(List<PlanningCandidate> items, List<String> unresolvedNames) {}
    CandidatePool planningCandidates(UUID user, List<ExerciseModels.Equipment> equipment,
        List<ExerciseModels.Muscle> muscles, List<String> names, List<UUID> preferred);
}
