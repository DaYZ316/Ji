package io.github.dayz316.ji.nutrition.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.nutrition.api.NutritionModels.*;
import io.github.dayz316.ji.nutrition.internal.entity.NutritionProfile;
import io.github.dayz316.ji.nutrition.internal.entity.NutritionWeeklyReport;
import io.github.dayz316.ji.nutrition.internal.mapper.NutritionProfileMapper;
import io.github.dayz316.ji.nutrition.internal.mapper.NutritionWeeklyReportMapper;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.nutrition.internal.service.NutritionRules.*;

@Service
public class NutritionWeeklyReportService {
    private final NutritionWeeklyReportMapper reports;
    private final NutritionProfileMapper profiles;
    private final NutritionService nutrition;
    private final NutritionOperations operations;
    private final Clock clock;
    private final TransactionTemplate tx;

    public NutritionWeeklyReportService(NutritionWeeklyReportMapper reports,
                                        NutritionProfileMapper profiles,
                                        NutritionService nutrition,
                                        NutritionOperations operations,
                                        Clock clock,
                                        PlatformTransactionManager txManager) {
        this.reports = reports;
        this.profiles = profiles;
        this.nutrition = nutrition;
        this.operations = operations;
        this.clock = clock;
        this.tx = new TransactionTemplate(txManager);
    }

    public WeeklyMetabolismReportView latest(UUID user, String timeZone) {
        ZoneId zone = timeZone(timeZone);
        LocalDate weekStart = LocalDate.now(clock.withZone(zone)).with(DayOfWeek.MONDAY);
        var existing = findByWeek(user, weekStart);
        if (existing != null) {
            return view(existing);
        }
        try {
            return tx.execute(status -> {
                operations.lockUser(user);
                var second = findByWeek(user, weekStart);
                if (second != null) {
                    return view(second);
                }
                var created = materialize(user, weekStart, zone.getId());
                reports.insert(created);
                return view(created);
            });
        } catch (DataIntegrityViolationException ignored) {
            var race = findByWeek(user, weekStart);
            if (race != null) {
                return view(race);
            }
            throw ignored;
        }
    }

    @Transactional(readOnly = true)
    public List<WeeklyMetabolismReportView> history(UUID user, int limit) {
        int clamped = Math.clamp(limit, 1, 24);
        return reports.selectList(Wrappers.lambdaQuery(NutritionWeeklyReport.class)
                .eq(NutritionWeeklyReport::getUserId, user)
                .orderByDesc(NutritionWeeklyReport::getWeekStartDate)
                .last("LIMIT " + clamped))
            .stream()
            .map(NutritionWeeklyReportService::view)
            .toList();
    }

    @Transactional
    public WeeklyMetabolismReportView apply(UUID user, UUID reportId, Mutation input) {
        operations.lockUser(user);
        String kind = "APPLY_WEEKLY_REPORT:" + reportId;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return view(owned(user, reportId));
        }
        var report = owned(user, reportId);
        if (report.status != WeeklyReportStatus.READY || report.recommendedCaloriesKcal == null) {
            throw invalid();
        }
        operations.eventTime(input.occurredAt(), null);
        operations.version(report.version, input.version());
        Instant now = clock.instant();

        var existingProfile = profiles.selectById(user);
        if (existingProfile == null) {
            var created = new NutritionProfile();
            created.userId = user;
            created.goal = report.goal;
            created.targetCaloriesKcal = report.recommendedCaloriesKcal;
            created.targetProteinG = report.recommendedProteinG;
            created.targetCarbsG = report.recommendedCarbsG;
            created.targetFatG = report.recommendedFatG;
            created.trainingDayBonusEnabled = true;
            created.version = 1L;
            created.createdAt = now;
            created.updatedAt = now;
            profiles.insert(created);
        } else {
            profiles.update(null, Wrappers.lambdaUpdate(NutritionProfile.class)
                .eq(NutritionProfile::getUserId, user)
                .set(NutritionProfile::getGoal, report.goal)
                .set(NutritionProfile::getTargetCaloriesKcal, report.recommendedCaloriesKcal)
                .set(NutritionProfile::getTargetProteinG, report.recommendedProteinG)
                .set(NutritionProfile::getTargetCarbsG, report.recommendedCarbsG)
                .set(NutritionProfile::getTargetFatG, report.recommendedFatG)
                .set(NutritionProfile::getVersion, existingProfile.version + 1)
                .set(NutritionProfile::getUpdatedAt, now));
        }

        long nextVersion = report.version + 1;
        reports.update(null, Wrappers.lambdaUpdate(NutritionWeeklyReport.class)
            .eq(NutritionWeeklyReport::getId, report.id)
            .set(NutritionWeeklyReport::getAppliedAt, now)
            .set(NutritionWeeklyReport::getVersion, nextVersion)
            .set(NutritionWeeklyReport::getUpdatedAt, now));
        report.appliedAt = now;
        report.version = nextVersion;
        report.updatedAt = now;
        operations.remember(user, input.operationId(), kind, input, report.id, input.occurredAt());
        return view(report);
    }

    @Transactional
    public WeeklyMetabolismReportView dismiss(UUID user, UUID reportId, Mutation input) {
        operations.lockUser(user);
        String kind = "DISMISS_WEEKLY_REPORT:" + reportId;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return view(owned(user, reportId));
        }
        var report = owned(user, reportId);
        operations.eventTime(input.occurredAt(), null);
        operations.version(report.version, input.version());
        Instant now = clock.instant();
        long nextVersion = report.version + 1;
        reports.update(null, Wrappers.lambdaUpdate(NutritionWeeklyReport.class)
            .eq(NutritionWeeklyReport::getId, report.id)
            .set(NutritionWeeklyReport::getDismissedAt, now)
            .set(NutritionWeeklyReport::getVersion, nextVersion)
            .set(NutritionWeeklyReport::getUpdatedAt, now));
        report.dismissedAt = now;
        report.version = nextVersion;
        report.updatedAt = now;
        operations.remember(user, input.operationId(), kind, input, report.id, input.occurredAt());
        return view(report);
    }

    private NutritionWeeklyReport materialize(UUID user, LocalDate weekStart, String timeZone) {
        var snapshot = nutrition.adaptiveTdeeSnapshot(user, weekStart);
        var adaptive = snapshot.view();
        var priorReady = reports.selectOne(Wrappers.lambdaQuery(NutritionWeeklyReport.class)
            .eq(NutritionWeeklyReport::getUserId, user)
            .eq(NutritionWeeklyReport::getStatus, WeeklyReportStatus.READY)
            .lt(NutritionWeeklyReport::getWeekStartDate, weekStart)
            .orderByDesc(NutritionWeeklyReport::getWeekStartDate)
            .last("LIMIT 1"));
        Integer previousTdee = priorReady != null && priorReady.currentTdeeKcal != null
            ? priorReady.currentTdeeKcal
            : adaptive.formulaTdeeKcal();

        Instant now = clock.instant();
        var row = new NutritionWeeklyReport();
        row.id = UUID.randomUUID();
        row.userId = user;
        row.weekStartDate = weekStart;
        row.timeZone = timeZone;
        row.formulaTdeeKcal = adaptive.formulaTdeeKcal();
        row.goal = adaptive.goal();
        row.version = 1L;
        row.createdAt = now;
        row.updatedAt = now;

        if (adaptive.status() == AdaptiveTdeeStatus.READY && adaptive.estimatedTdeeKcal() != null) {
            int currentTdee = adaptive.estimatedTdeeKcal();
            row.status = WeeklyReportStatus.READY;
            row.previousTdeeKcal = previousTdee;
            row.currentTdeeKcal = currentTdee;
            row.averageIntakeKcal = adaptive.averageIntakeKcal();
            row.trendWeightStartKg = snapshot.trendWeightStartKg();
            row.trendWeightEndKg = snapshot.trendWeightEndKg();
            row.weeklyRateKg = adaptive.weeklyRateKg();
            if (adaptive.recommendedTargets() != null) {
                row.recommendedCaloriesKcal = adaptive.recommendedTargets().caloriesKcal();
                row.recommendedProteinG = adaptive.recommendedTargets().proteinG();
                row.recommendedCarbsG = adaptive.recommendedTargets().carbsG();
                row.recommendedFatG = adaptive.recommendedTargets().fatG();
            }
            row.targetDeltaKcal = adaptive.targetDeltaKcal();
            int tdeeDiff = currentTdee - previousTdee;
            String diffLabel = tdeeDiff == 0
                ? "与此前基准持平"
                : (tdeeDiff > 0 ? "上升 " + tdeeDiff : "下降 " + Math.abs(tdeeDiff)) + " kcal";
            row.summaryText = "你的真实日均消耗从 " + previousTdee + " kcal 变化为 " + currentTdee
                + " kcal（" + diffLabel + "），推荐下周每日摄入 "
                + (row.recommendedCaloriesKcal == null ? currentTdee : row.recommendedCaloriesKcal) + " kcal。";
        } else {
            row.status = WeeklyReportStatus.INSUFFICIENT_DATA;
            row.previousTdeeKcal = previousTdee;
            row.currentTdeeKcal = null;
            row.averageIntakeKcal = null;
            row.trendWeightStartKg = snapshot.trendWeightStartKg();
            row.trendWeightEndKg = snapshot.trendWeightEndKg();
            row.weeklyRateKg = null;
            row.targetDeltaKcal = null;
            row.summaryText = "本周代谢数据仍在积累中（已记录 " + adaptive.loggedMealDays() + "/"
                + adaptive.requiredMealDays() + " 天有效饮食、" + adaptive.weightEntries() + "/"
                + adaptive.requiredWeightEntries() + " 次体重），达标后下周一将自动校准真实消耗。";
        }
        return row;
    }

    private NutritionWeeklyReport findByWeek(UUID user, LocalDate weekStart) {
        return reports.selectOne(Wrappers.lambdaQuery(NutritionWeeklyReport.class)
            .eq(NutritionWeeklyReport::getUserId, user)
            .eq(NutritionWeeklyReport::getWeekStartDate, weekStart));
    }

    private NutritionWeeklyReport owned(UUID user, UUID reportId) {
        var row = reports.selectOne(Wrappers.lambdaQuery(NutritionWeeklyReport.class)
            .eq(NutritionWeeklyReport::getId, reportId)
            .eq(NutritionWeeklyReport::getUserId, user));
        if (row == null) {
            throw missing();
        }
        return row;
    }

    private static WeeklyMetabolismReportView view(NutritionWeeklyReport row) {
        Targets targets = row.recommendedCaloriesKcal == null ? null : new Targets(
            row.recommendedCaloriesKcal,
            row.recommendedProteinG,
            row.recommendedCarbsG,
            row.recommendedFatG);
        return new WeeklyMetabolismReportView(
            row.id,
            row.weekStartDate,
            row.timeZone,
            row.status,
            row.previousTdeeKcal,
            row.currentTdeeKcal,
            row.formulaTdeeKcal,
            row.averageIntakeKcal,
            row.trendWeightStartKg,
            row.trendWeightEndKg,
            row.weeklyRateKg,
            row.goal,
            targets,
            row.targetDeltaKcal,
            row.summaryText,
            row.appliedAt,
            row.dismissedAt,
            row.version,
            row.createdAt);
    }
}
