package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import io.github.dayz316.ji.training.internal.entity.*;
import io.github.dayz316.ji.training.internal.mapper.*;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static io.github.dayz316.ji.training.internal.service.TrainingRules.*;

@Service
@Transactional(readOnly = true)
public class TrainingStatusService implements TrainingStatusQueries {
    private static final Set<Muscle> BIG_MUSCLES = Set.of(Muscle.CHEST, Muscle.BACK, Muscle.GLUTES,
        Muscle.QUADRICEPS, Muscle.HAMSTRINGS, Muscle.FULL_BODY);
    private final WorkoutMapper workouts;
    private final WorkoutExerciseMapper workoutExercises;
    private final WorkoutSetMapper workoutSets;
    private final WorkoutPauseMapper pauses;
    private final TrainingPlanMapper plans;
    private final TrainingPlanExerciseMapper planExercises;
    private final TrainingWeeklyScheduleService scheduleService;
    private final TrainingExerciseSupport exercises;
    private final MessageSource messages;
    private final JsonMapper json;
    private final Clock clock;

    public TrainingStatusService(WorkoutMapper workouts, WorkoutExerciseMapper workoutExercises,
                                 WorkoutSetMapper workoutSets, WorkoutPauseMapper pauses,
                                 TrainingPlanMapper plans, TrainingPlanExerciseMapper planExercises,
                                 TrainingWeeklyScheduleService scheduleService,
                                 TrainingExerciseSupport exercises, MessageSource messages,
                                 JsonMapper json, Clock clock) {
        this.workouts = workouts;
        this.workoutExercises = workoutExercises;
        this.workoutSets = workoutSets;
        this.pauses = pauses;
        this.plans = plans;
        this.planExercises = planExercises;
        this.scheduleService = scheduleService;
        this.exercises = exercises;
        this.messages = messages;
        this.json = json;
        this.clock = clock;
    }

    @Override
    public WorkoutReport workoutReport(UUID user, UUID workoutId) {
        var w = ownedWorkout(user, workoutId);
        var items = workoutItems(workoutId);
        var groupedSets = actualSets(items);
        var pauseList = pauses.selectList(Wrappers.lambdaQuery(WorkoutPause.class)
                .eq(WorkoutPause::getWorkoutId, workoutId).orderByAsc(WorkoutPause::getStartedAt))
            .stream().map(p -> new Pause(p.id, p.startedAt, p.endedAt)).toList();
        Instant end = w.endedAt != null ? w.endedAt : clock.instant();
        if (end.isBefore(w.startedAt)) {
            end = w.startedAt;
        }
        long totalSeconds = Math.max(0L, Duration.between(w.startedAt, end).getSeconds());
        long activeSeconds = activeSeconds(w.startedAt, end, pauseList).longValue();

        int completedSets = 0;
        int effectiveSets = 0;
        int skippedSets = 0;
        int unfinishedSets = 0;
        BigDecimal totalVolumeKg = BigDecimal.ZERO;
        var primaryCounts = new EnumMap<Muscle, Integer>(Muscle.class);
        var secondaryCounts = new EnumMap<Muscle, Integer>(Muscle.class);
        var currentBests = new LinkedHashMap<UUID, Map<RecordKind, BestCandidate>>();
        String localeKey = currentLocaleKey();

        for (var e : items) {
            var detail = safeSnapshot(e.snapshot);
            String exerciseName = localizedExerciseName(e.name, e.snapshot, localeKey);
            for (var s : groupedSets.getOrDefault(e.id, List.of())) {
                if (s.status == SetStatus.COMPLETED) {
                    completedSets++;
                    if (isEffectiveSet(s.status, s.setType)) {
                        effectiveSets++;
                        totalVolumeKg = totalVolumeKg.add(setVolume(e.recordType, s.status, s.setType, s.weight, s.reps));
                        accumulateMuscles(detail, primaryCounts, secondaryCounts);
                        if (w.status != WorkoutStatus.ABANDONED) {
                            recordCurrentBest(currentBests, e, exerciseName, s);
                        }
                    }
                } else if (s.status == SetStatus.SKIPPED) {
                    skippedSets++;
                } else {
                    unfinishedSets++;
                }
            }
        }

        List<PersonalRecord> prs = computePrs(user, w, currentBests);
        List<MuscleSetCount> muscleSets = toMuscleSetCounts(primaryCounts, secondaryCounts);
        return new WorkoutReport(w.id, w.status, w.startedAt, w.endedAt, totalSeconds, activeSeconds,
            completedSets, effectiveSets, skippedSets, unfinishedSets, totalVolumeKg, prs, muscleSets,
            Boolean.TRUE.equals(w.quickLogged));
    }

    public ExerciseStats exerciseStats(UUID user, UUID exerciseId, int days) {
        return exerciseStats(user, exerciseId, days, "UTC");
    }

    public ExerciseStats exerciseStats(UUID user, UUID exerciseId, int days, String timeZone) {
        if (days < 7 || days > 365) {
            throw invalid();
        }
        ZoneId zone = timeZone(timeZone == null || timeZone.isBlank() ? "UTC" : timeZone);
        var detail = exercises.detail(user, exerciseId);
        var rows = workoutSets.exerciseCompletedSets(user, exerciseId);
        Instant cutoff = clock.instant().atZone(zone).toLocalDate()
            .minusDays(days - 1L)
            .atStartOfDay(zone)
            .toInstant();

        BigDecimal bestWeight = null;
        BigDecimal bestE1rm = null;
        BigDecimal bestSetVolume = null;
        int totalEffectiveSets = 0;
        var trendByWorkout = new LinkedHashMap<UUID, E1rmPoint>();

        for (var row : rows) {
            if (setType(row.setType()) == SetType.WARMUP) {
                continue;
            }
            totalEffectiveSets++;
            if (row.recordType() != RecordType.ASSISTED_REPS && row.weight() != null && row.weight().signum() > 0) {
                bestWeight = max(bestWeight, row.weight());
            }
            BigDecimal e1rm = epleyE1rm(row.recordType(), SetStatus.COMPLETED, row.setType(), row.weight(), row.reps());
            if (e1rm != null) {
                bestE1rm = max(bestE1rm, e1rm);
                if (!row.startedAt().isBefore(cutoff)) {
                    var existing = trendByWorkout.get(row.workoutId());
                    if (existing == null || e1rm.compareTo(existing.e1rm()) > 0) {
                        String date = row.startedAt().atZone(zone).toLocalDate().toString();
                        trendByWorkout.put(row.workoutId(), new E1rmPoint(date, row.startedAt(),
                            row.workoutId(), row.weight(), row.reps(), e1rm));
                    }
                }
            }
            BigDecimal volume = setVolume(row.recordType(), SetStatus.COMPLETED, row.setType(), row.weight(), row.reps());
            if (volume.signum() > 0) {
                bestSetVolume = max(bestSetVolume, volume);
            }
        }

        var e1rmTrend = trendByWorkout.values().stream()
            .sorted(Comparator.comparing(E1rmPoint::workoutAt).thenComparing(E1rmPoint::workoutId))
            .toList();
        var recentSets = rows.stream().limit(20)
            .map(row -> new RecentSetPoint(row.startedAt(), row.position(), setType(row.setType()),
                new Values(row.reps(), row.weight(), row.durationSeconds(), row.distanceMeters()), row.rpe()))
            .toList();

        return new ExerciseStats(detail.id(), detail.recordType(), bestWeight, bestE1rm, bestSetVolume,
            totalEffectiveSets, e1rmTrend, recentSets);
    }

    public MuscleDistribution muscleStats(UUID user, int days, String timeZone) {
        if (days != 7 && days != 30) {
            throw invalid();
        }
        ZoneId zone = timeZone(timeZone);
        Instant since = clock.instant().atZone(zone).toLocalDate()
            .minusDays(days - 1L)
            .atStartOfDay(zone)
            .toInstant();
        long workoutCount = workouts.selectCount(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getUserId, user)
            .in(Workout::getStatus, WorkoutStatus.COMPLETED, WorkoutStatus.ENDED_EARLY)
            .ge(Workout::getStartedAt, since));
        var rows = workoutSets.effectiveSetsSince(user, since);
        var primaryCounts = new EnumMap<Muscle, Integer>(Muscle.class);
        var secondaryCounts = new EnumMap<Muscle, Integer>(Muscle.class);
        for (var row : rows) {
            accumulateMuscles(safeSnapshot(row.snapshot()), primaryCounts, secondaryCounts);
        }
        return new MuscleDistribution(days, rows.size(), (int) workoutCount,
            toMuscleSetCounts(primaryCounts, secondaryCounts));
    }

    @Override
    public DailyTrainingLoad dailyTrainingLoad(UUID user, LocalDate date, String timeZone) {
        ZoneId zone = timeZone(timeZone);
        Instant start = date.atStartOfDay(zone).toInstant();
        Instant end = date.plusDays(1).atStartOfDay(zone).toInstant();
        var rows = workoutSets.dailyLoadSets(user, start, end);
        if (rows.isEmpty()) {
            return new DailyTrainingLoad(date, LoadLevel.NONE, 0, BigDecimal.ZERO, 0, List.of());
        }
        int effectiveSets = rows.size();
        BigDecimal volume = BigDecimal.ZERO;
        var muscles = new LinkedHashSet<Muscle>();
        var workouts = new LinkedHashMap<UUID, Instant[]>();
        for (var row : rows) {
            volume = volume.add(setVolume(row.recordType(), SetStatus.COMPLETED, SetType.NORMAL, row.weight(), row.reps()));
            muscles.addAll(safeSnapshot(row.snapshot()).primaryMuscles());
            workouts.putIfAbsent(row.workoutId(), new Instant[]{row.startedAt(), row.endedAt()});
        }
        long activeSeconds = 0;
        var pauseRows = pauses.selectList(Wrappers.lambdaQuery(WorkoutPause.class)
            .in(WorkoutPause::getWorkoutId, workouts.keySet())
            .orderByAsc(WorkoutPause::getStartedAt));
        var pausesByWorkout = pauseRows.stream().collect(Collectors.groupingBy(p -> p.workoutId));
        for (var entry : workouts.entrySet()) {
            Instant[] span = entry.getValue();
            if (span[0] == null) {
                continue;
            }
            Instant workoutEnd = span[1] != null ? span[1] : span[0];
            var pauseList = pausesByWorkout.getOrDefault(entry.getKey(), List.of()).stream()
                .map(p -> new Pause(p.id, p.startedAt, p.endedAt)).toList();
            activeSeconds += activeSeconds(span[0], workoutEnd, pauseList).longValue();
        }
        boolean bigMuscle = muscles.stream().anyMatch(BIG_MUSCLES::contains);
        LoadLevel level = effectiveSets >= 16
            || (bigMuscle && effectiveSets >= 12)
            || volume.compareTo(new BigDecimal("8000")) >= 0
            ? LoadLevel.HIGH
            : effectiveSets >= 6 || activeSeconds >= 1800
            ? LoadLevel.MODERATE
            : effectiveSets >= 1 ? LoadLevel.LIGHT : LoadLevel.NONE;
        return new DailyTrainingLoad(date, level, effectiveSets, volume, activeSeconds, List.copyOf(muscles));
    }

    @Override
    public List<FinishedWorkoutSummary> finishedWorkoutsOnDate(UUID user, LocalDate date, String timeZone) {
        if (date == null) {
            throw invalid();
        }
        ZoneId zone = timeZone(timeZone);
        Instant start = date.atStartOfDay(zone).toInstant();
        Instant end = date.plusDays(1).atStartOfDay(zone).toInstant();
        var workoutRows = workouts.selectList(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getUserId, user)
            .eq(Workout::getQuickLogged, false)
            .in(Workout::getStatus, WorkoutStatus.COMPLETED, WorkoutStatus.ENDED_EARLY)
            .ge(Workout::getStartedAt, start)
            .lt(Workout::getStartedAt, end)
            .orderByDesc(Workout::getEndedAt)
            .orderByDesc(Workout::getStartedAt)
            .orderByAsc(Workout::getId));
        if (workoutRows.isEmpty()) {
            return List.of();
        }
        var workoutIds = workoutRows.stream().map(w -> w.id).toList();
        var itemRows = workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class)
            .in(WorkoutExercise::getWorkoutId, workoutIds)
            .orderByAsc(WorkoutExercise::getPosition));
        var setsByExercise = actualSets(itemRows);
        var itemsByWorkout = itemRows.stream().collect(Collectors.groupingBy(e -> e.workoutId));
        var result = new ArrayList<FinishedWorkoutSummary>(workoutRows.size());
        for (var w : workoutRows) {
            if (Boolean.TRUE.equals(w.quickLogged)) {
                continue;
            }
            int completed = 0;
            int effective = 0;
            for (var item : itemsByWorkout.getOrDefault(w.id, List.of())) {
                for (var s : setsByExercise.getOrDefault(item.id, List.of())) {
                    if (s.status == SetStatus.COMPLETED) {
                        completed++;
                        if (isEffectiveSet(s.status, s.setType)) {
                            effective++;
                        }
                    }
                }
            }
            if (completed > 0) {
                result.add(new FinishedWorkoutSummary(w.id, w.name, w.status, w.startedAt, w.endedAt, completed, effective));
            }
        }
        return result;
    }

    @Override
    public List<RecentExercise> recentExercises(UUID user, int limit) {
        if (limit < 1 || limit > 20) {
            throw invalid();
        }
        String localeKey = currentLocaleKey();
        return workouts.recentExercises(user, limit).stream()
            .map(row -> new RecentExercise(row.exerciseId(), localizedExerciseName(row.name(), row.snapshot(), localeKey),
                row.recordType()))
            .toList();
    }

    private static String currentLocaleKey() {
        return "en".equals(LocaleContextHolder.getLocale().getLanguage()) ? "en" : "zh-CN";
    }

    private String localizedExerciseName(String fallbackName, String rawSnapshot, String localeKey) {
        if (rawSnapshot == null || rawSnapshot.isBlank()) {
            return fallbackName;
        }
        JsonNode root = json.readTree(rawSnapshot);
        if (root == null || !root.isObject()) {
            return fallbackName;
        }
        String origin = root.path("origin").asString("");
        if ("SYSTEM".equals(origin)) {
            JsonNode translations = root.path("translations");
            String localized = translations.path(localeKey).path("name").asString("").strip();
            if (!localized.isBlank()) {
                return localized;
            }
            String english = translations.path("en").path("name").asString("").strip();
            if (!english.isBlank()) {
                return english;
            }
            String englishName = root.path("englishName").asString("").strip();
            if (!englishName.isBlank()) {
                return englishName;
            }
        }
        String snapshotName = root.path("name").asString("").strip();
        return snapshotName.isBlank() ? fallbackName : snapshotName;
    }

    @Override
    public DailyBrief dailyBrief(UUID user, String timeZone) {
        var zone = timeZone(timeZone);
        Instant now = clock.instant();

        WorkoutSummary activeWorkout = loadActiveSummary(user);
        Workout lastWorkout = workouts.selectOne(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getUserId, user)
            .in(Workout::getStatus, WorkoutStatus.COMPLETED, WorkoutStatus.ENDED_EARLY)
            .orderByDesc(Workout::getStartedAt)
            .orderByAsc(Workout::getId)
            .last("LIMIT 1"));

        Instant lastWorkoutAt = null;
        String lastWorkoutName = null;
        Integer daysSinceLastWorkout = null;
        if (lastWorkout != null) {
            lastWorkoutAt = lastWorkout.endedAt != null ? lastWorkout.endedAt : lastWorkout.startedAt;
            lastWorkoutName = lastWorkout.name;
            LocalDate lastDate = lastWorkoutAt.atZone(zone).toLocalDate();
            LocalDate today = now.atZone(zone).toLocalDate();
            daysSinceLastWorkout = (int) Math.max(0L, ChronoUnit.DAYS.between(lastDate, today));
        }

        List<MuscleRecovery> muscleRecovery = buildMuscleRecovery(user, now);
        WeeklyScheduleView schedule = scheduleService.get(user, zone.getId());
        if (!schedule.exists()) {
            RecommendedPlan recommendedPlan = recommendPlan(user, lastWorkout, muscleRecovery);
            String briefText = buildBriefText(activeWorkout, daysSinceLastWorkout, lastWorkoutName,
                muscleRecovery, recommendedPlan);
            return new DailyBrief(activeWorkout, daysSinceLastWorkout, lastWorkoutAt, lastWorkoutName,
                muscleRecovery, recommendedPlan, briefText, null);
        }

        WeeklyScheduleDayView todayDay = schedule.days().stream()
            .filter(WeeklyScheduleDayView::isToday)
            .findFirst()
            .orElse(schedule.days().getFirst());
        WeeklyScheduleDayView nextDay = findNextTrainingDay(schedule.days(), todayDay.dayOfWeek());
        TodaySchedule todaySchedule = new TodaySchedule(
            schedule.name(),
            todayDay.dayOfWeek(),
            todayDay.dayType(),
            todayDay.label(),
            todayDay.notes(),
            todayDay.completedThisWeek(),
            todayDay.planMissing(),
            schedule.plannedTrainingDays(),
            schedule.completedTrainingDays(),
            nextDay == null ? null : nextDay.dayOfWeek(),
            nextDay == null ? null : nextDay.planName());

        RecommendedPlan recommendedPlan;
        String briefText;
        if (todayDay.dayType() == ScheduleDayType.REST) {
            recommendedPlan = null;
            briefText = buildScheduledRestBrief(activeWorkout, todaySchedule, nextDay);
        } else if (todayDay.planMissing() || todayDay.planExerciseCount() == null || todayDay.planExerciseCount() <= 0) {
            recommendedPlan = recommendPlan(user, lastWorkout, muscleRecovery);
            briefText = activeWorkout != null
                ? "当前有进行中的训练《" + activeWorkout.name() + "》，点击即可继续完成本场训练"
                : "周计划今日原关联模板已失效，请前往周计划重选或编辑；" + buildBriefText(null, daysSinceLastWorkout, lastWorkoutName, muscleRecovery, recommendedPlan);
        } else if (todayDay.completedThisWeek()) {
            recommendedPlan = null;
            briefText = buildScheduledCompletedBrief(activeWorkout, todayDay, nextDay);
        } else {
            recommendedPlan = new RecommendedPlan(
                todayDay.planId(),
                todayDay.planName(),
                todayDay.planVersion(),
                todayDay.planExerciseCount(),
                todayDay.targetMuscles(),
                "SCHEDULED_TODAY");
            briefText = activeWorkout != null
                ? "当前有进行中的训练《" + activeWorkout.name() + "》，点击即可继续完成本场训练"
                : "周计划今日安排《" + todayDay.planName() + "》（本周第 "
                    + (schedule.completedTrainingDays() + 1) + " / " + schedule.plannedTrainingDays() + " 练），准备好了就可以开始";
        }

        return new DailyBrief(activeWorkout, daysSinceLastWorkout, lastWorkoutAt, lastWorkoutName,
            muscleRecovery, recommendedPlan, briefText, todaySchedule);
    }

    private WeeklyScheduleDayView findNextTrainingDay(List<WeeklyScheduleDayView> days, int todayDow) {
        if (days.size() != 7) {
            return null;
        }
        for (int offset = 1; offset <= 7; offset++) {
            int dow = ((todayDow - 1 + offset) % 7) + 1;
            var candidate = days.get(dow - 1);
            if (candidate.dayType() == ScheduleDayType.TRAINING
                && !candidate.planMissing()
                && candidate.planId() != null
                && candidate.planExerciseCount() != null
                && candidate.planExerciseCount() > 0) {
                return candidate;
            }
        }
        return null;
    }

    private String buildScheduledRestBrief(WorkoutSummary activeWorkout, TodaySchedule todaySchedule,
                                           WeeklyScheduleDayView nextDay) {
        if (activeWorkout != null) {
            return "当前有进行中的训练《" + activeWorkout.name() + "》，点击即可继续完成本场训练";
        }
        String base = todaySchedule.dayLabel() != null && !todaySchedule.dayLabel().isBlank()
            ? "今天按周计划安排为休息日（" + todaySchedule.dayLabel() + "），好好恢复"
            : "今天按周计划安排为休息日，让肌群充分恢复";
        if (nextDay != null) {
            return base + "，下次训练为" + dayLabel(nextDay.dayOfWeek()) + "《" + nextDay.planName() + "》";
        }
        return base;
    }

    private String buildScheduledCompletedBrief(WorkoutSummary activeWorkout, WeeklyScheduleDayView todayDay,
                                                WeeklyScheduleDayView nextDay) {
        if (activeWorkout != null) {
            return "当前有进行中的训练《" + activeWorkout.name() + "》，点击即可继续完成本场训练";
        }
        String base = "今天已完成周计划《" + todayDay.planName() + "》";
        if (nextDay != null) {
            return base + "，下次训练为" + dayLabel(nextDay.dayOfWeek()) + "《" + nextDay.planName() + "》";
        }
        return base + "，好好补充营养与休息";
    }

    private static String dayLabel(int dayOfWeek) {
        return switch (dayOfWeek) {
            case 1 -> "周一";
            case 2 -> "周二";
            case 3 -> "周三";
            case 4 -> "周四";
            case 5 -> "周五";
            case 6 -> "周六";
            case 7 -> "周日";
            default -> "";
        };
    }

    private WorkoutSummary loadActiveSummary(UUID user) {
        var open = workouts.selectOne(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getUserId, user)
            .in(Workout::getStatus, WorkoutStatus.IN_PROGRESS, WorkoutStatus.PAUSED));
        if (open == null) {
            return null;
        }
        var counts = workouts.setCounts(List.of(open.id));
        var count = counts.isEmpty() ? null : counts.getFirst();
        return new WorkoutSummary(open.id, open.name, open.status, open.startedAt, open.endedAt,
            count == null ? 0 : (int) count.completedSets(), count == null ? 0 : (int) count.totalSets(),
            Boolean.TRUE.equals(open.quickLogged));
    }

    private List<MuscleRecovery> buildMuscleRecovery(UUID user, Instant now) {
        var rows = workoutSets.effectiveSetsSince(user, now.minus(Duration.ofDays(14)));
        Instant sevenDaysAgo = now.minus(Duration.ofDays(7));
        var setsLast7Days = new EnumMap<Muscle, Integer>(Muscle.class);
        var lastTrained = new EnumMap<Muscle, Instant>(Muscle.class);
        for (var row : rows) {
            var detail = safeSnapshot(row.snapshot());
            if (detail.primaryMuscles().isEmpty()) {
                continue;
            }
            Instant trainedAt = row.endedAt() != null ? row.endedAt() : row.startedAt();
            boolean within7Days = !row.startedAt().isBefore(sevenDaysAgo);
            for (var muscle : detail.primaryMuscles()) {
                if (within7Days) {
                    setsLast7Days.merge(muscle, 1, Integer::sum);
                }
                lastTrained.merge(muscle, trainedAt, (a, b) -> a.isAfter(b) ? a : b);
            }
        }
        var result = new ArrayList<MuscleRecovery>(Muscle.values().length);
        for (var muscle : Muscle.values()) {
            Instant trainedAt = lastTrained.get(muscle);
            Integer hours = trainedAt == null ? null : (int) Math.max(0L, Duration.between(trainedAt, now).toHours());
            RecoveryStatus status = hours == null || hours >= 72 ? RecoveryStatus.FRESH
                : hours >= 24 ? RecoveryStatus.RECOVERING : RecoveryStatus.FATIGUED;
            result.add(new MuscleRecovery(muscle, setsLast7Days.getOrDefault(muscle, 0), hours, status));
        }
        return List.copyOf(result);
    }

    private RecommendedPlan recommendPlan(UUID user, Workout lastWorkout, List<MuscleRecovery> recovery) {
        var userPlans = plans.selectList(Wrappers.lambdaQuery(TrainingPlan.class)
            .eq(TrainingPlan::getUserId, user)
            .orderByDesc(TrainingPlan::getUpdatedAt)
            .orderByAsc(TrainingPlan::getId));
        if (userPlans.isEmpty()) {
            return null;
        }
        var planIds = userPlans.stream().map(p -> p.id).toList();
        var byPlan = planExercises.selectList(Wrappers.lambdaQuery(TrainingPlanExercise.class)
                .in(TrainingPlanExercise::getPlanId, planIds)
                .orderByAsc(TrainingPlanExercise::getPosition))
            .stream().collect(Collectors.groupingBy(e -> e.planId));
        var recoveryByMuscle = recovery.stream().collect(Collectors.toMap(MuscleRecovery::muscle, MuscleRecovery::status));

        TrainingPlan bestPlan = null;
        List<Muscle> bestMuscles = List.of();
        int bestExerciseCount = 0;
        double bestScore = -1.0;

        for (var plan : userPlans) {
            var items = byPlan.getOrDefault(plan.id, List.of());
            if (items.isEmpty()) {
                continue;
            }
            var targetSet = new LinkedHashSet<Muscle>();
            for (var item : items) {
                var detail = safeSnapshot(item.snapshot);
                targetSet.addAll(detail.primaryMuscles());
            }
            var targetMuscles = List.copyOf(targetSet);
            double avgRecovery = targetMuscles.isEmpty() ? 100.0 : targetMuscles.stream()
                .mapToDouble(m -> switch (recoveryByMuscle.getOrDefault(m, RecoveryStatus.FRESH)) {
                    case FRESH -> 100.0;
                    case RECOVERING -> 50.0;
                    case FATIGUED -> 0.0;
                }).average().orElse(100.0);
            double rotationBonus = lastWorkout != null && lastWorkout.planId != null
                && !plan.id.equals(lastWorkout.planId) ? 25.0 : 0.0;
            double score = avgRecovery + rotationBonus;
            if (bestPlan == null || score > bestScore) {
                bestPlan = plan;
                bestMuscles = targetMuscles;
                bestExerciseCount = items.size();
                bestScore = score;
            }
        }
        if (bestPlan == null) {
            return null;
        }
        String reasonCode = lastWorkout == null ? "FIRST_PLAN"
            : lastWorkout.planId != null && !bestPlan.id.equals(lastWorkout.planId)
                ? "NEXT_ROTATION" : "READY_RECOVERED";
        return new RecommendedPlan(bestPlan.id, bestPlan.name, bestPlan.version, bestExerciseCount,
            bestMuscles, reasonCode);
    }

    private String buildBriefText(WorkoutSummary activeWorkout, Integer daysSinceLastWorkout,
                                  String lastWorkoutName, List<MuscleRecovery> recovery,
                                  RecommendedPlan recommendedPlan) {
        if (activeWorkout != null) {
            return "当前有进行中的训练《" + activeWorkout.name() + "》，点击即可继续完成本场训练";
        }
        if (daysSinceLastWorkout == null) {
            if (recommendedPlan != null) {
                return "尚未有完成训练记录，建议从《" + recommendedPlan.name() + "》开启第一场训练";
            }
            return "尚未有训练计划与记录，先创建一个训练计划吧";
        }
        if (daysSinceLastWorkout == 0) {
            if (recommendedPlan != null) {
                return "今天已完成《" + lastWorkoutName + "》，注意补充营养与休息，下次可安排《" + recommendedPlan.name() + "》";
            }
            return "今天已完成《" + lastWorkoutName + "》，好好休息恢复";
        }
        String muscleLabel = recoveredMuscleSummary(recovery, recommendedPlan);
        if (recommendedPlan != null) {
            return "距离上次训练已过 " + daysSinceLastWorkout + " 天，" + muscleLabel
                + "，推荐今天开练《" + recommendedPlan.name() + "》";
        }
        return "距离上次训练已过 " + daysSinceLastWorkout + " 天，" + muscleLabel + "，可以安排今日训练";
    }

    private String recoveredMuscleSummary(List<MuscleRecovery> recovery, RecommendedPlan recommendedPlan) {
        var freshSet = recovery.stream()
            .filter(r -> r.status() == RecoveryStatus.FRESH)
            .map(MuscleRecovery::muscle)
            .collect(Collectors.toSet());
        var candidates = recommendedPlan != null && !recommendedPlan.targetMuscles().isEmpty()
            ? recommendedPlan.targetMuscles().stream().filter(freshSet::contains).limit(2).toList()
            : List.<Muscle>of();
        if (candidates.isEmpty()) {
            return "主要肌群已充分恢复";
        }
        String names = candidates.stream()
            .map(m -> messages.getMessage("exercise.muscles." + m.name(), null, m.name(), Locale.SIMPLIFIED_CHINESE))
            .collect(Collectors.joining("、"));
        return names + "已充分恢复";
    }

    private List<PersonalRecord> computePrs(UUID user, Workout current,
                                            Map<UUID, Map<RecordKind, BestCandidate>> currentBests) {
        if (current.status == WorkoutStatus.ABANDONED || currentBests.isEmpty()) {
            return List.of();
        }
        var exerciseIds = List.copyOf(currentBests.keySet());
        var priorMaxWeight = new HashMap<UUID, BigDecimal>();
        var priorMaxE1rm = new HashMap<UUID, BigDecimal>();
        var priorMaxVolume = new HashMap<UUID, BigDecimal>();
        for (var row : workoutSets.priorEffectiveSets(user, current.id, current.startedAt, exerciseIds)) {
            if ((row.recordType() == RecordType.WEIGHT_REPS || row.recordType() == RecordType.WEIGHT_DURATION)
                && row.weight() != null && row.weight().signum() > 0) {
                priorMaxWeight.merge(row.exerciseId(), row.weight(), TrainingStatusService::max);
            }
            BigDecimal e1rm = epleyE1rm(row.recordType(), SetStatus.COMPLETED, SetType.NORMAL, row.weight(), row.reps());
            if (e1rm != null) {
                priorMaxE1rm.merge(row.exerciseId(), e1rm, TrainingStatusService::max);
            }
            BigDecimal volume = setVolume(row.recordType(), SetStatus.COMPLETED, SetType.NORMAL, row.weight(), row.reps());
            if (volume.signum() > 0) {
                priorMaxVolume.merge(row.exerciseId(), volume, TrainingStatusService::max);
            }
        }
        var prs = new ArrayList<PersonalRecord>();
        for (var entry : currentBests.entrySet()) {
            UUID exerciseId = entry.getKey();
            var kinds = entry.getValue();
            for (var kind : RecordKind.values()) {
                var candidate = kinds.get(kind);
                if (candidate == null || candidate.value().signum() <= 0) {
                    continue;
                }
                BigDecimal previous = switch (kind) {
                    case MAX_WEIGHT -> priorMaxWeight.get(exerciseId);
                    case MAX_E1RM -> priorMaxE1rm.get(exerciseId);
                    case MAX_SET_VOLUME -> priorMaxVolume.get(exerciseId);
                };
                if (previous == null || candidate.value().compareTo(previous) > 0) {
                    prs.add(new PersonalRecord(exerciseId, candidate.exerciseName(), kind,
                        previous, candidate.value(), candidate.setId()));
                }
            }
        }
        return List.copyOf(prs);
    }

    private void recordCurrentBest(Map<UUID, Map<RecordKind, BestCandidate>> currentBests,
                                   WorkoutExercise e, String exerciseName, WorkoutSet s) {
        var kinds = currentBests.computeIfAbsent(e.exerciseId, unused -> new EnumMap<>(RecordKind.class));
        if ((e.recordType == RecordType.WEIGHT_REPS || e.recordType == RecordType.WEIGHT_DURATION)
            && s.weight != null && s.weight.signum() > 0) {
            keepHigher(kinds, RecordKind.MAX_WEIGHT, exerciseName, s.weight, s.id);
        }
        BigDecimal e1rm = epleyE1rm(e.recordType, s.status, s.setType, s.weight, s.reps);
        if (e1rm != null && e1rm.signum() > 0) {
            keepHigher(kinds, RecordKind.MAX_E1RM, exerciseName, e1rm, s.id);
        }
        BigDecimal volume = setVolume(e.recordType, s.status, s.setType, s.weight, s.reps);
        if (volume.signum() > 0) {
            keepHigher(kinds, RecordKind.MAX_SET_VOLUME, exerciseName, volume, s.id);
        }
    }

    private static void keepHigher(Map<RecordKind, BestCandidate> kinds, RecordKind kind,
                                   String exerciseName, BigDecimal value, UUID setId) {
        var existing = kinds.get(kind);
        if (existing == null || value.compareTo(existing.value()) > 0) {
            kinds.put(kind, new BestCandidate(exerciseName, value, setId));
        }
    }

    private void accumulateMuscles(SnapshotMuscles detail, Map<Muscle, Integer> primaryCounts,
                                   Map<Muscle, Integer> secondaryCounts) {
        for (var muscle : detail.primaryMuscles()) {
            primaryCounts.merge(muscle, 1, Integer::sum);
        }
        for (var muscle : detail.secondaryMuscles()) {
            secondaryCounts.merge(muscle, 1, Integer::sum);
        }
    }

    private static List<MuscleSetCount> toMuscleSetCounts(Map<Muscle, Integer> primaryCounts,
                                                          Map<Muscle, Integer> secondaryCounts) {
        var muscles = new LinkedHashSet<Muscle>(primaryCounts.keySet());
        muscles.addAll(secondaryCounts.keySet());
        return muscles.stream()
            .map(m -> new MuscleSetCount(m, primaryCounts.getOrDefault(m, 0), secondaryCounts.getOrDefault(m, 0)))
            .sorted(Comparator.comparingInt(MuscleSetCount::primarySets).reversed()
                .thenComparing(Comparator.comparingInt(MuscleSetCount::secondarySets).reversed())
                .thenComparing(c -> c.muscle().name()))
            .toList();
    }

    private SnapshotMuscles safeSnapshot(String raw) {
        if (raw == null || raw.isBlank()) {
            return SnapshotMuscles.EMPTY;
        }
        JsonNode root = json.readTree(raw);
        if (root == null || !root.isObject()) {
            return SnapshotMuscles.EMPTY;
        }
        return new SnapshotMuscles(
            readMuscles(root.get("primaryMuscles")),
            readMuscles(root.get("secondaryMuscles")));
    }

    private static List<Muscle> readMuscles(JsonNode node) {
        if (node == null || !node.isArray()) {
            return List.of();
        }
        var result = new ArrayList<Muscle>(node.size());
        for (var item : node) {
            if (item != null && item.isString()) {
                result.add(Muscle.valueOf(item.asString()));
            }
        }
        return result;
    }

    private record SnapshotMuscles(List<Muscle> primaryMuscles, List<Muscle> secondaryMuscles) {
        static final SnapshotMuscles EMPTY = new SnapshotMuscles(List.of(), List.of());
    }

    private static BigDecimal max(BigDecimal left, BigDecimal right) {
        if (left == null) {
            return right;
        }
        return right.compareTo(left) > 0 ? right : left;
    }

    private Workout ownedWorkout(UUID user, UUID id) {
        var w = workouts.selectOne(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getId, id).eq(Workout::getUserId, user));
        if (w == null) {
            throw missing();
        }
        return w;
    }

    private List<WorkoutExercise> workoutItems(UUID id) {
        return workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class)
            .eq(WorkoutExercise::getWorkoutId, id).orderByAsc(WorkoutExercise::getPosition));
    }

    private Map<UUID, List<WorkoutSet>> actualSets(List<WorkoutExercise> items) {
        if (items.isEmpty()) {
            return Map.of();
        }
        return workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class)
                .in(WorkoutSet::getWorkoutExerciseId, items.stream().map(e -> e.id).toList())
                .orderByAsc(WorkoutSet::getPosition))
            .stream().collect(Collectors.groupingBy(s -> s.workoutExerciseId));
    }

    private record BestCandidate(String exerciseName, BigDecimal value, UUID setId) {
    }
}
