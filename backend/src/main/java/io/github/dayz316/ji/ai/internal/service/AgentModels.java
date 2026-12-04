package io.github.dayz316.ji.ai.internal.service;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class AgentModels {
    // Stored codes remain stable across enum/legacy rows.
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

    public record ToolView(UUID id, UUID operationId, String name, Object arguments, Object preview, Object result,
                           String state, long revision, Instant createdAt, UUID assistantEntryId) {
    }

    public record Context(UUID user, UUID task, UUID operation, boolean english) {
        public Context(UUID user, UUID task, UUID operation) {
            this(user, task, operation, false);
        }
    }

    public record RunState(List<Map<String, Object>> messages, int requests, int calls, long activeMillis) {
    }
}
