package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.config.AiLimits;
import io.github.dayz316.ji.ai.internal.entity.AiConnectionUsage;
import io.github.dayz316.ji.ai.internal.entity.AiDailyBudget;
import io.github.dayz316.ji.ai.internal.entity.AiDailyUsage;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyBudgetMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyUsageMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.RequestKind;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Usage;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipQueries;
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
    private final Clock clock;
    private final TransactionTemplate tx;

    public AiQuotaLedger(AiDailyUsageMapper usage, AiDailyBudgetMapper budgets, AiConnectionUsageMapper details,
                         UserDirectory users, MembershipQueries membership, AiLimits limits, Clock clock,
                         PlatformTransactionManager manager) {
        this.usage = usage;
        this.budgets = budgets;
        this.details = details;
        this.users = users;
        this.membership = membership;
        this.limits = limits;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
    }

    public LocalDate reserve(UUID user, Source source, UsageTarget target) {
        LocalDate date = today();
        Long userLimit = limit(user, source);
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
            var row = usage.selectOne(usageQuery(user, source, date));
            long attempts = row == null ? 0 : row.attempts;
            if (userLimit != null && attempts >= userLimit) {
                throw problem(429, "AI_QUOTA_EXCEEDED");
            }
            if (row == null) {
                row = new AiDailyUsage();
                row.userId = user;
                row.source = source.code();
                row.usageDate = date;
                row.attempts = 1L;
                row.successes = 0L;
                row.failures = 0L;
                usage.insert(row);
            } else {
                usage.update(null, new UpdateWrapper<AiDailyUsage>().eq("user_id", user).eq("source", source.code())
                    .eq("usage_date", date).set("attempts", attempts + 1));
            }
            if (b != null) {
                budgets.update(null, new UpdateWrapper<AiDailyBudget>().eq("usage_date", date).set("attempts", b.attempts + 1));
            }
            reserveDetail(user, date, source, target);
        });
        return date;
    }

    public void finish(UUID user, Source source, LocalDate date, boolean ok, Long input, Long output, UsageTarget target) {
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
}
