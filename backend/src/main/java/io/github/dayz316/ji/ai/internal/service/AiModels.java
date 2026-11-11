package io.github.dayz316.ji.ai.internal.service;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.*;
public final class AiModels {
    private AiModels() {}
    public enum Source { BUILTIN, BYOK; public int code() { return this == BUILTIN ? 0 : 1; } }
    /** Wire protocols are stored as explicit codes so later enum changes cannot reinterpret old rows. */
    public enum Protocol {
        CHAT_COMPLETIONS, RESPONSES, ANTHROPIC_MESSAGES;
        public int code() { return switch(this) { case CHAT_COMPLETIONS->0; case RESPONSES->1; case ANTHROPIC_MESSAGES->2; }; }
        public static Protocol from(int code) { return switch(code) {
            case 0->CHAT_COMPLETIONS; case 1->RESPONSES; case 2->ANTHROPIC_MESSAGES; default->throw new IllegalArgumentException(); }; }
    }
    public record Input(@NotBlank @Size(max=100) String name, @NotBlank @Size(max=2048) String baseUrl,
                        @NotBlank @Size(max=255) String model, @Size(max=8192) String apiKey,
                        @Size(max=40) String provider, Protocol protocol,
                        @Size(max=2048) String modelCatalogUrl) {
        public Input(String name,String baseUrl,String model,String apiKey) {
            this(name,baseUrl,model,apiKey,null,null,null);
        }
        @Override public String toString() { return "AI connection input [redacted]"; }
    }
    public record PreviewInput(@NotBlank @Size(max=2048) String baseUrl, @Size(max=8192) String apiKey,
                               Protocol protocol, @Size(max=2048) String modelCatalogUrl,
                               UUID connectionId) {
        @Override public String toString() { return "AI model preview input [redacted]"; }
    }
    public record Selection(@NotNull Source source, UUID connectionId) {}
    public record Target(@NotNull Source source, UUID connectionId) {}
    public record Connection(UUID id, String name, String baseUrl, String model, boolean keySaved,
                             Instant checkedAt, String checkedModel, Long checkDurationMs, String icon,
                             String provider, Protocol protocol, String modelCatalogUrl) {}
    public record Builtin(boolean enabled, String name, String model) {}
    public record Preset(String id, String provider, String name, String baseUrl, Protocol protocol,
                         String modelCatalogUrl) {}
    public record Settings(Selection selection, Builtin builtin, List<Connection> connections, List<Preset> presets) {}
    public record Icon(String icon) {}
    public record Check(String model, long durationMs, Instant checkedAt) {}
    /** A discovered model; protocol and baseUrl are set only when a preset documents them. */
    public record ModelOption(String id, String name, Protocol protocol, String baseUrl) {}
    public record ModelPreview(List<ModelOption> models, String baseUrl, String modelCatalogUrl) {}
    public record Usage(Source source, long attempts, long successes, long failures, Long inputTokens,
                        Long outputTokens, Long limit, Long globalLimit, Long globalAttempts, Instant resetsAt) {}
}
