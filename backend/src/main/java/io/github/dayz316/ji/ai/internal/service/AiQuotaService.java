package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.math.BigDecimal;
import java.util.function.Supplier;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;

/**
 * Reads supplier plan quotas from fixed official endpoints. Only the backend decrypts keys;
 * unrecognised endpoints never receive a key, and responses are reduced to window metadata.
 */
@Service
public class AiQuotaService {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final long QUOTA_TIMEOUT_NANOS = 6_000_000_000L;
    static final int MAX_CACHE_ENTRIES = 512;
    static final Duration CACHE_RETENTION = Duration.ofMinutes(30);
    private final AiConnectionMapper connections;
    private final AiProperties properties;
    private final Clock clock;
    private final AiUpstream upstream;
    private final Object cacheLock = new Object();
    private final Map<ScopeKey, Cached> cache = new LinkedHashMap<>(64, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<ScopeKey, Cached> eldest) {
            return size() > MAX_CACHE_ENTRIES;
        }
    };
    private final Map<Key, CompletableFuture<QuotaView>> inFlight = new ConcurrentHashMap<>();

    public AiQuotaService(AiConnectionMapper connections, AiProperties properties, Clock clock, AiUpstream upstream) {
        this.connections = connections;
        this.properties = properties;
        this.clock = clock;
        this.upstream = upstream;
    }

    private static String snapshot(AiConnection c) {
        return c.updatedAt + "|" + c.baseUrl + "|" + c.model + "|" + c.protocol + "|"
            + Base64.getEncoder().encodeToString(c.keyNonce == null ? new byte[0] : c.keyNonce);
    }

    private static QuotaView await(CompletableFuture<QuotaView> future) {
        try {
            return future.get(8, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw AiService.problem(502, "AI_UPSTREAM_FAILED");
        } catch (TimeoutException e) {
            throw AiService.problem(504, "AI_UPSTREAM_TIMEOUT");
        } catch (ExecutionException e) {
            if (e.getCause() instanceof ApiProblem problem) {
                throw problem;
            }
            throw AiService.problem(502, "AI_UPSTREAM_FAILED");
        }
    }

    private static QuotaView failure(String provider, QuotaStatus status) {
        return new QuotaView(null, provider, status, null, List.of(), null, null, false, null);
    }

    /**
     * Recognition is based on the actual endpoint host and path, never on the display name.
     */
    static Target recognize(AiConnection connection) {
        return recognize(connection.baseUrl);
    }

    static Target recognize(String baseUrl) {
        final URI uri;
        try {
            uri = URI.create(baseUrl);
        } catch (IllegalArgumentException e) {
            return null;
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getUserInfo() != null
            || (uri.getPort() != -1 && uri.getPort() != 443)) {
            return null;
        }
        String path = uri.getPath() == null ? "" : uri.getPath();
        if ("api.deepseek.com".equals(host)) {
            return new Target("deepseek", "https://api.deepseek.com/user/balance", AiUpstream.Auth.BEARER, null);
        }
        if (Set.of("api.moonshot.cn", "api.moonshot.ai").contains(host)) {
            return new Target(host.endsWith(".cn") ? "moonshot-cn" : "moonshot-intl",
                "https://" + host + "/v1/users/me/balance", AiUpstream.Auth.BEARER, null);
        }
        if ("openrouter.ai".equals(host) && path.startsWith("/api/")) {
            return new Target("openrouter", "https://openrouter.ai/api/v1/key", AiUpstream.Auth.BEARER, null);
        }
        if ("opencode.ai".equals(host) && (path.startsWith("/inference/go/") || path.startsWith("/zen/go"))) {
            return new Target("opencode-go", "https://opencode.ai/zen/go/v1/usage", AiUpstream.Auth.BEARER, null);
        }
        if (Set.of("api.minimaxi.com", "api.minimax.io", "www.minimax.io").contains(host)) {
            return new Target("minimax", "https://" + host + "/v1/token_plan/remains", AiUpstream.Auth.BEARER, null);
        }
        if (Set.of("open.bigmodel.cn", "bigmodel.cn", "api.z.ai").contains(host)) {
            return new Target("zhipu", "https://" + host + "/api/monitor/usage/quota/limit", AiUpstream.Auth.RAW, null);
        }
        if (Set.of("api.kimi.com", "api.kimi.ai").contains(host)) {
            return new Target("kimi", "https://" + host + "/coding/v1/usages", AiUpstream.Auth.BEARER, null);
        }
        if ("coding.dashscope.aliyuncs.com".equals(host) || "coding-intl.dashscope.aliyuncs.com".equals(host)
            || (host.startsWith("token-plan.") && host.endsWith(".maas.aliyuncs.com"))) {
            return new Target("bailian", null, AiUpstream.Auth.BEARER,
                host.contains("intl") || host.contains("ap-southeast")
                    ? "https://modelstudio.console.alibabacloud.com" : "https://bailian.console.aliyun.com");
        }
        return null;
    }

    private static String consoleUrl(String baseUrl) {
        try {
            String host = URI.create(baseUrl).getHost();
            return switch (host == null ? "" : host.toLowerCase(Locale.ROOT)) {
                case "api.openai.com" -> "https://platform.openai.com/settings/organization/billing/overview";
                case "api.anthropic.com" -> "https://platform.claude.com/settings/billing";
                case "api.siliconflow.cn" -> "https://cloud.siliconflow.cn/account/ak";
                case "dashscope.aliyuncs.com" -> "https://bailian.console.aliyun.com";
                case "dashscope-intl.aliyuncs.com" -> "https://modelstudio.console.alibabacloud.com";
                case "opencode.ai" -> "https://opencode.ai/zen";
                default -> null;
            };
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    static QuotaView parse(String provider, int status, byte[] body) {
        if (status == 401) {
            return failure(provider, QuotaStatus.AUTH_FAILED);
        }
        if (status == 403) {
            return failure(provider, "opencode-go".equals(provider)
                ? QuotaStatus.NO_SUBSCRIPTION : QuotaStatus.AUTH_FAILED);
        }
        if (status == 404) {
            return failure(provider, QuotaStatus.UNSUPPORTED);
        }
        if (status == 429) {
            return failure(provider, QuotaStatus.UNAVAILABLE);
        }
        if (status < 200 || status >= 300) {
            return failure(provider, QuotaStatus.UNAVAILABLE);
        }
        try {
            var root = JSON.readTree(body);
            if ("deepseek".equals(provider) || provider.startsWith("moonshot-")) {
                return balance(provider, root);
            }
            var parsed = switch (provider) {
                case "openrouter" -> openRouter(root);
                case "opencode-go" -> openCode(root);
                case "minimax" -> minimax(root);
                case "zhipu" -> zhipu(root);
                case "kimi" -> kimi(root);
                default -> new Parsed(null, List.of());
            };
            var statusValue = parsed.windows().isEmpty() ? QuotaStatus.NO_SUBSCRIPTION : QuotaStatus.OK;
            return new QuotaView(null, provider, statusValue, parsed.plan(), parsed.windows(), null, null, false, null);
        } catch (ProviderFailure problem) {
            return failure(provider, problem.status);
        } catch (RuntimeException e) {
            return failure(provider, QuotaStatus.UNAVAILABLE);
        }
    }

    private static String amount(JsonNode value) {
        if (value.isMissingNode() || value.isNull() || value.isBoolean()) {
            return null;
        }
        try {
            return new BigDecimal(value.asString()).toPlainString();
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static QuotaView balance(String provider, JsonNode root) {
        var balances = new ArrayList<QuotaBalance>();
        if ("deepseek".equals(provider)) {
            for (var item : root.path("balance_infos")) {
                String remaining = amount(item.path("total_balance"));
                String currency = item.path("currency").asString("");
                if (remaining != null && Set.of("CNY", "USD").contains(currency)) {
                    balances.add(new QuotaBalance(currency, remaining, amount(item.path("granted_balance")),
                        amount(item.path("topped_up_balance"))));
                }
            }
        } else {
            var data = root.path("data");
            String remaining = amount(data.path("available_balance"));
            if (remaining != null) {
                balances.add(new QuotaBalance("moonshot-cn".equals(provider) ? "CNY" : "USD", remaining,
                    amount(data.path("voucher_balance")), amount(data.path("cash_balance"))));
            }
        }
        return new QuotaView(null, provider, balances.isEmpty() ? QuotaStatus.UNAVAILABLE : QuotaStatus.OK,
            null, List.of(), null, null, false, null, List.copyOf(balances));
    }

    private static Parsed openRouter(JsonNode root) {
        var data = root.path("data");
        if (!data.isObject() || !data.has("limit")) {
            throw new ProviderFailure(QuotaStatus.UNAVAILABLE);
        }
        if (data.path("limit").isNull()) {
            return new Parsed(null, List.of(new QuotaWindow("key-limit", "Key 限额", null,
                null, null, null, true, false)));
        }
        String total = amount(data.path("limit"));
        String remaining = amount(data.path("limit_remaining"));
        if (total == null || remaining == null || new BigDecimal(total).signum() < 0) {
            throw new ProviderFailure(QuotaStatus.UNAVAILABLE);
        }
        double percent = new BigDecimal(total).signum() == 0 ? 0
            : new BigDecimal(remaining).divide(new BigDecimal(total), java.math.MathContext.DECIMAL64).doubleValue() * 100;
        return new Parsed(null, List.of(new QuotaWindow("key-limit", "Key 限额（USD）", null,
            clamp(percent), clamp(100 - percent), null, false, new BigDecimal(remaining).signum() <= 0)));
    }

    private static Parsed openCode(JsonNode root) {
        var usage = root.path("usage");
        var windows = new ArrayList<QuotaWindow>();
        for (String key : List.of("rolling", "weekly", "monthly")) {
            var node = usage.path(key);
            if (!node.isObject()) {
                continue;
            }
            Double percent = decimal(node, "percent");
            if (percent == null) {
                continue;
            }
            windows.add(window(key, null, null, percent, "rate-limited".equals(node.path("status").asString()),
                instant(node, "resetsAt")));
        }
        return new Parsed(null, windows);
    }

    private static Parsed minimax(JsonNode root) {
        var base = root.path("base_resp");
        if (base.isObject() && base.path("status_code").asInt(0) != 0) {
            int code = base.path("status_code").asInt();
            throw new ProviderFailure(code == 1004 || code == 2049 ? QuotaStatus.AUTH_FAILED
                : code == 1008 ? QuotaStatus.NO_SUBSCRIPTION : QuotaStatus.UNAVAILABLE);
        }
        var payload = root.path("data").isObject() ? root.path("data") : root;
        var remains = payload.path("model_remains");
        JsonNode chat = null;
        if (remains.isArray() && !remains.isEmpty()) {
            for (var item : remains) {
                String name = item.path("model_name").asString("").toLowerCase(Locale.ROOT);
                if ("general".equals(name) || name.startsWith("minimax-m")) {
                    chat = item;
                    break;
                }
            }
            if (chat == null) {
                for (var item : remains) {
                    int interval = item.path("current_interval_status").asInt(0);
                    int weekly = item.path("current_weekly_status").asInt(0);
                    if (interval == 1 || interval == 2 || weekly == 1 || weekly == 2) {
                        chat = item;
                        break;
                    }
                }
            }
            if (chat == null) {
                chat = remains.get(0);
            }
        }
        var windows = new ArrayList<QuotaWindow>();
        String model = chat == null ? null : chat.path("model_name").asString(null);
        if (chat != null) {
            addMiniMaxWindow(windows, "5h", chat, "interval", "end_time", model);
            addMiniMaxWindow(windows, "weekly", chat, "weekly", "weekly_end_time", model);
        }
        if (windows.isEmpty()) {
            Double percent = decimal(payload, "used_percent");
            if (percent == null) {
                percent = decimal(payload, "usedPercent");
            }
            if (percent == null) {
                percent = decimal(payload, "used_ratio");
            }
            if (percent == null) {
                percent = decimal(payload, "usedRatio");
            }
            if (percent == null) {
                Long total = number(payload, "total");
                Long remaining = number(payload, "remaining");
                if (total != null && total > 0 && remaining != null) {
                    percent = (total - remaining) * 100.0 / total;
                }
            }
            if (percent != null && percent <= 1) {
                percent *= 100;
            }
            if (percent != null) {
                windows.add(window("window", null, model, percent, false,
                    firstInstant(payload, "reset_time", "resetAt", "reset_at", "next_reset_time", "end_time")));
            }
        }
        return new Parsed(null, windows);
    }

    private static void addMiniMaxWindow(List<QuotaWindow> windows, String key, JsonNode node, String prefix,
                                         String resetField, String model) {
        Double remainingPercent = decimal(node, "current_" + prefix + "_remaining_percent");
        Long total = number(node, "current_" + prefix + "_total_count");
        Long remaining = number(node, "current_" + prefix + "_usage_count");
        Integer status = integer(node, "current_" + prefix + "_status");
        Double used = null;
        if (remainingPercent != null) {
            used = 100 - remainingPercent;
        } else if (total != null && total > 0 && remaining != null) {
            used = (total - remaining) * 100.0 / total;
        }
        if (used == null) {
            return;
        }
        boolean unlimited = status != null && status == 3;
        windows.add(new QuotaWindow(key, null, model, unlimited ? null : clamp(100 - used), clamp(used),
            instant(node, resetField), unlimited, false));
    }

    private static Parsed zhipu(JsonNode root) {
        int code = root.path("code").asInt(200);
        if (code != 200) {
            throw new ProviderFailure(code == 401 || code == 403 ? QuotaStatus.AUTH_FAILED
                : code == 404 ? QuotaStatus.UNSUPPORTED : QuotaStatus.UNAVAILABLE);
        }
        if (root.path("success").isBoolean() && !root.path("success").asBoolean()) {
            throw new ProviderFailure(QuotaStatus.UNAVAILABLE);
        }
        var data = root.path("data");
        var limits = data.path("limits");
        var windows = new ArrayList<QuotaWindow>();
        if (limits.isArray()) {
            for (var item : limits) {
                String type = item.path("type").asString("");
                Integer unit = integer(item, "unit");
                Integer number = integer(item, "number");
                String key = null;
                if ("TOKENS_LIMIT".equals(type) && unit != null && unit == 3 && number != null && number == 5) {
                    key = "5h";
                } else if ("TOKENS_LIMIT".equals(type) && unit != null && unit == 6) {
                    key = "weekly";
                } else if ("TIME_LIMIT".equals(type) && unit != null && unit == 5 && number != null && number == 1) {
                    key = "mcp";
                }
                if (key == null) {
                    continue;
                }
                Double percent = decimal(item, "percentage");
                if (percent == null) {
                    continue;
                }
                windows.add(window(key, null, null, percent, false, instant(item, "nextResetTime")));
            }
        }
        return new Parsed(data.path("level").asString(null), windows);
    }

    private static Parsed kimi(JsonNode root) {
        var payload = root.path("data").isObject() ? root.path("data") : root;
        var windows = new ArrayList<QuotaWindow>();
        var quota = payload.path("quota");
        if (quota.isObject()) {
            var usages = quota.path("usages");
            addKimi(usages, "limit5h", "5h", windows);
            addKimi(usages, "limit7d", "weekly", windows);
            addKimi(usages, "limitMonthTotal", "monthly", windows);
        }
        if (windows.isEmpty()) {
            var usage = payload.path("usage");
            if (usage.isObject()) {
                addKimiWindow("weekly", usage, windows);
            }
            var limits = payload.path("limits");
            if (limits.isArray()) {
                for (var item : limits) {
                    var window = item.path("window");
                    String label = windowLabel(window.path("duration").asInt(0), window.path("timeUnit").asString(""));
                    addKimiWindow(label, item.path("detail"), windows);
                }
            }
        }
        if (windows.isEmpty()) {
            var usages = payload.path("usages");
            addKimi(usages, "limit_5h", "5h", windows);
            addKimi(usages, "limit_7d", "weekly", windows);
            addKimi(usages, "limit_month_total", "monthly", windows);
        }
        return new Parsed(payload.path("user").path("membership").path("level").asString(null), windows);
    }

    private static void addKimi(JsonNode usages, String field, String key, List<QuotaWindow> windows) {
        var node = usages.path(field);
        if (node.isObject()) {
            addKimiWindow(key, node, windows);
        }
    }

    private static void addKimiWindow(String key, JsonNode node, List<QuotaWindow> windows) {
        Double ratio = decimal(node, "usedRatio");
        if (ratio == null) {
            ratio = decimal(node, "used_ratio");
        }
        Double used;
        if (ratio != null) {
            used = ratio <= 1 ? ratio * 100 : ratio;
        } else {
            Long limit = number(node, "limit");
            Long usedValue = number(node, "used");
            Long remaining = number(node, "remaining");
            if (usedValue == null && remaining != null && limit != null) {
                usedValue = limit - remaining;
            }
            used = limit != null && limit > 0 && usedValue != null ? usedValue * 100.0 / limit : null;
        }
        if (used == null) {
            return;
        }
        windows.add(window(key, null, null, used, false,
            firstInstant(node, "resetAt", "resetTime", "reset_at", "reset_time")));
    }

    private static String windowLabel(int duration, String unit) {
        String value = unit == null ? "" : unit.toLowerCase(Locale.ROOT).replaceFirst("^time_unit_", "").replaceFirst("s$", "");
        if (duration <= 0 || value.isEmpty()) {
            return "window";
        }
        if ("minute".equals(value) && duration >= 60 && duration % 60 == 0) {
            duration /= 60;
            value = "hour";
        }
        if ("hour".equals(value) && duration == 5) {
            return "5h";
        }
        if ("hour".equals(value)) {
            return duration + "h";
        }
        if (("day".equals(value) || "week".equals(value)) && (duration == 7 || "week".equals(value))) {
            return "weekly";
        }
        if ("month".equals(value)) {
            return "monthly";
        }
        return duration + value;
    }

    private static QuotaWindow window(String key, String label, String model, Double usedPercent,
                                      boolean limited, Instant resetsAt) {
        if (usedPercent == null) {
            return null;
        }
        double used = clamp(usedPercent);
        return new QuotaWindow(key, label, model, clamp(100 - used), used, resetsAt, false, limited);
    }

    private static double clamp(double value) {
        return Math.clamp(value, 0, 100);
    }

    private static Long number(JsonNode node, String field) {
        var value = node.path(field);
        if (value.isIntegralNumber() && value.canConvertToLong()) {
            return value.asLong();
        }
        if (value.isString()) {
            try {
                return Long.parseLong(value.asString().strip());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static Integer integer(JsonNode node, String field) {
        Long value = number(node, field);
        return value == null || value < Integer.MIN_VALUE || value > Integer.MAX_VALUE ? null : value.intValue();
    }

    private static Double decimal(JsonNode node, String field) {
        var value = node.path(field);
        if (value.isNumber()) {
            return value.asDouble();
        }
        if (value.isString()) {
            try {
                return Double.parseDouble(value.asString().strip());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static Instant firstInstant(JsonNode node, String... fields) {
        for (String field : fields) {
            var value = instant(node, field);
            if (value != null) {
                return value;
            }
        }
        return null;
    }

    private static Instant instant(JsonNode node, String field) {
        var value = node.path(field);
        if (value.isNumber()) {
            return epoch(value.asDouble());
        }
        if (!value.isString() || value.asString().isBlank()) {
            return null;
        }
        String text = value.asString().strip();
        if (text.matches("\\d+(\\.\\d+)?")) {
            try {
                return epoch(Double.parseDouble(text));
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        try {
            return Instant.parse(text);
        } catch (RuntimeException ignored) {
        }
        try {
            return OffsetDateTime.parse(text).toInstant();
        } catch (RuntimeException ignored) {
        }
        try {
            return LocalDateTime.parse(text).toInstant(ZoneOffset.UTC);
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private static Instant epoch(double value) {
        if (!Double.isFinite(value) || value <= 0) {
            return null;
        }
        long millis = value < 1e12 ? (long) (value * 1000) : (long) value;
        return Instant.ofEpochMilli(millis);
    }

    private CredentialCipher cipher() {
        try {
            return new CredentialCipher(properties.security().encryptionKey());
        } catch (IllegalStateException e) {
            throw AiService.problem(503, "AI_KEY_UNAVAILABLE");
        }
    }

    private AiConnection owned(UUID user, UUID id) {
        if (id == null) {
            throw AiService.problem(400, "AI_INVALID");
        }
        var c = connections.selectOne(new QueryWrapper<AiConnection>().eq("user_id", user).eq("id", id));
        if (c == null) {
            throw AiService.problem(404, "AI_CONNECTION_NOT_FOUND");
        }
        return c;
    }

    public void invalidate(UUID user, UUID connectionId) {
        if (connectionId == null) {
            return;
        }
        synchronized (cacheLock) {
            cache.remove(new ScopeKey(user, connectionId, false));
            cache.remove(new ScopeKey(user, connectionId, true));
        }
    }

    int cachedSize() {
        synchronized (cacheLock) {
            return cache.size();
        }
    }

    private Cached getCached(ScopeKey scopeKey, String snapshot, Instant now) {
        synchronized (cacheLock) {
            var cached = cache.get(scopeKey);
            if (cached == null) {
                return null;
            }
            if (!cached.snapshot().equals(snapshot) || !now.isBefore(cached.outboundAt().plus(CACHE_RETENTION))) {
                cache.remove(scopeKey);
                return null;
            }
            return cached;
        }
    }

    private void putCached(ScopeKey scopeKey, Cached entry, Instant now) {
        synchronized (cacheLock) {
            cache.entrySet().removeIf(item -> !now.isBefore(item.getValue().outboundAt().plus(CACHE_RETENTION)));
            cache.put(scopeKey, entry);
        }
    }

    public QuotaView view(UUID user, UUID connectionId, boolean refresh) {
        var connection = owned(user, connectionId);
        return view(new QueryConnection(user, connection.id, connection.baseUrl, snapshot(connection),
            () -> cipher().decrypt(connection.userId, connection.id,
                new CredentialCipher.Encrypted(connection.keyVersion, connection.keyNonce, connection.keyCiphertext)), false), refresh);
    }

    public QuotaView viewOfficial(AiOfficialChannels channels, UUID id, boolean refresh) {
        return view(channels.quotaConnection(id), refresh);
    }

    private QuotaView view(QueryConnection connection, boolean refresh) {
        var target = recognize(connection.baseUrl());
        Instant now = clock.instant();
        if (target == null) {
            return new QuotaView(connection.id, null, QuotaStatus.UNSUPPORTED, null, List.of(), now, now, false,
                consoleUrl(connection.baseUrl()));
        }
        if (target.consoleUrl() != null) {
            return new QuotaView(connection.id, target.provider(), QuotaStatus.CONSOLE_AUTH_REQUIRED, null,
                List.of(), now, now, false, target.consoleUrl());
        }
        var scopeKey = new ScopeKey(connection.scope(), connection.id(), connection.official());
        String snapshot = connection.snapshot();
        var cached = getCached(scopeKey, snapshot, now);
        if (cached != null) {
            if (!refresh && cached.result().status() == QuotaStatus.OK
                && now.isBefore(cached.outboundAt().plusSeconds(60))) {
                return cached.result();
            }
            if (now.isBefore(cached.outboundAt().plusSeconds(10))) {
                return cached.result();
            }
        }
        var key = new Key(connection.scope(), connection.id(), connection.official(), snapshot);
        var future = new CompletableFuture<QuotaView>();
        var existing = inFlight.putIfAbsent(key, future);
        if (existing != null) {
            return await(existing);
        }
        try {
            var result = query(connection, target, snapshot, scopeKey, now);
            future.complete(result);
            return result;
        } catch (RuntimeException e) {
            future.completeExceptionally(e);
            throw e;
        } finally {
            inFlight.remove(key, future);
        }
    }

    private QuotaView query(QueryConnection connection, Target target, String snapshot, ScopeKey scopeKey, Instant now) {
        QuotaView result;
        try {
            String apiKey = connection.apiKey().get();
            var response = upstream.quota(target.url(), apiKey, target.auth(), System.nanoTime() + QUOTA_TIMEOUT_NANOS);
            result = parse(target.provider(), response.status(), response.body());
        } catch (RuntimeException e) {
            result = failure(target.provider(), QuotaStatus.UNAVAILABLE);
        }
        var previous = getCached(scopeKey, snapshot, now);
        boolean transientFailure = result.status() == QuotaStatus.AUTH_FAILED || result.status() == QuotaStatus.UNAVAILABLE;
        if (result.status() == QuotaStatus.OK) {
            result = new QuotaView(connection.id, target.provider(), result.status(), result.plan(),
                result.windows(), now, now, false, null, result.balances());
            putCached(scopeKey, new Cached(snapshot, result, result, now), now);
            return result;
        }
        var lastSuccess = transientFailure && previous != null ? previous.lastSuccess() : null;
        if (lastSuccess != null) {
            result = new QuotaView(connection.id, target.provider(), result.status(), lastSuccess.plan(),
                lastSuccess.windows(), lastSuccess.checkedAt(), now, true, null, lastSuccess.balances());
        } else {
            result = new QuotaView(connection.id, target.provider(), result.status(), result.plan(),
                result.windows(), now, now, false, null);
        }
        putCached(scopeKey, new Cached(snapshot, result, lastSuccess, now), now);
        return result;
    }

    record QueryConnection(UUID scope, UUID id, String baseUrl, String snapshot, Supplier<String> apiKey, boolean official) {
    }

    private record ScopeKey(UUID userId, UUID connectionId, boolean official) {
        @Override
        public boolean equals(Object other) {
            return other instanceof ScopeKey(UUID otherUserId, UUID otherConnectionId, boolean otherOfficial)
                && userId.equals(otherUserId) && connectionId.equals(otherConnectionId)
                && official == otherOfficial;
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, connectionId, official);
        }
    }

    private record Key(UUID userId, UUID connectionId, boolean official, String snapshot) {
        @Override
        public boolean equals(Object other) {
            return other instanceof Key(UUID otherUserId, UUID otherConnectionId, boolean otherOfficial, String otherSnapshot)
                && userId.equals(otherUserId) && connectionId.equals(otherConnectionId)
                && official == otherOfficial && snapshot.equals(otherSnapshot);
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, connectionId, official, snapshot);
        }
    }

    private record Cached(String snapshot, QuotaView result, QuotaView lastSuccess, Instant outboundAt) {
    }

    record Target(String provider, String url, AiUpstream.Auth auth, String consoleUrl) {
    }

    private record Parsed(String plan, List<QuotaWindow> windows) {
    }

    private static final class ProviderFailure extends RuntimeException {
        final QuotaStatus status;

        ProviderFailure(QuotaStatus status) {
            this.status = status;
        }
    }
}
