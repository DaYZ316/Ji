package io.github.dayz316.ji.ai.internal.service;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class AgentModels {
    // Stored codes are explicit and remain stable across enum changes.
    public static final int NEW = 0, WAITING = 1, SUCCEEDED = 2, FAILED = 3, DENIED = 4, INVALIDATED = 5, CLIENT = 6, SUGGESTED = 7;

    private AgentModels() {
    }

    public static String state(int value) {
        return switch (value) {
            case NEW -> "NEW";
            case WAITING -> "WAITING";
            case SUCCEEDED -> "SUCCEEDED";
            case FAILED -> "FAILED";
            case DENIED -> "DENIED";
            case INVALIDATED -> "INVALIDATED";
            case CLIENT -> "CLIENT";
            case SUGGESTED -> "SUGGESTED";
            default -> throw new IllegalArgumentException();
        };
    }

    public enum Trust {
        READ_ONLY, CONFIRM, TRUSTED;

        public static Trust from(int code) {
            return switch (code) {
                case 0 -> READ_ONLY;
                case 1 -> CONFIRM;
                case 2 -> TRUSTED;
                default -> throw new IllegalArgumentException();
            };
        }

        public int code() {
            return switch (this) {
                case READ_ONLY -> 0;
                case CONFIRM -> 1;
                case TRUSTED -> 2;
            };
        }
    }

    public enum ClientStatus {SUCCEEDED, CANCELLED, UNAVAILABLE}

    public enum Consent {ACCEPT, REJECT, REVISE, UNCLEAR}

    public record Permission(Trust trustLevel, long version) {
    }

    public record PermissionInput(@NotNull UUID operationId, @Min(0) long version, @NotNull Trust trustLevel) {
    }

    public record OutputPreferences(@NotNull Boolean expandReasoning, @NotNull Boolean expandTools,
                                    @NotNull Boolean autoCollapse) {
        public static OutputPreferences defaults() {
            return new OutputPreferences(false, false, true);
        }
    }

    public record Defaults(Trust trustLevel, long version, OutputPreferences output) {
    }

    public record DefaultsInput(@NotNull UUID operationId, @Min(0) long version, Trust trustLevel,
                                @jakarta.validation.Valid OutputPreferences output) {
        @AssertTrue
        public boolean isChangePresent() {
            return trustLevel != null || output != null;
        }
    }

    public record Decision(@NotNull UUID operationId, @Min(0) long version, @Min(0) long previewVersion,
                           boolean accept) {
    }

    public record ToolDraft(@NotNull UUID operationId, @Min(0) long version, @Min(0) long previewVersion,
                            @NotNull @jakarta.validation.Valid io.github.dayz316.ji.training.api.TrainingPlanning.Draft draft) {
    }

    public record ClientResult(@NotNull UUID operationId, @Min(0) long version, @Min(0) long previewVersion,
                               @NotNull UUID originOperationId, @NotNull ClientStatus status) {
    }

    public record ToolView(UUID id, UUID operationId, String name, Object arguments, Object preview, Object result,
                           String state, long revision, Instant createdAt, UUID assistantEntryId) {
    }

    public record PendingConfirmation(@NotNull UUID toolCallId, @Min(0) long previewVersion) {
    }

    public record ConsentReply(@NotNull Consent decision, @NotNull @Size(max = 4000) String evidence,
                               @NotNull @Size(max = 4000) String reply) {
    }

    public record Context(UUID user, UUID task, UUID operation, List<String> userMessages,
                          Map<String, String> loadedSkills, boolean english) {
        public Context(UUID user, UUID task, UUID operation, List<String> userMessages) {
            this(user, task, operation, userMessages, Map.of(), false);
        }

        public Context(UUID user, UUID task, UUID operation, List<String> userMessages,
                       Map<String, String> loadedSkills) {
            this(user, task, operation, userMessages, loadedSkills, false);
        }
    }

    public record Preview(Object before, Object after, Object guard, Object advice) {
        public Preview(Object before, Object after, Object guard) {
            this(before, after, guard, null);
        }
    }

    public record RunState(List<Map<String, Object>> messages, int requests, int calls, long activeMillis) {
    }
}
