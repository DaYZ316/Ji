package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.annotation.EnumValue;
import io.github.dayz316.ji.membership.api.MembershipTier;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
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

    public record Target(@NotNull Source source, UUID connectionId) {
    }

    public record Connection(UUID id, String name, String baseUrl, String model, boolean keySaved,
                             Instant checkedAt, String checkedModel, Long checkDurationMs, String icon,
                             String provider, Protocol protocol, String modelCatalogUrl,
                             boolean visionSupported, Instant visionCheckedAt) {
        public Connection(UUID id, String name, String baseUrl, String model, boolean keySaved,
                          Instant checkedAt, String checkedModel, Long checkDurationMs, String icon,
                          String provider, Protocol protocol, String modelCatalogUrl) {
            this(id, name, baseUrl, model, keySaved, checkedAt, checkedModel, checkDurationMs, icon,
                provider, protocol, modelCatalogUrl, false, null);
        }
    }

    public record Builtin(boolean enabled, String name, String model, boolean visionSupported) {
        public Builtin(boolean enabled, String name, String model) {
            this(enabled, name, model, false);
        }
    }

    public record OfficialSettings(boolean configured, UUID activeChannelId, Builtin builtin,
                                    List<Connection> connections, List<Preset> presets) {
    }

    public record OfficialSelection(UUID channelId) {
    }

    public record Preset(String id, String provider, String name, String baseUrl, Protocol protocol,
                         String modelCatalogUrl) {
    }

    /**
     * The current plan and its official-channel credit pools. Points are granted via
     * {@code ai_point_grant} (Free welcome / Direct emergency, 7-day subscription cycle, rolling
     * daily bonus, and permanent top-up packs). {@code totalPoints} and {@code monthlyPoints} are
     * null for administrators that do not use official credits.
     */
    public record Plan(
        MembershipTier tier,
        boolean aiEnabled,
        boolean officialEnabled,
        boolean byokEnabled,
        boolean usesPoints,
        boolean admin,
        Long totalPoints,
        Long baseRemainingPoints,
        Long baseTotalPoints,
        long dailyRemainingPoints,
        long dailyGrantPoints,
        int dailyTtlDays,
        Instant nextDailyExpiryAt,
        Long monthlyPoints,
        long usedPoints,
        Instant periodStart,
        Instant periodEnd,
        int cycleDays,
        long topupRemainingPoints,
        boolean fastAiEnabled,
        int freeDailyFastLimit,
        int freeDailyFastUsed,
        Instant freeDailyResetsAt,
        long fastFixedPoints,
        boolean dailyClaimedToday,
        boolean dailyClaimable,
        boolean visionEnabled
    ) {
        public Plan(
            MembershipTier tier,
            boolean aiEnabled,
            boolean officialEnabled,
            boolean byokEnabled,
            boolean usesPoints,
            boolean admin,
            Long totalPoints,
            Long baseRemainingPoints,
            Long baseTotalPoints,
            long dailyRemainingPoints,
            long dailyGrantPoints,
            int dailyTtlDays,
            Instant nextDailyExpiryAt,
            Long monthlyPoints,
            long usedPoints,
            Instant periodStart,
            Instant periodEnd,
            int cycleDays,
            long topupRemainingPoints,
            boolean fastAiEnabled,
            int freeDailyFastLimit,
            int freeDailyFastUsed,
            Instant freeDailyResetsAt,
            long fastFixedPoints,
            boolean dailyClaimedToday,
            boolean dailyClaimable
        ) {
            this(tier, aiEnabled, officialEnabled, byokEnabled, usesPoints, admin,
                totalPoints, baseRemainingPoints, baseTotalPoints, dailyRemainingPoints,
                dailyGrantPoints, dailyTtlDays, nextDailyExpiryAt, monthlyPoints, usedPoints,
                periodStart, periodEnd, cycleDays, topupRemainingPoints, fastAiEnabled,
                freeDailyFastLimit, freeDailyFastUsed, freeDailyResetsAt, fastFixedPoints,
                dailyClaimedToday, dailyClaimable, false);
        }
    }

    public record DailyBonusClaim(long grantedPoints, boolean alreadyClaimed, Plan plan) {
    }

    public enum GrantType {
        FREE_WELCOME, SUBSCRIPTION_MONTHLY, DAILY_BONUS, TOPUP_PACK
    }

    public enum GrantStatus {
        ACTIVE, DEPLETED, EXPIRED, INACTIVE
    }

    public record PointsBilling(
        long inputPer1k,
        long outputPer1k,
        long minPerRequest,
        long fastFixedPoints,
        int dailyTtlDays,
        int cycleDays
    ) {
    }

    public enum PointCodeStatus {
        ACTIVE(0),
        REDEEMED(1),
        REVOKED(2);

        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @EnumValue
        private final int code;

        PointCodeStatus(int code) {
            this.code = code;
        }
    }

    public record PointRedemptionResult(long grantedPoints, String codeMask, Plan plan) {
    }

    public record CreatePointCodeBatchInput(long points, int count, Instant expiresAt, String batchNote) {
    }

    public record CreatedPointCode(UUID id, String code, String codeMask, long points, Instant expiresAt,
                                   String batchNote, Instant createdAt) {
    }

    public record CreatePointCodeBatchResult(List<CreatedPointCode> items) {
    }

    public record PointCodeView(UUID id, String code, String codeMask, long points, PointCodeStatus status, String batchNote,
                                Instant expiresAt, UUID createdBy, String createdByUsername, Instant createdAt,
                                UUID redeemedBy, String redeemedByUsername, Instant redeemedAt, Instant revokedAt) {
    }

    public record PointCodePage(List<PointCodeView> items, int page, int size, long totalElements, int totalPages) {
    }

    public record PointGrantItem(
        UUID id,
        GrantType type,
        String grantKey,
        long amount,
        long remaining,
        long used,
        Instant effectiveAt,
        Instant expiresAt,
        Instant createdAt,
        GrantStatus status
    ) {
    }

    public record DailyPointUsage(
        LocalDate date,
        long points,
        long attempts,
        long fastAttempts,
        Long inputTokens,
        Long outputTokens
    ) {
    }

    public record PointsLedger(
        Plan plan,
        PointsBilling billing,
        List<PointGrantItem> grants,
        List<DailyPointUsage> dailyUsage,
        String timeZone
    ) {
    }

    public record Settings(Selection selection, Builtin builtin, List<Connection> connections, List<Preset> presets,
                           Plan plan) {
        public Settings(Selection selection, Builtin builtin, List<Connection> connections, List<Preset> presets) {
            this(selection, builtin, connections, presets, null);
        }
    }

    public record Icon(String icon) {
    }

    public record IconInput(@NotBlank @Size(max = 2048) String baseUrl) {
    }

    public record Check(String model, long durationMs, Instant checkedAt, boolean visionSupported) {
        public Check(String model, long durationMs, Instant checkedAt) {
            this(model, durationMs, checkedAt, false);
        }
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
