package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.config.AiLimits;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiConnectionUsage;
import io.github.dayz316.ji.ai.internal.entity.AiDailyBudget;
import io.github.dayz316.ji.ai.internal.entity.AiDailyUsage;
import io.github.dayz316.ji.ai.internal.entity.AiPointGrant;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyBudgetMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPointGrantMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.DailyBonusClaim;
import io.github.dayz316.ji.ai.internal.service.AiModels.DailyPointUsage;
import io.github.dayz316.ji.ai.internal.service.AiModels.GrantStatus;
import io.github.dayz316.ji.ai.internal.service.AiModels.GrantType;
import io.github.dayz316.ji.ai.internal.service.AiModels.Plan;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointGrantItem;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointsBilling;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointsLedger;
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
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Daily AI quota resolution, FEFO grant ledger reservations, and usage reads. A failed,
 * timed-out, or interrupted actual call still keeps its reserved attempt, matching the existing
 * billing rule.
 */
@Service
public class AiQuotaLedger {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private static final String WELCOME_GRANT_KEY = "welcome";
    private static final String DIRECT_WELCOME_GRANT_KEY = "direct_welcome";
    private static final String TOPUP_GRANT_PREFIX = "topup:";
    private final AiDailyUsageMapper usage;
    private final AiDailyBudgetMapper budgets;
    private final AiConnectionUsageMapper details;
    private final AiPointGrantMapper grants;
    private final UserDirectory users;
    private final MembershipQueries membership;
    private final AiLimits limits;
    private final AiProperties properties;
    private final AiAccess access;
    private final AiConnections connections;
    private final Clock clock;
    private final TransactionTemplate tx;

    @org.springframework.beans.factory.annotation.Autowired
    public AiQuotaLedger(AiDailyUsageMapper usage, AiDailyBudgetMapper budgets, AiConnectionUsageMapper details,
                         AiPointGrantMapper grants, UserDirectory users, MembershipQueries membership,
                         AiLimits limits, AiProperties properties, AiAccess access, AiConnections connections,
                         Clock clock, PlatformTransactionManager manager) {
        this.usage = usage;
        this.budgets = budgets;
        this.details = details;
        this.grants = grants;
        this.users = users;
        this.membership = membership;
        this.limits = limits;
        this.properties = properties;
        this.access = access;
        this.connections = connections;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
    }

    public AiQuotaLedger(AiDailyUsageMapper usage, AiDailyBudgetMapper budgets, AiConnectionUsageMapper details,
                         AiPointGrantMapper grants, UserDirectory users, MembershipQueries membership,
                         AiLimits limits, AiProperties properties, AiAccess access, Clock clock,
                         PlatformTransactionManager manager) {
        this(usage, budgets, details, grants, users, membership, limits, properties, access, null, clock, manager);
    }

    public LocalDate reserve(UUID user, Source source, UsageTarget target) {
        return reserve(user, source, target, AiModels.Workload.DEEP_AGENT);
    }

    public LocalDate reserve(UUID user, Source source, UsageTarget target, AiModels.Workload workload) {
        LocalDate date = today();
        Instant now = clock.instant();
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
            requirePlan(view, source, admin);
            Long userLimit = limits.limit(user, view.tier(), source);
            var row = usage.selectOne(usageQuery(user, source, date));
            long attempts = row == null ? 0 : row.attempts;
            long fastAttempts = row == null || row.fastAttempts == null ? 0 : row.fastAttempts;
            if (userLimit != null && attempts >= userLimit) {
                throw problem(429, "AI_QUOTA_EXCEEDED");
            }
            long charge = 0L;
            if (!admin && source == Source.BUILTIN) {
                ensureGrantsLocked(user, view, date, now);
                charge = fast ? properties.points().fastFixedPoints() : properties.points().minPerRequest();
                deductFefo(user, view, date, now, charge, true);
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

    private void requirePlan(MembershipView view, Source source, boolean admin) {
        if (admin) {
            return;
        }
        if (source == Source.BYOK && view.tier() != MembershipTier.PREMIUM && view.tier() != MembershipTier.DIRECT) {
            throw problem(403, "AI_PLAN_REQUIRES_PLUS");
        }
    }

    private void ensureGrantsLocked(UUID user, MembershipView view, LocalDate today, Instant now) {
        ensureBaseGrantsLocked(user, view, today, now);
        topUpClaimedDailyGrantLocked(user, view, today);
    }

    private void ensureBaseGrantsLocked(UUID user, MembershipView view, LocalDate today, Instant now) {
        if (view.tier() == MembershipTier.FREE && properties.points().freeWelcome() > 0) {
            if (grants.selectOne(grantByKeyQuery(user, WELCOME_GRANT_KEY)) == null) {
                insertGrant(user, AiPointGrant.TYPE_FREE_WELCOME, WELCOME_GRANT_KEY,
                    properties.points().freeWelcome(), now, null, now);
            }
        }
        if (view.tier() == MembershipTier.DIRECT && properties.points().directWelcome() > 0) {
            if (grants.selectOne(grantByKeyQuery(user, DIRECT_WELCOME_GRANT_KEY)) == null) {
                insertGrant(user, AiPointGrant.TYPE_FREE_WELCOME, DIRECT_WELCOME_GRANT_KEY,
                    properties.points().directWelcome(), now, null, now);
            }
        }
        if (view.tier() == MembershipTier.MEMBER || view.tier() == MembershipTier.PREMIUM) {
            var window = pointsWindow(view, today);
            long cycle = cyclePoints(view.tier());
            if (window != null && cycle > 0) {
                String key = cycleKey(view.tier(), window.start());
                if (grants.selectOne(grantByKeyQuery(user, key)) == null) {
                    insertGrant(user, AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY, key, cycle,
                        window.start().atStartOfDay(ZONE).toInstant(),
                        window.end().atStartOfDay(ZONE).toInstant(), now);
                }
            }
        }
    }

    private void topUpClaimedDailyGrantLocked(UUID user, MembershipView view, LocalDate today) {
        long daily = dailyPoints(view.tier());
        if (daily <= 0) {
            return;
        }
        String dailyKey = dailyKey(today);
        var existing = grants.selectOne(grantByKeyQuery(user, dailyKey));
        if (existing != null && existing.amount < daily) {
            long delta = daily - existing.amount;
            grants.update(null, new UpdateWrapper<AiPointGrant>().eq("id", existing.id)
                .set("amount", existing.amount + delta)
                .set("remaining", existing.remaining + delta));
        }
    }

    private boolean needsGrantSync(UUID user, MembershipView view, LocalDate today) {
        List<String> expectedKeys = new ArrayList<>(2);
        if (view.tier() == MembershipTier.FREE && properties.points().freeWelcome() > 0) {
            expectedKeys.add(WELCOME_GRANT_KEY);
        }
        if (view.tier() == MembershipTier.DIRECT && properties.points().directWelcome() > 0) {
            expectedKeys.add(DIRECT_WELCOME_GRANT_KEY);
        }
        if (view.tier() == MembershipTier.MEMBER || view.tier() == MembershipTier.PREMIUM) {
            var window = pointsWindow(view, today);
            if (window != null && cyclePoints(view.tier()) > 0) {
                expectedKeys.add(cycleKey(view.tier(), window.start()));
            }
        }
        long expectedDaily = dailyPoints(view.tier());
        String dailyKey = expectedDaily > 0 ? dailyKey(today) : null;
        List<String> queryKeys = new ArrayList<>(expectedKeys);
        if (dailyKey != null) {
            queryKeys.add(dailyKey);
        }
        if (queryKeys.isEmpty()) {
            return false;
        }
        var found = grants.selectList(new QueryWrapper<AiPointGrant>().eq("user_id", user).in("grant_key", queryKeys));
        Map<String, AiPointGrant> byKey = new HashMap<>(found.size());
        for (var grant : found) {
            byKey.put(grant.grantKey, grant);
        }
        for (String key : expectedKeys) {
            if (!byKey.containsKey(key)) {
                return true;
            }
        }
        if (dailyKey != null) {
            var dailyGrant = byKey.get(dailyKey);
            return dailyGrant != null && dailyGrant.amount < expectedDaily;
        }
        return false;
    }

    void grantTopupPackLocked(UUID user, UUID codeId, String codeMask, long points, Instant now) {
        String key = TOPUP_GRANT_PREFIX + codeMask + ":" + codeId.toString().substring(0, 8);
        insertGrant(user, AiPointGrant.TYPE_TOPUP_PACK, key, points, now, null, now);
    }

    Plan planLocked(UUID user) {
        var view = access.current(user);
        boolean admin = access.admin(user);
        LocalDate date = today();
        Instant now = clock.instant();
        if (!admin) {
            ensureGrantsLocked(user, view, date, now);
        }
        return buildPlan(user, view, admin, date, now);
    }

    private void insertGrant(UUID user, int grantType, String grantKey, long amount,
                             Instant effectiveAt, Instant expiresAt, Instant now) {
        var grant = new AiPointGrant();
        grant.id = UUID.randomUUID();
        grant.userId = user;
        grant.grantType = grantType;
        grant.grantKey = grantKey;
        grant.amount = amount;
        grant.remaining = amount;
        grant.effectiveAt = effectiveAt;
        grant.expiresAt = expiresAt;
        grant.createdAt = now;
        grants.insert(grant);
    }

    private String activeCycleKey(MembershipView view, LocalDate today) {
        if (view.status() != MembershipStatus.ACTIVE
            || (view.tier() != MembershipTier.MEMBER && view.tier() != MembershipTier.PREMIUM)) {
            return null;
        }
        var window = pointsWindow(view, today);
        return window == null ? null : cycleKey(view.tier(), window.start());
    }

    private List<AiPointGrant> activeGrants(UUID user, MembershipView view, LocalDate today, Instant now) {
        var rows = grants.selectList(new QueryWrapper<AiPointGrant>()
            .eq("user_id", user)
            .gt("remaining", 0L)
            .le("effective_at", now)
            .and(w -> w.isNull("expires_at").or().gt("expires_at", now)));
        String expectedCycleKey = activeCycleKey(view, today);
        return rows.stream()
            .filter(g -> g.grantType != AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY
                || (expectedCycleKey != null && expectedCycleKey.equals(g.grantKey)))
            .sorted(Comparator.comparingInt((AiPointGrant g) -> grantDeductionRank(g.grantType))
                .thenComparing(g -> g.expiresAt, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(g -> g.createdAt)
                .thenComparing(g -> g.id))
            .toList();
    }

    private static int grantDeductionRank(Integer grantType) {
        if (grantType == null) {
            return 4;
        }
        return switch (grantType) {
            case AiPointGrant.TYPE_DAILY_BONUS -> 0;
            case AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY -> 1;
            case AiPointGrant.TYPE_FREE_WELCOME -> 2;
            case AiPointGrant.TYPE_TOPUP_PACK -> 3;
            default -> 4;
        };
    }

    private void deductFefo(UUID user, MembershipView view, LocalDate today, Instant now,
                            long pointsToDeduct, boolean requireFullBalance) {
        if (pointsToDeduct <= 0) {
            return;
        }
        var active = activeGrants(user, view, today, now);
        if (requireFullBalance) {
            long available = active.stream().mapToLong(g -> g.remaining).sum();
            if (available < pointsToDeduct) {
                throw problem(429, "AI_QUOTA_EXCEEDED");
            }
        }
        long remainingToDeduct = pointsToDeduct;
        for (var grant : active) {
            if (remainingToDeduct <= 0) {
                break;
            }
            long take = Math.min(grant.remaining, remainingToDeduct);
            if (take > 0) {
                grants.update(null, new UpdateWrapper<AiPointGrant>().eq("id", grant.id)
                    .set("remaining", grant.remaining - take));
                remainingToDeduct -= take;
            }
        }
    }

    /**
     * The credit window is the N-day subscription cycle (default 7 days) containing today, anchored
     * on the subscription start date in Asia/Shanghai.
     */
    PointsWindow pointsWindow(MembershipView view, LocalDate today) {
        return pointsWindow(view, today, properties.points().cycleDays());
    }

    static PointsWindow pointsWindow(MembershipView view, LocalDate today, int cycleDays) {
        if (view.status() != MembershipStatus.ACTIVE || view.startsAt() == null) {
            return null;
        }
        LocalDate first = view.startsAt().atZone(ZONE).toLocalDate();
        if (first.isAfter(today)) {
            return null;
        }
        long elapsedDays = ChronoUnit.DAYS.between(first, today);
        long cycleIndex = elapsedDays / cycleDays;
        LocalDate start = first.plusDays(cycleIndex * cycleDays);
        LocalDate end = start.plusDays(cycleDays);
        return new PointsWindow(start, end);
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

    private long cyclePoints(MembershipTier tier) {
        return switch (tier) {
            case FREE, DIRECT -> 0L;
            case MEMBER -> properties.points().goCycle();
            case PREMIUM -> properties.points().plusCycle();
        };
    }

    private long dailyPoints(MembershipTier tier) {
        return switch (tier) {
            case FREE -> properties.points().freeDaily();
            case MEMBER -> properties.points().goDaily();
            case PREMIUM -> properties.points().plusDaily();
            case DIRECT -> properties.points().directDaily();
        };
    }

    private static String cycleKey(MembershipTier tier, LocalDate windowStart) {
        return "cycle:" + tier.name() + ":" + windowStart;
    }

    private static String dailyKey(LocalDate date) {
        return "daily:" + date;
    }

    /**
     * The current entitlement and official-channel credit balances. Lazily syncs base grants and
     * upgrades any already-claimed daily grant without auto-issuing today's daily check-in bonus.
     */
    public Plan plan(UUID user) {
        var view = access.current(user);
        boolean admin = access.admin(user);
        LocalDate date = today();
        Instant now = clock.instant();
        if (!admin && needsGrantSync(user, view, date)) {
            tx.executeWithoutResult(s -> {
                users.lockExisting(user);
                var lockedView = access.current(user);
                if (!access.admin(user)) {
                    ensureGrantsLocked(user, lockedView, date, now);
                }
            });
            view = access.current(user);
            admin = access.admin(user);
        }
        return buildPlan(user, view, admin, date, now);
    }

    /**
     * Claims today's daily check-in bonus credits idempotently for the current Asia/Shanghai day.
     * Credits enter the ledger only upon an explicit claim; same-day tier upgrades top up delta.
     */
    public DailyBonusClaim claimDailyBonus(UUID user) {
        LocalDate date = today();
        Instant now = clock.instant();
        return tx.execute(s -> {
            users.lockExisting(user);
            var view = access.current(user);
            boolean admin = access.admin(user);
            long daily = dailyPoints(view.tier());
            if (admin || daily <= 0) {
                throw problem(403, "AI_DAILY_BONUS_UNAVAILABLE");
            }
            ensureBaseGrantsLocked(user, view, date, now);
            String dailyKey = dailyKey(date);
            var existing = grants.selectOne(grantByKeyQuery(user, dailyKey));
            long granted;
            boolean alreadyClaimed;
            if (existing == null) {
                Instant effectiveAt = date.atStartOfDay(ZONE).toInstant();
                Instant expiresAt = date.plusDays(properties.points().dailyTtlDays()).atStartOfDay(ZONE).toInstant();
                insertGrant(user, AiPointGrant.TYPE_DAILY_BONUS, dailyKey, daily, effectiveAt, expiresAt, now);
                granted = daily;
                alreadyClaimed = false;
            } else if (existing.amount < daily) {
                long delta = daily - existing.amount;
                grants.update(null, new UpdateWrapper<AiPointGrant>().eq("id", existing.id)
                    .set("amount", existing.amount + delta)
                    .set("remaining", existing.remaining + delta));
                granted = delta;
                alreadyClaimed = false;
            } else {
                granted = 0L;
                alreadyClaimed = true;
            }
            return new DailyBonusClaim(granted, alreadyClaimed, buildPlan(user, view, admin, date, now));
        });
    }

    static GrantType grantTypeOf(int code) {
        return switch (code) {
            case AiPointGrant.TYPE_FREE_WELCOME -> GrantType.FREE_WELCOME;
            case AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY -> GrantType.SUBSCRIPTION_MONTHLY;
            case AiPointGrant.TYPE_DAILY_BONUS -> GrantType.DAILY_BONUS;
            case AiPointGrant.TYPE_TOPUP_PACK -> GrantType.TOPUP_PACK;
            default -> throw new IllegalArgumentException("Unknown point grant type: " + code);
        };
    }

    static GrantStatus resolveGrantStatus(AiPointGrant grant, String activeMonthlyKey, Instant now) {
        if (grant.remaining != null && grant.remaining <= 0L) {
            return GrantStatus.DEPLETED;
        }
        if (grant.expiresAt != null && !grant.expiresAt.isAfter(now)) {
            return GrantStatus.EXPIRED;
        }
        if (grant.grantType != null
            && grant.grantType == AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY
            && (activeMonthlyKey == null || !activeMonthlyKey.equals(grant.grantKey))) {
            return GrantStatus.INACTIVE;
        }
        return GrantStatus.ACTIVE;
    }

    /**
     * Returns the full official points breakdown, grant batches, recent daily official usage, and
     * billing rates for the points detail page.
     */
    public PointsLedger pointsLedger(UUID user) {
        Plan currentPlan = plan(user);
        var view = access.current(user);
        LocalDate today = today();
        Instant now = clock.instant();
        String expectedCycleKey = activeCycleKey(view, today);

        var grantRows = grants.selectList(new QueryWrapper<AiPointGrant>()
            .eq("user_id", user)
            .orderByDesc("created_at")
            .orderByDesc("id")
            .last("LIMIT 100"));
        List<PointGrantItem> grantItems = new ArrayList<>(grantRows.size());
        for (var row : grantRows) {
            long amount = row.amount == null ? 0L : row.amount;
            long remaining = row.remaining == null ? 0L : row.remaining;
            long used = Math.max(0L, amount - remaining);
            grantItems.add(new PointGrantItem(
                row.id,
                grantTypeOf(row.grantType),
                row.grantKey,
                amount,
                remaining,
                used,
                row.effectiveAt,
                row.expiresAt,
                row.createdAt,
                resolveGrantStatus(row, expectedCycleKey, now)
            ));
        }

        LocalDate usageFrom = today.minusDays(29);
        var usageRows = usage.selectList(new QueryWrapper<AiDailyUsage>()
            .eq("user_id", user)
            .eq("source", Source.BUILTIN.code())
            .ge("usage_date", usageFrom)
            .orderByDesc("usage_date"));
        List<DailyPointUsage> dailyItems = new ArrayList<>(usageRows.size());
        for (var row : usageRows) {
            long rowPoints = row.points == null ? 0L : row.points;
            long rowAttempts = row.attempts == null ? 0L : row.attempts;
            if (rowPoints <= 0L && rowAttempts <= 0L) {
                continue;
            }
            dailyItems.add(new DailyPointUsage(
                row.usageDate,
                rowPoints,
                rowAttempts,
                row.fastAttempts == null ? 0L : row.fastAttempts,
                row.inputTokens,
                row.outputTokens
            ));
        }

        var pointsConfig = properties.points();
        var billing = new PointsBilling(
            pointsConfig.inputPer1k(),
            pointsConfig.outputPer1k(),
            pointsConfig.minPerRequest(),
            pointsConfig.fastFixedPoints(),
            pointsConfig.dailyTtlDays(),
            pointsConfig.cycleDays()
        );
        return new PointsLedger(currentPlan, billing, grantItems, dailyItems, ZONE.getId());
    }

    private Plan buildPlan(UUID user, MembershipView view, boolean admin, LocalDate date, Instant now) {
        boolean officialEnabled = true;
        boolean byokEnabled = admin || view.tier() == MembershipTier.PREMIUM || view.tier() == MembershipTier.DIRECT;
        boolean usesPoints = !admin;
        int dailyTtlDays = properties.points().dailyTtlDays();
        int cycleDays = properties.points().cycleDays();

        Long totalPoints = null;
        Long baseRemainingPoints = null;
        Long baseTotalPoints = null;
        long dailyRemainingPoints = 0L;
        long dailyGrantPoints = 0L;
        Instant nextDailyExpiryAt = null;
        Long monthlyPoints = null;
        long usedPoints = 0L;
        Instant periodStart = null;
        Instant periodEnd = null;
        long topupRemainingPoints = 0L;
        boolean dailyClaimedToday = false;
        boolean dailyClaimable = false;

        if (usesPoints) {
            var active = activeGrants(user, view, date, now);
            dailyRemainingPoints = active.stream()
                .filter(g -> g.grantType == AiPointGrant.TYPE_DAILY_BONUS)
                .mapToLong(g -> g.remaining)
                .sum();
            nextDailyExpiryAt = active.stream()
                .filter(g -> g.grantType == AiPointGrant.TYPE_DAILY_BONUS)
                .map(g -> g.expiresAt)
                .filter(Objects::nonNull)
                .min(Comparator.naturalOrder())
                .orElse(null);
            long welcomeRemaining = active.stream()
                .filter(g -> g.grantType == AiPointGrant.TYPE_FREE_WELCOME)
                .mapToLong(g -> g.remaining)
                .sum();
            long cycleRemaining = active.stream()
                .filter(g -> g.grantType == AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY)
                .mapToLong(g -> g.remaining)
                .sum();
            topupRemainingPoints = active.stream()
                .filter(g -> g.grantType == AiPointGrant.TYPE_TOPUP_PACK)
                .mapToLong(g -> g.remaining)
                .sum();
            dailyGrantPoints = dailyPoints(view.tier());
            if (view.tier() == MembershipTier.FREE || view.tier() == MembershipTier.DIRECT) {
                long defaultWelcome = view.tier() == MembershipTier.DIRECT
                    ? properties.points().directWelcome()
                    : properties.points().freeWelcome();
                long welcomeGrantedSum = grants.selectList(new QueryWrapper<AiPointGrant>()
                        .eq("user_id", user)
                        .eq("grant_type", AiPointGrant.TYPE_FREE_WELCOME))
                    .stream()
                    .mapToLong(g -> g.amount == null ? 0L : g.amount)
                    .sum();
                long welcomeTotal = Math.max(defaultWelcome, Math.max(welcomeGrantedSum, welcomeRemaining));
                baseRemainingPoints = welcomeRemaining;
                baseTotalPoints = welcomeTotal;
                monthlyPoints = defaultWelcome;
                usedPoints = Math.max(0L, welcomeTotal - welcomeRemaining);
            } else {
                long tierCycle = cyclePoints(view.tier());
                var window = pointsWindow(view, date);
                if (window != null) {
                    periodStart = window.start().atStartOfDay(ZONE).toInstant();
                    periodEnd = window.end().atStartOfDay(ZONE).toInstant();
                }
                baseRemainingPoints = cycleRemaining + welcomeRemaining;
                baseTotalPoints = Math.max(tierCycle, baseRemainingPoints);
                monthlyPoints = tierCycle;
                usedPoints = Math.max(0L, tierCycle - cycleRemaining);
            }
            totalPoints = baseRemainingPoints + dailyRemainingPoints + topupRemainingPoints;
            dailyClaimedToday = grants.selectCount(grantByKeyQuery(user, dailyKey(date))) > 0;
            dailyClaimable = dailyGrantPoints > 0 && !dailyClaimedToday;
        }

        return new Plan(
            view.tier(),
            true,
            officialEnabled,
            byokEnabled,
            usesPoints,
            admin,
            totalPoints,
            baseRemainingPoints,
            baseTotalPoints,
            dailyRemainingPoints,
            dailyGrantPoints,
            dailyTtlDays,
            nextDailyExpiryAt,
            monthlyPoints,
            usedPoints,
            periodStart,
            periodEnd,
            cycleDays,
            topupRemainingPoints,
            true,
            0,
            0,
            resetAt(date),
            properties.points().fastFixedPoints(),
            dailyClaimedToday,
            dailyClaimable,
            connections != null && connections.activeVisionSupported(user)
        );
    }

    public void finish(UUID user, Source source, LocalDate date, boolean ok, Long input, Long output, UsageTarget target) {
        finish(user, source, date, ok, input, output, target, AiModels.Workload.DEEP_AGENT);
    }

    public void finish(UUID user, Source source, LocalDate date, boolean ok, Long input, Long output,
                       UsageTarget target, AiModels.Workload workload) {
        Instant now = clock.instant();
        LocalDate currentToday = today();
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            long extraPoints = 0L;
            if (source == Source.BUILTIN && workload == AiModels.Workload.DEEP_AGENT) {
                long extra = pointsCost(input, output, properties.points()) - properties.points().minPerRequest();
                if (extra > 0) {
                    extraPoints = extra;
                    if (!access.admin(user)) {
                        var view = access.current(user);
                        deductFefo(user, view, currentToday, now, extra, false);
                    }
                }
            }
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
                if (extraPoints > 0) {
                    update.set("points", (row.points == null ? 0 : row.points) + extraPoints);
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
        Instant grantCutoff = cutoff.atStartOfDay(ZONE).toInstant();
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
            var expiredGrants = grants.selectList(new QueryWrapper<AiPointGrant>()
                .isNotNull("expires_at").lt("expires_at", grantCutoff).last("LIMIT 500 FOR UPDATE SKIP LOCKED"));
            for (var row : expiredGrants) {
                grants.delete(new QueryWrapper<AiPointGrant>().eq("id", row.id));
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

    private QueryWrapper<AiPointGrant> grantByKeyQuery(UUID user, String grantKey) {
        return new QueryWrapper<AiPointGrant>().eq("user_id", user).eq("grant_key", grantKey);
    }

    /**
     * Connection/model attribution captured before the outbound request starts.
     */
    public record UsageTarget(String key, UUID connectionId, String name, String provider, String model,
                              RequestKind kind) {
    }

    /**
     * Half-open subscription cycle used for official AI credits.
     */
    record PointsWindow(LocalDate start, LocalDate end) {
    }
}
