package io.github.dayz316.ji.ai.internal.service;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.*;
public final class AiModels {
    private AiModels() {}
    public enum Source { BUILTIN, BYOK; public int code() { return this == BUILTIN ? 0 : 1; } }
    public record Input(@NotBlank @Size(max=100) String name, @NotBlank @Size(max=2048) String baseUrl,
                        @NotBlank @Size(max=255) String model, @Size(max=8192) String apiKey) {
        @Override public String toString() { return "AI connection input [redacted]"; }
    }
    public record Selection(@NotNull Source source, UUID connectionId) {}
    public record Target(@NotNull Source source, UUID connectionId) {}
    public record Connection(UUID id, String name, String baseUrl, String model, boolean keySaved,
                             Instant checkedAt, String checkedModel, Long checkDurationMs, String icon) {}
    public record Builtin(boolean enabled, String name, String model) {}
    public record Preset(String id, String name, String baseUrl) {}
    public record Settings(Selection selection, Builtin builtin, List<Connection> connections, List<Preset> presets) {}
    public record Icon(String icon) {}
    public record Check(String model, long durationMs, Instant checkedAt) {}
    public record Usage(Source source, long attempts, long successes, long failures, Long inputTokens,
                        Long outputTokens, Long limit, Long globalLimit, Long globalAttempts, Instant resetsAt) {}
}
