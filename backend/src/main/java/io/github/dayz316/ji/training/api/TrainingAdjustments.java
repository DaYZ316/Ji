package io.github.dayz316.ji.training.api;

import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.TrainingModels.*;

/**
 * A complete proposed layout; protected sets must be retained verbatim.
 */
public interface TrainingAdjustments {
    Session adjustmentContext(UUID user, UUID workout);

    Plan planningContext(UUID user, UUID plan);

    String workoutName(UUID user, UUID workout);

    String planName(UUID user, UUID plan);

    Preview previewAdjustment(UUID user, UUID workout, Adjustment input);

    Session applyAdjustment(UUID user, UUID workout, UUID operation, Instant occurredAt, Adjustment input);

    record AdjustedSet(UUID setId, @NotNull @Valid Target target) {
    }

    record AdjustedItem(UUID workoutExerciseId, @NotNull UUID exerciseId, @NotNull RecordType recordType,
                        @Min(0) @Max(3600) int restSeconds, @Size(max = 1000) String notes,
                        @NotEmpty @Size(max = 30) List<@NotNull @Valid AdjustedSet> sets) {
    }

    record Adjustment(@Min(0) long workoutVersion,
                      @NotNull @Size(max = 50) List<@NotNull @Valid AdjustedItem> exercises) {
    }

    record Preview(Session before, Session after) {
    }
}
