package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.TrainingAdjustments.Adjustment;
import io.github.dayz316.ji.training.api.TrainingPlanning.Draft;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;

public final class TaskModels {
    private TaskModels() {
    }

    public enum TaskType {TRAINING_PLAN, WORKOUT_ADJUSTMENT, AGENT}

    public enum Feedback {
        NONE(0), LIKE(1), DISLIKE(2);

        public final int code;

        Feedback(int code) {
            this.code = code;
        }

        public static Feedback from(Integer code) {
            return switch (code) {
                case null -> NONE;
                case 0 -> NONE;
                case 1 -> LIKE;
                case 2 -> DISLIKE;
                default -> throw new IllegalArgumentException("Unknown feedback code: " + code);
            };
        }
    }

    public record FeedbackUpdate(@NotNull Feedback feedback) {
    }

    public record Create(@NotNull UUID operationId, @Min(0) long version, @NotNull TaskType type,
                         UUID workoutId, UUID planId, UUID parentTaskId) {
    }

    public record Apply(@NotNull UUID operationId, @Min(0) long version, @NotNull UUID artifactRevisionId) {
    }

    public record Delete(@NotNull UUID operationId, @Min(0) long version, boolean deleteMemories) {
    }

    public record DraftUpdate(@NotNull UUID operationId, @Min(0) long version, @Valid Draft plan,
                              @Valid Adjustment adjustment) {
    }

    public record Resubmit(@NotNull UUID operationId, @Min(0) long version,
                           @NotBlank @Size(max = 4000) String message) {
    }

    public record MemoryUpdate(@NotNull UUID operationId, @Min(0) long version,
                               @NotBlank @Size(max = 1000) String content) {
    }

    public record MemoryDecision(@NotNull UUID operationId, @Min(0) long version, @NotNull UUID entryId,
                                 @NotBlank @Size(max = 80) String proposalId, boolean accept) {
    }

    public record MemoryOffer(String id, String field, String value, String evidence, String previousValue) {
    }

    public record Reply(List<Question> questions, String rationale, List<MemoryOffer> memories) {
    }

    public record AdjustmentProposal(@NotNull @Size(max = 3) List<@NotNull @Valid Question> questions,
                                     @Valid Adjustment adjustment, @NotNull @Size(max = 4000) String rationale,
                                     @Valid Fact load,
                                     @Size(max = 3) List<@NotNull @Valid MemoryProposal> memories) {
        public AdjustmentProposal {
            memories = memories == null ? List.of() : List.copyOf(memories);
        }
    }

    public record Task(UUID id, long version, TaskType type, String title, String status, String displayState,
                       UUID workoutId, String workoutName, UUID planId, String planName, UUID parentTaskId,
                       UUID savedPlanId, UUID artifactRevisionId,
                       Object draft, Object preview, List<Question> questions, String rationale, boolean processing,
                       boolean canApply,
                       UUID operationId, UUID lastTurnOperationId, String errorCode, Instant updatedAt,
                       AgentModels.Trust trustLevel, boolean agent, boolean titlePending, String errorMessage) {
    }

    public record Card(UUID id, TaskType type, String title, String status, String displayState, String summary,
                       Instant updatedAt) {
    }

    public record Entry(UUID id, String kind, Object content, Instant createdAt, UUID operationId, Feedback feedback) {
    }

    public record Artifact(UUID id, long revision, String source, Object payload, Instant createdAt) {
    }

    public record Memory(UUID id, String content, long version, UUID sourceTaskId, Instant updatedAt) {
    }

    public record Slice<T>(List<T> items, int page, int totalPages, long totalElements) {
    }
}
