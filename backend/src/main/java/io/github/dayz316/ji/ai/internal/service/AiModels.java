package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.membership.api.MembershipTier;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AiModels {
    /**
     * Model discovery has no single model; the aggregate uses a stable sentinel the UI can label.
     */
    public static final String MODEL_QUERY = "*";

    private AiModels() {
    }

    public enum Source {
        BUILTIN, BYOK;

        public int code() {
            return this == BUILTIN ? 0 : 1;
        }
    }

    public enum Workload {
        FAST_STRUCTURED, DEEP_AGENT
    }

    /**
     * The kind of outbound request recorded in the connection-level daily aggregate.
     */
    public enum RequestKind {
        MODELS, CHECK, GENERATE, AGENT, FAST_INLINE;

        public int code() {
            return switch (this) {
                case MODELS -> 0;
                case CHECK -> 1;
                case GENERATE -> 2;
                case AGENT -> 3;
                case FAST_INLINE -> 4;
            };
        }
    }

    public enum UsagePeriod {
        TODAY, LAST_7_DAYS, LAST_30_DAYS;

        public static UsagePeriod parse(String value) {
            if (value == null || value.isBlank()) {
                return TODAY;
            }
            for (var period : values()) {
                if (period.name().equalsIgnoreCase(value.strip())) {
                    return period;
                }
            }
            throw new IllegalArgumentException();
        }

        public java.time.LocalDate from(java.time.LocalDate to) {
            return switch (this) {
                case TODAY -> to;
                case LAST_7_DAYS -> to.minusDays(6);
                case LAST_30_DAYS -> to.minusDays(29);
            };
        }
    }

    public enum QuotaStatus {OK, NO_SUBSCRIPTION, AUTH_FAILED, UNSUPPORTED, UNAVAILABLE, CONSOLE_AUTH_REQUIRED}

    /**
     * Wire protocols are stored as explicit codes so later enum changes cannot reinterpret old rows.
     */
    public enum Protocol {
        CHAT_COMPLETIONS, RESPONSES, ANTHROPIC_MESSAGES;

        public static Protocol from(int code) {
            return switch (code) {
                case 0 -> CHAT_COMPLETIONS;
                case 1 -> RESPONSES;
                case 2 -> ANTHROPIC_MESSAGES;
                default -> throw new IllegalArgumentException();
            };
        }

        public int code() {
            return switch (this) {
                case CHAT_COMPLETIONS -> 0;
                case RESPONSES -> 1;
                case ANTHROPIC_MESSAGES -> 2;
            };
        }
    }

    /**
     * A provider window; percentages are always consumed/remaining percentages, never raw fractions.
     */
    public record QuotaWindow(String key, String label, String model, Double remainingPercent,
                              Double usedPercent, Instant resetsAt, boolean unlimited, boolean limited) {
    }

    public record QuotaView(UUID connectionId, String provider, QuotaStatus status, String plan,
                            List<QuotaWindow> windows, Instant checkedAt, Instant attemptedAt,
                            boolean stale, String consoleUrl, List<QuotaBalance> balances) {
        public QuotaView(UUID connectionId, String provider, QuotaStatus status, String plan,
                         List<QuotaWindow> windows, Instant checkedAt, Instant attemptedAt,
                         boolean stale, String consoleUrl) {
            this(connectionId, provider, status, plan, windows, checkedAt, attemptedAt, stale, consoleUrl, List.of());
        }
    }

    public record QuotaBalance(String currency, String remaining, String granted, String paid) {
    }

    public record SourceUsage(Source source, long attempts, long successes, long failures,
                              Long inputTokens, Long outputTokens, Long limit) {
    }

    public record ModelUsage(String model, long attempts, long successes, long failures,
                             Long inputTokens, Long outputTokens) {
    }

    public record ConnectionUsage(String key, UUID connectionId, String name, String provider, Source source,
                                  boolean deleted, boolean current, long attempts, long successes, long failures,
                                  Long inputTokens, Long outputTokens, List<ModelUsage> models) {
    }

    public record UsageSummary(UsagePeriod period, java.time.LocalDate from, java.time.LocalDate to,
                               String timeZone, List<SourceUsage> sources, List<ConnectionUsage> connections,
                               java.time.LocalDate detailFrom, boolean tokensIncomplete) {
    }

    public record Input(@NotBlank @Size(max = 100) String name, @NotBlank @Size(max = 2048) String baseUrl,
                        @NotBlank @Size(max = 255) String model, @Size(max = 8192) String apiKey,
                        @Size(max = 40) String provider, Protocol protocol,
                        @Size(max = 2048) String modelCatalogUrl) {
        public Input(String name, String baseUrl, String model, String apiKey) {
            this(name, baseUrl, model, apiKey, null, null, null);
        }

        @Override
        public String toString() {
            return "AI connection input [redacted]";
        }
    }

    public record PreviewInput(@NotBlank @Size(max = 2048) String baseUrl, @Size(max = 8192) String apiKey,
                               Protocol protocol, @Size(max = 2048) String modelCatalogUrl,
                               UUID connectionId) {
        @Override
        public String toString() {
            return "AI model preview input [redacted]";
        }
    }

    public record Selection(@NotNull Source source, UUID connectionId) {
    }

    public record FastSelection(Source source, UUID connectionId) {
    }

    public record Target(@NotNull Source source, UUID connectionId) {
    }

    public record Connection(UUID id, String name, String baseUrl, String model, boolean keySaved,
                             Instant checkedAt, String checkedModel, Long checkDurationMs, String icon,
                             String provider, Protocol protocol, String modelCatalogUrl) {
    }

    public record Builtin(boolean enabled, String name, String model) {
    }

    public record OfficialSettings(boolean configured, UUID activeChannelId, Builtin builtin,
                                    List<Connection> connections, List<Preset> presets,
                                    UUID fastChannelId, Builtin fastBuiltin) {
        public OfficialSettings(boolean configured, UUID activeChannelId, Builtin builtin,
                                List<Connection> connections, List<Preset> presets) {
            this(configured, activeChannelId, builtin, connections, presets, null, builtin);
        }
    }

    public record OfficialSelection(UUID channelId) {
    }

    public record Preset(String id, String provider, String name, String baseUrl, Protocol protocol,
                         String modelCatalogUrl) {
    }

    /**
     * The current plan and its official-channel credit window. Points are monthly and anchored to
     * the active subscription; {@code monthlyPoints} is null for administrators who are not
     * budget-limited, and Free accounts keep {@code aiEnabled=false} while receiving daily fast trials.
     */
    public record Plan(MembershipTier tier, boolean aiEnabled, boolean byokEnabled, boolean admin,
                       Long monthlyPoints, long usedPoints, Instant periodStart, Instant periodEnd,
                       boolean fastAiEnabled, int freeDailyFastLimit, int freeDailyFastUsed,
                       Instant freeDailyResetsAt, long fastFixedPoints) {
        public Plan(MembershipTier tier, boolean aiEnabled, boolean byokEnabled, boolean admin,
                    Long monthlyPoints, long usedPoints, Instant periodStart, Instant periodEnd) {
            this(tier, aiEnabled, byokEnabled, admin, monthlyPoints, usedPoints, periodStart, periodEnd,
                aiEnabled, 0, 0, null, 1L);
        }
    }

    public record Settings(Selection selection, Builtin builtin, List<Connection> connections, List<Preset> presets,
                           Plan plan, Selection fastSelection, Builtin fastBuiltin) {
        public Settings(Selection selection, Builtin builtin, List<Connection> connections, List<Preset> presets) {
            this(selection, builtin, connections, presets, null, null, builtin);
        }

        public Settings(Selection selection, Builtin builtin, List<Connection> connections, List<Preset> presets,
                        Plan plan) {
            this(selection, builtin, connections, presets, plan, null, builtin);
        }
    }

    public record Icon(String icon) {
    }

    public record IconInput(@NotBlank @Size(max = 2048) String baseUrl) {
    }

    public record Check(String model, long durationMs, Instant checkedAt) {
    }

    /**
     * A discovered model; protocol and baseUrl are set only when a preset documents them.
     */
    public record ModelOption(String id, String name, Protocol protocol, String baseUrl) {
    }

    public record ModelPreview(List<ModelOption> models, String baseUrl, String modelCatalogUrl) {
    }

    public record Usage(Source source, long attempts, long successes, long failures, Long inputTokens,
                        Long outputTokens, Long limit, Long globalLimit, Long globalAttempts, Instant resetsAt) {
    }
}
