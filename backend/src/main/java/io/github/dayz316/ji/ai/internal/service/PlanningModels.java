package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.TrainingModels.Plan;
import io.github.dayz316.ji.training.api.TrainingPlanning.Draft;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class PlanningModels {
    private PlanningModels() {
    }

    public record Mutation(@NotNull UUID operationId, @Min(0) long version) {
    }

    public record TurnInput(
        @NotNull UUID operationId,
        @Min(0) long version,
        @Size(max = 4000) String message,
        @Size(max = 64) String timeZone,
        @Size(max = 4) List<@NotBlank @Size(max = 3_000_000) String> images
    ) {
        public TurnInput {
            message = message == null ? "" : message;
            images = images == null ? List.of() : List.copyOf(images);
        }

        public TurnInput(UUID operationId, long version, String message) {
            this(operationId, version, message, null, List.of());
        }

        public TurnInput(UUID operationId, long version, String message, String timeZone) {
            this(operationId, version, message, timeZone, List.of());
        }

        @AssertTrue(message = "{validation.required}")
        public boolean hasContent() {
            return !message.isBlank() || !images.isEmpty();
        }
    }

    public record DraftInput(@NotNull UUID operationId, @Min(0) long version, @NotNull @Valid Draft draft) {
    }

    public record Question(@NotBlank @Size(max = 80) String id, @NotBlank @Size(max = 500) String text,
                           @NotNull @Size(max = 6) List<@NotBlank @Size(max = 200) String> options) {
    }

    /**
     * Evidence must quote an owner-authored turn or its matching stored profile condition.
     */
    public record Fact(@NotBlank @Size(max = 1000) String value, @NotBlank @Size(max = 1000) String evidence) {
    }

    public record Assessment(@NotNull @Size(max = 6) Map<String, @NotNull @Valid Fact> facts,
                             @NotNull @Size(max = 3) List<@NotNull @Valid Question> questions,
                             @NotNull @Size(max = 15) List<@NotNull Muscle> muscles,
                             @NotNull @Size(max = 26) List<@NotNull Equipment> equipment,
                             @NotNull @Size(max = 30) List<@NotBlank @Size(max = 160) String> exerciseNames) {
    }

    public record MemoryProposal(@NotBlank @Size(max = 80) String id, @NotBlank @Size(max = 40) String field,
                                 @NotBlank @Size(max = 1000) String value,
                                 @NotBlank @Size(max = 1000) String evidence) {
    }

    public record Proposal(@NotNull @Size(max = 3) List<@NotNull @Valid Question> questions,
                           @Valid Draft draft, @NotNull @Size(max = 4000) String rationale,
                           @Size(max = 3) List<@NotNull @Valid MemoryProposal> memories) {
        public Proposal {
            memories = memories == null ? List.of() : List.copyOf(memories);
        }

        public Proposal(List<Question> questions, Draft draft, String rationale) {
            this(questions, draft, rationale, List.of());
        }
    }

    public record Turn(UUID id, String message, Proposal response, String errorCode, boolean processing,
                       Instant createdAt) {
    }

    public record Session(UUID id, long version, String status, List<Turn> turns, List<Question> questions,
                          Plan draft, String rationale, boolean canSave, boolean processing, Instant processingUntil,
                          UUID savedPlanId, Instant updatedAt) {
    }
}
