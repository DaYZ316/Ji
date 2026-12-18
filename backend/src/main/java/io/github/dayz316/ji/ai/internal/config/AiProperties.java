package io.github.dayz316.ji.ai.internal.config;

import io.github.dayz316.ji.ai.internal.service.AiModels.Protocol;
import io.github.dayz316.ji.ai.internal.service.PublicEndpoint;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.validation.annotation.Validated;

import java.net.URI;
import java.time.Duration;
import java.util.Base64;
import java.util.Locale;

/**
 * AI-owned runtime settings. Each nested record is one operational responsibility so callers can
 * depend on the smallest group they need.
 */
@ConfigurationProperties("app.ai")
@Validated
public record AiProperties(
    Security security,
    Upstream upstream,
    Builtin builtin,
    Tasks tasks,
    Stream stream,
    Research research,
    Cleanup cleanup,
    Limits limits,
    Points points
) {
    public AiProperties {
        security = security == null ? Security.defaults() : security;
        upstream = upstream == null ? Upstream.defaults() : upstream;
        builtin = builtin == null ? Builtin.defaults() : builtin;
        tasks = tasks == null ? Tasks.defaults() : tasks;
        stream = stream == null ? Stream.defaults() : stream;
        research = research == null ? Research.defaults() : research;
        cleanup = cleanup == null ? Cleanup.defaults() : cleanup;
        limits = limits == null ? Limits.defaults() : limits;
        points = points == null ? Points.defaults() : points;
    }

    private static boolean sameOrigin(URI left, URI right) {
        return left.getScheme().toLowerCase(Locale.ROOT).equals(right.getScheme().toLowerCase(Locale.ROOT))
            && left.getHost().equalsIgnoreCase(right.getHost())
            && port(left) == port(right);
    }

    private static int port(URI uri) {
        if (uri.getPort() != -1) {
            return uri.getPort();
        }
        return "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }

    public void validate() {
        validate(false);
    }

    public void validate(boolean production) {
        if (production && upstream.allowLocal()) {
            throw new IllegalStateException("AI_ALLOW_LOCAL_API must be false in prod");
        }
        security.validate();
        upstream.validate();
        builtin.validate(upstream.allowLocal());
        tasks.validate(upstream.requestTimeout());
        stream.validate();
        research.validate();
        if (cleanup.interval() == null || cleanup.interval().compareTo(Duration.ofMinutes(1)) < 0) {
            throw new IllegalStateException("AI_CLEANUP_INTERVAL must be at least 1m");
        }
        limits.validate();
        points.validate();
    }

    @Override
    public String toString() {
        return "AiProperties[security=<redacted>, upstream=" + upstream + ", builtin=" + builtin
            + ", tasks=" + tasks + ", stream=" + stream + ", research=" + research + ", cleanup=" + cleanup
            + ", limits=" + limits + ", points=" + points + "]";
    }

    public record Security(String encryptionKey) {
        public Security {
            encryptionKey = encryptionKey == null ? "" : encryptionKey.strip();
        }

        static Security defaults() {
            return new Security("");
        }

        void validate() {
            if (encryptionKey.isEmpty()) {
                return;
            }
            byte[] bytes;
            try {
                bytes = Base64.getDecoder().decode(encryptionKey);
            } catch (IllegalArgumentException ex) {
                throw new IllegalStateException("AI_ENCRYPTION_KEY must be Base64 of exactly 32 random bytes");
            }
            if (bytes.length != 32) {
                throw new IllegalStateException("AI_ENCRYPTION_KEY must contain exactly 32 random bytes (Base64)");
            }
        }

        @Override
        public String toString() {
            return "Security[encryptionKey=<redacted>]";
        }
    }

    public record Upstream(boolean allowLocal, int maxConcurrency, Duration connectTimeout, Duration requestTimeout) {
        public Upstream {
            connectTimeout = connectTimeout == null ? Duration.ofSeconds(10) : connectTimeout;
            requestTimeout = requestTimeout == null ? Duration.ofSeconds(120) : requestTimeout;
        }

        static Upstream defaults() {
            return new Upstream(false, 8, Duration.ofSeconds(10), Duration.ofSeconds(120));
        }

        void validate() {
            if (maxConcurrency < 1 || maxConcurrency > 32) {
                throw new IllegalStateException("AI_UPSTREAM_MAX_CONCURRENCY must be between 1 and 32");
            }
            if (connectTimeout.isNegative() || connectTimeout.isZero()) {
                throw new IllegalStateException("AI_UPSTREAM_CONNECT_TIMEOUT must be positive");
            }
            if (requestTimeout.compareTo(Duration.ofSeconds(1)) < 0
                || requestTimeout.compareTo(Duration.ofSeconds(120)) > 0) {
                throw new IllegalStateException("AI_REQUEST_TIMEOUT must be between 1s and 120s");
            }
            if (connectTimeout.compareTo(requestTimeout) > 0) {
                throw new IllegalStateException("AI_UPSTREAM_CONNECT_TIMEOUT must not exceed AI_REQUEST_TIMEOUT");
            }
        }
    }

    public record Builtin(boolean enabled, String name, String baseUrl, String apiKey, String model,
                          Protocol protocol, String modelCatalogUrl, boolean visionSupported) {
        @ConstructorBinding
        public Builtin {
            name = name == null || name.isBlank() ? "迹内置 AI" : name.strip();
            baseUrl = baseUrl == null ? "" : baseUrl.strip();
            apiKey = apiKey == null ? "" : apiKey.strip();
            model = model == null ? "" : model.strip();
            protocol = protocol == null ? Protocol.CHAT_COMPLETIONS : protocol;
            modelCatalogUrl = modelCatalogUrl == null ? "" : modelCatalogUrl.strip();
        }

        public Builtin(boolean enabled, String name, String baseUrl, String apiKey, String model,
                       Protocol protocol, String modelCatalogUrl) {
            this(enabled, name, baseUrl, apiKey, model, protocol, modelCatalogUrl, true);
        }

        static Builtin defaults() {
            return new Builtin(false, "迹内置 AI", "", "", "", Protocol.CHAT_COMPLETIONS, "", true);
        }

        void validate(boolean allowLocal) {
            if (!enabled) {
                return;
            }
            String missing = !baseUrl.isEmpty() ? "" : "AI_BUILTIN_BASE_URL";
            if (apiKey.isEmpty()) {
                missing = missing.isEmpty() ? "AI_BUILTIN_API_KEY" : missing + ", AI_BUILTIN_API_KEY";
            }
            if (model.isEmpty()) {
                missing = missing.isEmpty() ? "AI_BUILTIN_MODEL" : missing + ", AI_BUILTIN_MODEL";
            }
            if (!missing.isEmpty()) {
                throw new IllegalStateException("AI_BUILTIN_ENABLED=true requires: " + missing);
            }
            URI base;
            try {
                base = PublicEndpoint.parse(baseUrl, allowLocal);
            } catch (IllegalArgumentException ex) {
                throw new IllegalStateException("AI_BUILTIN_BASE_URL is not an allowed endpoint");
            }
            if (!modelCatalogUrl.isEmpty()) {
                URI catalog;
                try {
                    catalog = PublicEndpoint.parse(modelCatalogUrl, allowLocal);
                } catch (IllegalArgumentException ex) {
                    throw new IllegalStateException("AI_BUILTIN_MODEL_CATALOG_URL is not an allowed endpoint");
                }
                if (!sameOrigin(base, catalog)) {
                    throw new IllegalStateException("AI_BUILTIN_MODEL_CATALOG_URL must be same-origin with AI_BUILTIN_BASE_URL");
                }
            }
        }

        @Override
        public String toString() {
            return "Builtin[enabled=" + enabled + ", name=" + name + ", baseUrl=" + baseUrl
                + ", apiKey=<redacted>, model=" + model
                + ", protocol=" + protocol + ", modelCatalogUrl=" + modelCatalogUrl
                + ", visionSupported=" + visionSupported + "]";
        }
    }

    public record Tasks(boolean enabled, int maxConcurrency, Duration pollInterval, Duration activeTimeout) {
        public Tasks {
            pollInterval = pollInterval == null ? Duration.ofSeconds(1) : pollInterval;
            activeTimeout = activeTimeout == null ? Duration.ofMinutes(10) : activeTimeout;
        }

        static Tasks defaults() {
            return new Tasks(true, 4, Duration.ofSeconds(1), Duration.ofMinutes(10));
        }

        void validate(Duration requestTimeout) {
            if (maxConcurrency < 1 || maxConcurrency > 16) {
                throw new IllegalStateException("AI_TASK_MAX_CONCURRENCY must be between 1 and 16");
            }
            if (pollInterval.compareTo(Duration.ofMillis(200)) < 0
                || pollInterval.compareTo(Duration.ofSeconds(30)) > 0) {
                throw new IllegalStateException("AI_TASK_POLL_INTERVAL must be between 200ms and 30s");
            }
            if (activeTimeout.compareTo(requestTimeout) < 0
                || activeTimeout.compareTo(Duration.ofMinutes(10)) > 0) {
                throw new IllegalStateException("AI_TASK_ACTIVE_TIMEOUT must be at least AI_REQUEST_TIMEOUT and at most 10m");
            }
        }
    }

    public record Stream(boolean enabled, String namespace, String redisUrl, int maxConnections,
                         int maxConnectionsPerUser, Duration heartbeatInterval) {
        public Stream {
            namespace = namespace == null ? "" : namespace.strip();
            redisUrl = redisUrl == null ? "" : redisUrl.strip();
            heartbeatInterval = heartbeatInterval == null ? Duration.ofSeconds(10) : heartbeatInterval;
        }

        static Stream defaults() {
            return new Stream(false, "", "", 64, 8, Duration.ofSeconds(10));
        }

        public void validate() {
            if (maxConnections < 1 || maxConnections > 512) {
                throw new IllegalStateException("AI_SSE_MAX_CONNECTIONS must be between 1 and 512");
            }
            if (maxConnectionsPerUser < 1 || maxConnectionsPerUser > maxConnections) {
                throw new IllegalStateException("AI_SSE_MAX_CONNECTIONS_PER_USER must be between 1 and AI_SSE_MAX_CONNECTIONS");
            }
            if (heartbeatInterval.compareTo(Duration.ofSeconds(1)) < 0
                || heartbeatInterval.compareTo(Duration.ofSeconds(15)) > 0) {
                throw new IllegalStateException("AI_SSE_HEARTBEAT_INTERVAL must be between 1s and 15s");
            }
            if (!enabled) {
                return;
            }
            if (redisUrl.isBlank()) {
                throw new IllegalStateException("启用 AI 流式中转需要 REDIS_URL");
            }
            if (!namespace.matches("[a-zA-Z0-9:_-]+")) {
                throw new IllegalStateException("AI_CHAT_STREAM_NAMESPACE must contain only letters, digits, ':', '_' or '-'");
            }
        }
    }

    public record Research(boolean enabled, String apiKey, int turnSearches, int turnDocuments,
                           int turnSeconds, int userDaily, int globalDaily, int cacheDays) {
        public Research {
            apiKey = apiKey == null ? "" : apiKey.strip();
        }

        static Research defaults() {
            return new Research(false, "", 3, 6, 90, 30, 300, 7);
        }

        void validate() {
            if (turnSearches < 0 || turnDocuments < 0 || turnSeconds < 0 || userDaily < 0 || globalDaily < 0) {
                throw new IllegalStateException("AI 研究额度不能为负数");
            }
            if (cacheDays < 1 || cacheDays > 30) {
                throw new IllegalStateException("AI_RESEARCH_CACHE_DAYS must be between 1 and 30");
            }
            if (enabled && apiKey.isBlank()) {
                throw new IllegalStateException("AI_RESEARCH_ENABLED=true requires TAVILY_API_KEY");
            }
        }

        @Override
        public String toString() {
            return "Research[enabled=" + enabled + ", apiKey=<redacted>, turnSearches=" + turnSearches
                + ", turnDocuments=" + turnDocuments + ", turnSeconds=" + turnSeconds + ", userDaily=" + userDaily
                + ", globalDaily=" + globalDaily + ", cacheDays=" + cacheDays + "]";
        }
    }

    public record Cleanup(boolean enabled, Duration interval) {
        public Cleanup {
            interval = interval == null ? Duration.ofHours(1) : interval;
        }

        static Cleanup defaults() {
            return new Cleanup(true, Duration.ofHours(1));
        }
    }

    public record Limits(Tier free, Tier member, Tier premium, Tier direct, Long builtinGlobal) {
        public Limits {
            free = free == null ? Tier.defaults() : free;
            member = member == null ? Tier.defaults() : member;
            premium = premium == null ? Tier.defaults() : premium;
            direct = direct == null ? Tier.defaults() : direct;
        }

        static Limits defaults() {
            return new Limits(null, null, null, null, null);
        }

        void validate() {
            free.validate("AI_LIMIT_FREE");
            member.validate("AI_LIMIT_MEMBER");
            premium.validate("AI_LIMIT_PREMIUM");
            direct.validate("AI_LIMIT_DIRECT");
            if (builtinGlobal != null && builtinGlobal < 0) {
                throw new IllegalStateException("AI_LIMIT_BUILTIN_GLOBAL must be zero or positive");
            }
        }
    }

    /**
     * Product AI credits. Only the official channel consumes points; custom channels keep using
     * the user's own provider billing. Grants live in {@code ai_point_grant} and are consumed in
     * FEFO order without any balance cap.
     */
    public record Points(
        long freeWelcome,
        long freeDaily,
        long goCycle,
        long goDaily,
        long plusCycle,
        long plusDaily,
        long directWelcome,
        long directDaily,
        int cycleDays,
        int dailyTtlDays,
        long inputPer1k,
        long outputPer1k,
        long minPerRequest,
        long fastFixedPoints
    ) {
        static Points defaults() {
            return new Points(600, 15, 2000, 50, 7000, 150, 1000, 30, 7, 7, 1, 2, 1, 1);
        }

        void validate() {
            if (freeWelcome < 0 || freeDaily < 0 || goCycle < 0 || goDaily < 0
                || plusCycle < 0 || plusDaily < 0 || directWelcome < 0 || directDaily < 0) {
                throw new IllegalStateException("AI_POINTS_* grants must be zero or positive");
            }
            if (cycleDays < 1) {
                throw new IllegalStateException("AI_POINTS_CYCLE_DAYS must be at least 1");
            }
            if (dailyTtlDays < 1) {
                throw new IllegalStateException("AI_POINTS_DAILY_TTL_DAYS must be at least 1");
            }
            if (inputPer1k < 0 || outputPer1k < 0) {
                throw new IllegalStateException("AI_POINTS_*_PER_1K must be zero or positive");
            }
            if (minPerRequest < 1) {
                throw new IllegalStateException("AI_POINTS_MIN_REQUEST must be at least 1");
            }
            if (fastFixedPoints < 1) {
                throw new IllegalStateException("AI_POINTS_FAST_FIXED must be at least 1");
            }
        }
    }

    public record Tier(Long byok, Long builtin) {
        static Tier defaults() {
            return new Tier(null, null);
        }

        public Long forSource(io.github.dayz316.ji.ai.internal.service.AiModels.Source source) {
            return source == io.github.dayz316.ji.ai.internal.service.AiModels.Source.BUILTIN ? builtin : byok;
        }

        void validate(String prefix) {
            if (byok != null && byok < 0) {
                throw new IllegalStateException(prefix + "_BYOK must be zero or positive");
            }
            if (builtin != null && builtin < 0) {
                throw new IllegalStateException(prefix + "_BUILTIN must be zero or positive");
            }
        }
    }
}
