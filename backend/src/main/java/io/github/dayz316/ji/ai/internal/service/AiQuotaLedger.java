package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.config.AiLimits;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiConnectionUsage;
import io.github.dayz316.ji.ai.internal.entity.AiDailyBudget;
import io.github.dayz316.ji.ai.internal.entity.AiDailyUsage;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyBudgetMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyUsageMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.Plan;
import io.github.dayz316.ji.ai.internal.service.AiModels.RequestKind;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Usage;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipStatus;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.MembershipView;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Daily AI quota resolution, short reservation transactions and usage reads. A failed, timed-out
 * or interrupted actual call still keeps its reserved attempt, matching the existing billing rule.
 */
@Service
public class AiQuotaLedger {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private final AiDailyUsageMapper usage;
    private final AiDailyBudgetMapper budgets;
    private final AiConnectionUsageMapper details;
    private final UserDirectory users;
    private final MembershipQueries membership;
    private final AiLimits limits;
    private final AiProperties properties;
    private final AiAccess access;
    private final Clock clock;
    private final TransactionTemplate tx;

    public AiQuotaLedger(AiDailyUsageMapper usage, AiDailyBudgetMapper budgets, AiConnectionUsageMapper details,
                         UserDirectory users, MembershipQueries membership, AiLimits limits, AiProperties properties,
                         AiAccess access, Clock clock, PlatformTransactionManager manager) {
        this.usage = usage;
        this.budgets = budgets;
        this.details = details;
        this.users = users;
        this.membership = membership;
        this.limits = limits;
        this.properties = properties;
        this.access = access;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
    }

    public LocalDate reserve(UUID user, Source source, UsageTarget target) {
        return reserve(user, source, target, AiModels.Workload.DEEP_AGENT);
    }

    public LocalDate reserve(UUID user, Source source, UsageTarget target, AiModels.Workload workload) {
        LocalDate date = today();
        boolean fast = workload == AiModels.Workload.FAST_STRUCTURED;
        Long globalLimit = source == Source.BUILTIN ? limits.builtinGlobal() : null;
        if (source == Source.BUILTIN) {
            try {
                tx.executeWithoutResult(s -> {
                    if (budgets.selectCount(new QueryWrapper<AiDailyBudget>().eq("usage_date", date)) == 0) {
                        var b = new AiDailyBudget();
                        b.usageDate = date;
                        b.attempts = 0L;
                        budgets.insert(b);
                    }
                });
            } catch (DataIntegrityViolationException ignored) {
                // Another instance created this day's counter.
            }
        }
        tx.executeWithoutResult(s -> {
            AiDailyBudget b = null;
            if (source == Source.BUILTIN) {
                b = budgets.selectOne(new QueryWrapper<AiDailyBudget>().eq("usage_date", date).last("FOR UPDATE"));
                if (globalLimit != null && b.attempts >= globalLimit) {
                    throw problem(429, "AI_QUOTA_EXCEEDED");
                }
            }
            users.lockExisting(user);
            var view = access.current(user);
            boolean admin = access.admin(user);
            requirePlan(view, source, admin, fast);
            Long userLimit = limits.limit(user, view.tier(), source);
            var row = usage.selectOne(usageQuery(user, source, date));
            long attempts = row == null ? 0 : row.attempts;
            long fastAttempts = row == null || row.fastAttempts == null ? 0 : row.fastAttempts;
            if (userLimit != null && attempts >= userLimit) {
                throw problem(429, "AI_QUOTA_EXCEEDED");
            }
            long charge;
            if (!admin && view.tier() == MembershipTier.FREE) {
                int freeLimit = properties.points().freeDailyFastLimit();
                if (fastAttempts >= freeLimit) {
                    throw problem(429, "AI_FREE_TRIAL_EXCEEDED");
                }
                charge = 0L;
            } else {
                charge = source == Source.BUILTIN
                    ? (fast ? properties.points().fastFixedPoints() : properties.points().minPerRequest())
                    : 0L;
                requirePoints(user, view, admin, source, charge, date);
            }
            if (row == null) {
                row = new AiDailyUsage();
                row.userId = user;
                row.source = source.code();
                row.usageDate = date;
                row.attempts = 1L;
                row.successes = 0L;
                row.failures = 0L;
                row.points = charge;
                row.fastAttempts = fast ? 1L : 0L;
                usage.insert(row);
            } else {
                usage.update(null, new UpdateWrapper<AiDailyUsage>().eq("user_id", user).eq("source", source.code())
                    .eq("usage_date", date).set("attempts", attempts + 1)
                    .set("fast_attempts", fastAttempts + (fast ? 1L : 0L))
                    .set("points", (row.points == null ? 0 : row.points) + charge));
            }
            if (b != null) {
                budgets.update(null, new UpdateWrapper<AiDailyBudget>().eq("usage_date", date).set("attempts", b.attempts + 1));
            }
            reserveDetail(user, date, source, target);
        });
        return date;
    }

    private void requirePlan(MembershipView view, Source source, boolean admin, boolean fast) {
        if (admin) {
            return;
        }
        if (view.tier() == MembershipTier.FREE) {
            if (!fast) {
                throw problem(403, "AI_PLAN_REQUIRED");
            }
            if (source == Source.BYOK) {
                throw problem(403, "AI_PLAN_REQUIRES_PLUS");
            }
            if (properties.points().freeDailyFastLimit() <= 0) {
                throw problem(403, "AI_PLAN_REQUIRED");
            }
            return;
        }
        if (source == Source.BYOK && view.tier() != MembershipTier.PREMIUM) {
            throw problem(403, "AI_PLAN_REQUIRES_PLUS");
        }
    }

    private void requirePoints(UUID user, MembershipView view, boolean admin, Source source, long charge, LocalDate date) {
        if (admin || source != Source.BUILTIN) {
            return;
        }
        var window = pointsWindow(view, date);
        if (window == null) {
            throw problem(403, "AI_PLAN_REQUIRED");
        }
        long budget = monthlyPoints(view.tier());
        if (usedPoints(user, window) + charge > budget) {
            throw problem(429, "AI_QUOTA_EXCEEDED");
        }
    }

    /**
     * The credit window is the subscription month containing today. A subscription that started on
     * the 31st keeps its anchor and is clamped by the calendar in shorter months.
     */
    static PointsWindow pointsWindow(MembershipView view, LocalDate today) {
        if (view.status() != MembershipStatus.ACTIVE || view.startsAt() == null) {
            return null;
        }
        LocalDate first = view.startsAt().atZone(ZONE).toLocalDate();
        if (first.isAfter(today)) {
            return null;
        }
        int months = 0;
        while (!first.plusMonths(months + 1L).isAfter(today)) {
            months++;
        }
        return new PointsWindow(first.plusMonths(months), first.plusMonths(months + 1L));
    }

    /**
     * Converts a completed request's known tokens into whole points. Missing usage still costs the
     * per-request minimum, so failed or usage-less calls are not free.
     */
    static long pointsCost(Long input, Long output, AiProperties.Points config) {
        long weighted = (input == null ? 0 : input) * config.inputPer1k()
            + (output == null ? 0 : output) * config.outputPer1k();
        long points = (weighted + 999) / 1000;
        return Math.max(config.minPerRequest(), points);
    }

    private long usedPoints(UUID user, PointsWindow window) {
        var rows = usage.selectList(new QueryWrapper<AiDailyUsage>().eq("user_id", user)
            .eq("source", Source.BUILTIN.code()).ge("usage_date", window.start()).lt("usage_date", window.end()));
        return rows.stream().mapToLong(row -> row.points == null ? 0 : row.points).sum();
    }

    private long monthlyPoints(MembershipTier tier) {
        return switch (tier) {
            case FREE -> 0L;
            case MEMBER -> properties.points().goMonthly();
            case PREMIUM -> properties.points().plusMonthly();
        };
    }

    /**
     * The current entitlement plus the official-channel credit window. Reads the database each
     * time; no tier or role is cached between requests.
     */
    public Plan plan(UUID user) {
        var view = access.current(user);
        boolean admin = access.admin(user);
        boolean aiEnabled = admin || view.tier() != MembershipTier.FREE;
        boolean byokEnabled = admin || view.tier() == MembershipTier.PREMIUM;
        Long monthlyPoints = aiEnabled && !admin ? monthlyPoints(view.tier()) : null;
        LocalDate date = today();
        var window = aiEnabled ? pointsWindow(view, date) : null;
        long used = window == null ? 0 : usedPoints(user, window);
        int freeLimit = properties.points().freeDailyFastLimit();
        var todayBuiltin = usage.selectOne(usageQuery(user, Source.BUILTIN, date));
        int freeUsed = todayBuiltin == null || todayBuiltin.fastAttempts == null
            ? 0
            : (int) Math.min(Integer.MAX_VALUE, todayBuiltin.fastAttempts);
        boolean fastAiEnabled = aiEnabled || freeLimit > 0;
        return new Plan(view.tier(), aiEnabled, byokEnabled, admin, monthlyPoints, used,
            window == null ? null : window.start().atStartOfDay(ZONE).toInstant(),
            window == null ? null : window.end().atStartOfDay(ZONE).toInstant(),
            fastAiEnabled, freeLimit, freeUsed, resetAt(date), properties.points().fastFixedPoints());
    }

    public void finish(UUID user, Source source, LocalDate date, boolean ok, Long input, Long output, UsageTarget target) {
        finish(user, source, date, ok, input, output, target, AiModels.Workload.DEEP_AGENT);
    }

    public void finish(UUID user, Source source, LocalDate date, boolean ok, Long input, Long output,
                       UsageTarget target, AiModels.Workload workload) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            var row = usage.selectOne(usageQuery(user, source, date));
            if (row != null) {
                var update = new UpdateWrapper<AiDailyUsage>().eq("user_id", user).eq("source", source.code()).eq("usage_date", date)
                    .set("successes", row.successes + (ok ? 1 : 0)).set("failures", row.failures + (ok ? 0 : 1));
                if (input != null) {
                    update.set("input_tokens", (row.inputTokens == null ? 0 : row.inputTokens) + input);
                }
                if (output != null) {
                    update.set("output_tokens", (row.outputTokens == null ? 0 : row.outputTokens) + output);
                }
                if (source == Source.BUILTIN && workload == AiModels.Workload.DEEP_AGENT) {
                    long extra = pointsCost(input, output, properties.points()) - properties.points().minPerRequest();
                    if (extra > 0) {
                        update.set("points", (row.points == null ? 0 : row.points) + extra);
                    }
                }
                usage.update(null, update);
            }
            finishDetail(user, source, date, ok, input, output, target);
        });
    }

    private QueryWrapper<AiConnectionUsage> detailQuery(UUID user, LocalDate date, Source source, UsageTarget target) {
        return new QueryWrapper<AiConnectionUsage>().eq("user_id", user).eq("usage_date", date)
            .eq("source", source.code()).eq("connection_key", target.key()).eq("model", target.model())
            .eq("request_kind", target.kind().code());
    }

    private QueryWrapper<AiConnectionUsage> detailQuery(AiConnectionUsage row) {
        return new QueryWrapper<AiConnectionUsage>().eq("user_id", row.userId).eq("usage_date", row.usageDate)
            .eq("source", row.source).eq("connection_key", row.connectionKey).eq("model", row.model)
            .eq("request_kind", row.requestKind);
    }

    private void reserveDetail(UUID user, LocalDate date, Source source, UsageTarget target) {
        var row = details.selectOne(detailQuery(user, date, source, target));
        if (row == null) {
            row = new AiConnectionUsage();
            row.userId = user;
            row.usageDate = date;
            row.source = source.code();
            row.connectionKey = target.key();
            row.connectionId = target.connectionId();
            row.connectionName = target.name();
            row.provider = target.provider();
            row.model = target.model();
            row.requestKind = target.kind().code();
            row.attempts = 1L;
            row.successes = 0L;
            row.failures = 0L;
            row.unknownTokens = 0L;
            row.deleted = false;
            details.insert(row);
        } else {
            details.update(null, new UpdateWrapper<AiConnectionUsage>()
                .eq("user_id", user).eq("usage_date", date).eq("source", source.code())
                .eq("connection_key", target.key()).eq("model", target.model()).eq("request_kind", target.kind().code())
                .set("attempts", row.attempts + 1).set("connection_name", target.name()).set("provider", target.provider())
                .set(target.connectionId() != null, "connection_id", target.connectionId()));
        }
    }

    private void finishDetail(UUID user, Source source, LocalDate date, boolean ok, Long input, Long output,
                              UsageTarget target) {
        var row = details.selectOne(detailQuery(user, date, source, target));
        if (row == null) {
            return;
        }
        var update = new UpdateWrapper<AiConnectionUsage>().eq("user_id", user).eq("usage_date", date)
            .eq("source", source.code()).eq("connection_key", target.key()).eq("model", target.model())
            .eq("request_kind", target.kind().code())
            .set("successes", row.successes + (ok ? 1 : 0)).set("failures", row.failures + (ok ? 0 : 1));
        if (input != null) {
            update.set("input_tokens", (row.inputTokens == null ? 0 : row.inputTokens) + input);
        }
        if (output != null) {
            update.set("output_tokens", (row.outputTokens == null ? 0 : row.outputTokens) + output);
        }
        if (input == null || output == null) {
            update.set("unknown_tokens", (row.unknownTokens == null ? 0 : row.unknownTokens) + 1);
        }
        details.update(null, update);
    }

    public List<Usage> usage(java.util.UUID user) {
        var date = today();
        var resets = date.plusDays(1).atStartOfDay(ZONE).toInstant();
        Long globalLimit = limits.builtinGlobal();
        var budget = budgets.selectOne(new QueryWrapper<AiDailyBudget>().eq("usage_date", date));
        return Arrays.stream(Source.values()).map(source -> {
            var row = usage.selectOne(usageQuery(user, source, date));
            return new Usage(source, row == null ? 0 : row.attempts, row == null ? 0 : row.successes,
                row == null ? 0 : row.failures, row == null ? null : row.inputTokens, row == null ? null : row.outputTokens,
                limit(user, source), source == Source.BUILTIN ? globalLimit : null,
                source == Source.BUILTIN ? (budget == null ? 0L : budget.attempts) : null, resets);
        }).toList();
    }

    public void cleanup() {
        LocalDate cutoff = today().minusDays(90);
        tx.executeWithoutResult(s -> {
            var rows = usage.selectList(new QueryWrapper<AiDailyUsage>().lt("usage_date", cutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for (var row : rows) {
                usage.delete(usageQuery(row.userId, row.source == 0 ? Source.BUILTIN : Source.BYOK, row.usageDate));
            }
            var detailRows = details.selectList(new QueryWrapper<AiConnectionUsage>()
                .lt("usage_date", cutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for (var row : detailRows) {
                details.delete(detailQuery(row));
            }
            var days = budgets.selectList(new QueryWrapper<AiDailyBudget>().lt("usage_date", cutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for (var row : days) {
                budgets.delete(new QueryWrapper<AiDailyBudget>().eq("usage_date", row.usageDate));
            }
        });
    }

    public int freeDailyFastLimit() {
        return properties.points().freeDailyFastLimit();
    }

    public LocalDate today() {
        return LocalDate.now(clock.withZone(ZONE));
    }

    public Instant resetAt(LocalDate date) {
        return date.plusDays(1).atStartOfDay(ZONE).toInstant();
    }

    private Long limit(java.util.UUID user, Source source) {
        return limits.limit(user, membership.current(user).tier(), source);
    }

    private QueryWrapper<AiDailyUsage> usageQuery(java.util.UUID user, Source source, LocalDate date) {
        return new QueryWrapper<AiDailyUsage>().eq("user_id", user).eq("source", source.code()).eq("usage_date", date);
    }

    /**
     * Connection/model attribution captured before the outbound request starts.
     */
    public record UsageTarget(String key, UUID connectionId, String name, String provider, String model,
                              RequestKind kind) {
    }

    /**
     * Half-open subscription month used for official AI credits.
     */
    record PointsWindow(LocalDate start, LocalDate end) {
    }
}
