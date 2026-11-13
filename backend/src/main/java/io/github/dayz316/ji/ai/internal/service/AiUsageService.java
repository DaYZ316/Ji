package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import io.github.dayz316.ji.ai.internal.config.AiLimits;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import io.github.dayz316.ji.ai.internal.entity.AiConnectionUsage;
import io.github.dayz316.ji.ai.internal.entity.AiDailyUsage;
import io.github.dayz316.ji.ai.internal.entity.AiSelection;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiSelectionMapper;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;

/**
 * Connection-level personal usage for the usage page; supplier quotas are handled separately.
 */
@Service
public class AiUsageService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private final AiDailyUsageMapper daily;
    private final AiConnectionUsageMapper details;
    private final AiConnectionMapper connections;
    private final AiSelectionMapper selections;
    private final MembershipQueries membership;
    private final AiLimits limits;
    private final AiProperties properties;
    private final Clock clock;

    public AiUsageService(AiDailyUsageMapper daily, AiConnectionUsageMapper details, AiConnectionMapper connections,
                          AiSelectionMapper selections, MembershipQueries membership, AiLimits limits,
                          AiProperties properties, Clock clock) {
        this.daily = daily;
        this.details = details;
        this.connections = connections;
        this.selections = selections;
        this.membership = membership;
        this.limits = limits;
        this.properties = properties;
        this.clock = clock;
    }

    private static long value(Long value) {
        return value == null ? 0 : value;
    }

    private Long limit(UUID user, Source source) {
        return limits.limit(user, membership.current(user).tier(), source);
    }

    private boolean builtinEnabled() {
        return properties.builtin().enabled();
    }

    private String builtinName() {
        return properties.builtin().name();
    }

    public UsageSummary summary(UUID user, UsagePeriod period) {
        LocalDate to = LocalDate.now(clock.withZone(ZONE));
        LocalDate from = period.from(to);
        var dailyRows = daily.selectList(new QueryWrapper<AiDailyUsage>().eq("user_id", user)
            .between("usage_date", from, to));
        var detailRows = details.selectList(new QueryWrapper<AiConnectionUsage>().eq("user_id", user)
            .between("usage_date", from, to).orderByAsc("usage_date"));

        boolean tokensIncomplete = false;
        var sourceTotals = new EnumMap<Source, SourceTotals>(Source.class);
        for (var row : dailyRows) {
            Source source = row.source == null || row.source == 0 ? Source.BUILTIN : Source.BYOK;
            var totals = sourceTotals.computeIfAbsent(source, ignored -> new SourceTotals());
            totals.attempts += value(row.attempts);
            totals.successes += value(row.successes);
            totals.failures += value(row.failures);
            if (row.inputTokens != null) {
                totals.input = totals.input == null ? row.inputTokens : totals.input + row.inputTokens;
            } else if (value(row.attempts) > 0) {
                tokensIncomplete = true;
            }
            if (row.outputTokens != null) {
                totals.output = totals.output == null ? row.outputTokens : totals.output + row.outputTokens;
            } else if (value(row.attempts) > 0) {
                tokensIncomplete = true;
            }
        }
        var sources = Arrays.stream(Source.values()).map(source -> {
            var totals = sourceTotals.get(source);
            return new SourceUsage(source, totals == null ? 0 : totals.attempts, totals == null ? 0 : totals.successes,
                totals == null ? 0 : totals.failures, totals == null ? null : totals.input, totals == null ? null : totals.output,
                limit(user, source));
        }).toList();

        var byKey = new LinkedHashMap<String, Detail>();
        for (var row : detailRows) {
            var detail = byKey.computeIfAbsent(row.connectionKey, key -> new Detail(row));
            detail.merge(row);
            if (value(row.unknownTokens) > 0) {
                tokensIncomplete = true;
            } else if (value(row.attempts) > 0 && (row.inputTokens == null || row.outputTokens == null)) {
                tokensIncomplete = true;
            }
        }

        var selection = selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id", user));
        String currentKey = selection == null || selection.source == null || selection.source == 0
            ? "builtin" : String.valueOf(selection.connectionId);
        var connectionRows = connections.selectList(new QueryWrapper<AiConnection>().eq("user_id", user)
            .orderByAsc("created_at"));
        var rows = new LinkedHashMap<String, ConnectionUsage>();
        for (var detail : byKey.values()) {
            rows.put(detail.key, detail.view(currentKey, builtinName()));
        }
        for (var connection : connectionRows) {
            String key = connection.id.toString();
            rows.computeIfAbsent(key, ignored -> new ConnectionUsage(key, connection.id, connection.name,
                connection.provider == null ? "custom" : connection.provider, Source.BYOK, false, key.equals(currentKey),
                0, 0, 0, null, null, List.of()));
        }
        if (builtinEnabled()) {
            rows.computeIfAbsent("builtin", ignored -> new ConnectionUsage("builtin", null,
                builtinName(), "builtin", Source.BUILTIN, false, "builtin".equals(currentKey), 0, 0, 0, null, null, List.of()));
        }

        var order = new ArrayList<String>();
        var seen = new HashSet<String>();
        order.add(currentKey);
        for (var connection : connectionRows) {
            order.add(connection.id.toString());
        }
        if (builtinEnabled()) {
            order.add("builtin");
        }
        var ordered = new ArrayList<ConnectionUsage>();
        for (String key : order) {
            var row = rows.get(key);
            if (row != null && seen.add(key)) {
                ordered.add(row);
            }
        }
        rows.values().stream().filter(row -> !seen.contains(row.key()))
            .sorted(Comparator.comparing(ConnectionUsage::name)).forEach(ordered::add);

        var first = details.selectList(new QueryWrapper<AiConnectionUsage>().select("usage_date").eq("user_id", user)
            .orderByAsc("usage_date").last("LIMIT 1"));
        LocalDate detailFrom = first.isEmpty() ? null : first.getFirst().usageDate;
        return new UsageSummary(period, from, to, ZONE.getId(), sources, ordered, detailFrom, tokensIncomplete);
    }

    private static final class SourceTotals {
        long attempts;
        long successes;
        long failures;
        Long input;
        Long output;
    }

    private static final class Detail {
        final String key;
        final Map<String, ModelTotals> models = new LinkedHashMap<>();
        UUID connectionId;
        String name = "";
        String provider = "";
        Source source = Source.BYOK;
        boolean deleted;
        long attempts;
        long successes;
        long failures;
        Long input;
        Long output;

        Detail(AiConnectionUsage row) {
            key = row.connectionKey;
        }

        void merge(AiConnectionUsage row) {
            if (row.connectionId != null) {
                connectionId = row.connectionId;
            }
            if (row.connectionName != null) {
                name = row.connectionName;
            }
            if (row.provider != null) {
                provider = row.provider;
            }
            source = row.source == null || row.source == 0 ? Source.BUILTIN : Source.BYOK;
            deleted = Boolean.TRUE.equals(row.deleted);
            attempts += value(row.attempts);
            successes += value(row.successes);
            failures += value(row.failures);
            if (row.inputTokens != null) {
                input = input == null ? row.inputTokens : input + row.inputTokens;
            }
            if (row.outputTokens != null) {
                output = output == null ? row.outputTokens : output + row.outputTokens;
            }
            var model = models.computeIfAbsent(row.model, ignored -> new ModelTotals());
            model.attempts += value(row.attempts);
            model.successes += value(row.successes);
            model.failures += value(row.failures);
            if (row.inputTokens != null) {
                model.input = model.input == null ? row.inputTokens : model.input + row.inputTokens;
            }
            if (row.outputTokens != null) {
                model.output = model.output == null ? row.outputTokens : model.output + row.outputTokens;
            }
        }

        ConnectionUsage view(String currentKey, String builtinName) {
            String display = "builtin".equals(key) ? builtinName : name;
            var modelRows = models.entrySet().stream().sorted(Map.Entry.comparingByKey())
                .map(entry -> new ModelUsage(entry.getKey(), entry.getValue().attempts, entry.getValue().successes,
                    entry.getValue().failures, entry.getValue().input, entry.getValue().output)).toList();
            return new ConnectionUsage(key, connectionId, display, provider, source, deleted, key.equals(currentKey),
                attempts, successes, failures, input, output, modelRows);
        }
    }

    private static final class ModelTotals {
        long attempts;
        long successes;
        long failures;
        Long input;
        Long output;
    }
}
