package io.github.dayz316.ji.training.api;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface ExerciseCatalog {
    ExerciseModels.Page list(UUID user, String query, ExerciseModels.View view, boolean archived, ExerciseModels.Muscle muscle, ExerciseModels.Equipment equipment, ExerciseModels.Category category, ExerciseModels.RecordType recordType, int page, int size);

    ExerciseModels.Detail detail(UUID user, UUID id);

    ExerciseModels.SourceSummary copySource(UUID user, UUID id);

    ExerciseModels.Detail save(UUID user, UUID id, ExerciseModels.Input input);

    ExerciseModels.Detail status(UUID user, UUID id, ExerciseModels.Status status);

    void favorite(UUID user, UUID id, boolean add);

    Object previewSave(UUID user, UUID id, ExerciseModels.Input input);

    List<Reference> candidates(UUID user, String query, int page, int size);

    Reference reference(UUID user, UUID id);

    Optional<Reference> match(UUID user, String exactName);

    CandidatePool planningCandidates(UUID user, List<ExerciseModels.Equipment> equipment,
                                     List<ExerciseModels.Muscle> muscles, List<String> names, List<UUID> preferred);

    Map<UUID, String> localizedOfficialNames(Collection<UUID> ids);

    record Reference(UUID id, String name, String englishName, String instructions) {
    }

    record PlanningCandidate(UUID id, String name, String englishName, ExerciseModels.Origin origin,
                             ExerciseModels.RecordType recordType, List<ExerciseModels.Muscle> muscles,
                             List<ExerciseModels.Equipment> equipment, ExerciseModels.Category category,
                             String difficulty,
                             String instructions) {
    }

    record CandidatePool(List<PlanningCandidate> items, List<String> unresolvedNames) {
    }
}
