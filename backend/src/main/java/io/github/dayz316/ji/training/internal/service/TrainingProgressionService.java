package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.*;
import io.github.dayz316.ji.training.internal.entity.TrainingPlan;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanExercise;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanSet;
import io.github.dayz316.ji.training.internal.entity.TrainingWeeklyProgression;
import io.github.dayz316.ji.training.internal.entity.Workout;
import io.github.dayz316.ji.training.internal.entity.WorkoutExercise;
import io.github.dayz316.ji.training.internal.entity.WorkoutSet;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanSetMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingWeeklyProgressionMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.internal.service.TrainingRules.*;

@Service
public class TrainingProgressionService {
    private static final TypeReference<List<ProgressionItem>> ITEMS_TYPE = new TypeReference<>() {
    };

    private final TrainingWeeklyProgressionMapper progressions;
    private final WorkoutMapper workouts;
    private final WorkoutExerciseMapper workoutExercises;
    private final WorkoutSetMapper workoutSets;
    private final TrainingPlanMapper plans;
    private final TrainingPlanExerciseMapper planExercises;
    private final TrainingPlanSetMapper planSets;
    private final TrainingMesocycleService mesocycles;
    private final TrainingOperations operations;
    private final JsonMapper json;
    private final Clock clock;
    private final TransactionTemplate tx;

    public TrainingProgressionService(TrainingWeeklyProgressionMapper progressions,
                                      WorkoutMapper workouts,
                                      WorkoutExerciseMapper workoutExercises,
                                      WorkoutSetMapper workoutSets,
                                      TrainingPlanMapper plans,
                                      TrainingPlanExerciseMapper planExercises,
                                      TrainingPlanSetMapper planSets,
                                      TrainingMesocycleService mesocycles,
                                      TrainingOperations operations,
                                      JsonMapper json,
                                      Clock clock,
                                      PlatformTransactionManager txManager) {
        this.progressions = progressions;
        this.workouts = workouts;
        this.workoutExercises = workoutExercises;
        this.workoutSets = workoutSets;
        this.plans = plans;
        this.planExercises = planExercises;
        this.planSets = planSets;
        this.mesocycles = mesocycles;
        this.operations = operations;
        this.json = json;
        this.clock = clock;
        this.tx = new TransactionTemplate(txManager);
    }

    public WeeklyProgressionView latest(UUID user, String timeZone) {
        ZoneId zone = timeZone(timeZone == null || timeZone.isBlank() ? "UTC" : timeZone);
        LocalDate today = LocalDate.now(clock.withZone(zone));
        LocalDate thisMonday = today.with(DayOfWeek.MONDAY);
        LocalDate evaluationWeek = today.getDayOfWeek() == DayOfWeek.SUNDAY
            ? thisMonday
            : thisMonday.minusWeeks(1);

        var existing = findByWeek(user, evaluationWeek);
        if (existing != null) {
            return view(existing);
        }
        try {
            return tx.execute(status -> {
                operations.lockUser(user);
                var second = findByWeek(user, evaluationWeek);
                if (second != null) {
                    return view(second);
                }
                var created = materialize(user, evaluationWeek, zone);
                if (created == null && evaluationWeek.equals(thisMonday)) {
                    // On Sunday with no completed workouts yet, fall back to last week if materialized.
                    var prev = findByWeek(user, thisMonday.minusWeeks(1));
                    return prev == null ? null : view(prev);
                }
                if (created == null) {
                    return null;
                }
                progressions.insert(created);
                return view(created);
            });
        } catch (DataIntegrityViolationException ignored) {
            var race = findByWeek(user, evaluationWeek);
            if (race != null) {
                return view(race);
            }
            throw ignored;
        }
    }

    @Transactional
    public WeeklyProgressionView apply(UUID user, UUID progressionId, Mutation input) {
        operations.lockUser(user);
        String kind = "APPLY_WEEKLY_PROGRESSION:" + progressionId;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return view(owned(user, progressionId));
        }
        var row = owned(user, progressionId);
        if (row.status != ProgressionStatus.PENDING) {
            throw invalid();
        }
        operations.eventTime(input.occurredAt(), null);
        operations.version(row.version, input.version());
        Instant now = clock.instant();

        var items = decodeItems(row.suggestionsJson);
        for (var item : items) {
            if (item.action() == ProgressionAction.HOLD) {
                continue;
            }
            var plan = plans.selectOne(Wrappers.lambdaQuery(TrainingPlan.class)
                .eq(TrainingPlan::getId, item.planId())
                .eq(TrainingPlan::getUserId, user));
            if (plan == null) {
                continue;
            }
            var exercises = planExercises.selectList(Wrappers.lambdaQuery(TrainingPlanExercise.class)
                .eq(TrainingPlanExercise::getPlanId, plan.id)
                .eq(TrainingPlanExercise::getExerciseId, item.exerciseId()));
            if (exercises.isEmpty()) {
                continue;
            }
            var exerciseRowIds = exercises.stream().map(e -> e.id).toList();
            var sets = planSets.selectList(Wrappers.lambdaQuery(TrainingPlanSet.class)
                .in(TrainingPlanSet::getPlanExerciseId, exerciseRowIds));
            boolean changed = false;
            for (var s : sets) {
                if (s.setType == SetType.WARMUP) {
                    continue;
                }
                var update = Wrappers.lambdaUpdate(TrainingPlanSet.class)
                    .eq(TrainingPlanSet::getId, s.id);
                boolean hasField = false;
                if (item.suggestedWeight() != null) {
                    update.set(TrainingPlanSet::getWeight, item.suggestedWeight());
                    hasField = true;
                }
                if (item.suggestedReps() != null) {
                    update.set(TrainingPlanSet::getReps, item.suggestedReps());
                    hasField = true;
                }
                if (hasField) {
                    planSets.update(null, update);
                    changed = true;
                }
            }
            if (changed) {
                plans.update(null, Wrappers.lambdaUpdate(TrainingPlan.class)
                    .eq(TrainingPlan::getId, plan.id)
                    .set(TrainingPlan::getVersion, plan.version + 1)
                    .set(TrainingPlan::getUpdatedAt, now));
            }
        }

        long nextVersion = row.version + 1;
        progressions.update(null, Wrappers.lambdaUpdate(TrainingWeeklyProgression.class)
            .eq(TrainingWeeklyProgression::getId, row.id)
            .set(TrainingWeeklyProgression::getStatus, ProgressionStatus.APPLIED)
            .set(TrainingWeeklyProgression::getAppliedAt, now)
            .set(TrainingWeeklyProgression::getVersion, nextVersion)
            .set(TrainingWeeklyProgression::getUpdatedAt, now));
        row.status = ProgressionStatus.APPLIED;
        row.appliedAt = now;
        row.version = nextVersion;
        row.updatedAt = now;
        operations.remember(user, input.operationId(), kind, input, row.id, input.occurredAt());
        return view(row);
    }

    @Transactional
    public WeeklyProgressionView dismiss(UUID user, UUID progressionId, Mutation input) {
        operations.lockUser(user);
        String kind = "DISMISS_WEEKLY_PROGRESSION:" + progressionId;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return view(owned(user, progressionId));
        }
        var row = owned(user, progressionId);
        operations.eventTime(input.occurredAt(), null);
        operations.version(row.version, input.version());
        Instant now = clock.instant();
        long nextVersion = row.version + 1;
        progressions.update(null, Wrappers.lambdaUpdate(TrainingWeeklyProgression.class)
            .eq(TrainingWeeklyProgression::getId, row.id)
            .set(TrainingWeeklyProgression::getStatus, ProgressionStatus.DISMISSED)
            .set(TrainingWeeklyProgression::getDismissedAt, now)
            .set(TrainingWeeklyProgression::getVersion, nextVersion)
            .set(TrainingWeeklyProgression::getUpdatedAt, now));
        row.status = ProgressionStatus.DISMISSED;
        row.dismissedAt = now;
        row.version = nextVersion;
        row.updatedAt = now;
        operations.remember(user, input.operationId(), kind, input, row.id, input.occurredAt());
        return view(row);
    }

    private TrainingWeeklyProgression materialize(UUID user, LocalDate weekStart, ZoneId zone) {
        Instant start = weekStart.atStartOfDay(zone).toInstant();
        Instant end = weekStart.plusDays(7).atStartOfDay(zone).toInstant();
        var weekWorkouts = workouts.selectList(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getUserId, user)
            .in(Workout::getStatus, WorkoutStatus.COMPLETED, WorkoutStatus.ENDED_EARLY)
            .ge(Workout::getStartedAt, start)
            .lt(Workout::getStartedAt, end)
            .orderByAsc(Workout::getStartedAt));
        var planWorkouts = weekWorkouts.stream().filter(w -> w.planId != null).toList();
        if (planWorkouts.isEmpty()) {
            return null;
        }
        var planIds = planWorkouts.stream().map(w -> w.planId).distinct().toList();
        var plansById = plans.selectByIds(planIds).stream()
            .filter(p -> user.equals(p.userId))
            .collect(Collectors.toMap(p -> p.id, Function.identity()));
        if (plansById.isEmpty()) {
            return null;
        }

        var workoutIds = planWorkouts.stream()
            .filter(w -> plansById.containsKey(w.planId))
            .map(w -> w.id)
            .toList();
        if (workoutIds.isEmpty()) {
            return null;
        }
        var workoutToPlan = planWorkouts.stream()
            .filter(w -> plansById.containsKey(w.planId))
            .collect(Collectors.toMap(w -> w.id, w -> w.planId));
        var wExercises = workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class)
            .in(WorkoutExercise::getWorkoutId, workoutIds));
        if (wExercises.isEmpty()) {
            return null;
        }
        var wSetsByExercise = workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class)
                .in(WorkoutSet::getWorkoutExerciseId, wExercises.stream().map(e -> e.id).toList()))
            .stream()
            .collect(Collectors.groupingBy(s -> s.workoutExerciseId));

        record Key(UUID planId, UUID exerciseId) {
        }
        var aggregated = new LinkedHashMap<Key, List<WorkoutSet>>();
        var names = new LinkedHashMap<Key, String>();
        var recordTypes = new LinkedHashMap<Key, RecordType>();
        for (var ex : wExercises) {
            UUID planId = workoutToPlan.get(ex.workoutId);
            if (planId == null) {
                continue;
            }
            var key = new Key(planId, ex.exerciseId);
            names.putIfAbsent(key, ex.name);
            recordTypes.putIfAbsent(key, ex.recordType);
            for (var s : wSetsByExercise.getOrDefault(ex.id, List.of())) {
                if (s.status == SetStatus.COMPLETED && s.setType != SetType.WARMUP) {
                    aggregated.computeIfAbsent(key, unused -> new ArrayList<>()).add(s);
                }
            }
        }

        var items = new ArrayList<ProgressionItem>();
        for (var entry : aggregated.entrySet()) {
            var sets = entry.getValue();
            if (sets.isEmpty()) {
                continue;
            }
            var key = entry.getKey();
            var plan = plansById.get(key.planId());
            if (plan == null) {
                continue;
            }
            ProgressionItem item = evaluateExercise(plan, key.exerciseId(), names.get(key),
                recordTypes.get(key), sets);
            if (item != null && item.action() != ProgressionAction.HOLD) {
                items.add(item);
            }
        }

        if (items.isEmpty()) {
            return null;
        }
        items.sort(Comparator.comparing(ProgressionItem::planName).thenComparing(ProgressionItem::exerciseName));
        if (items.size() > 8) {
            items = new ArrayList<>(items.subList(0, 8));
        }

        long increaseCount = items.stream()
            .filter(i -> i.action() == ProgressionAction.INCREASE_WEIGHT || i.action() == ProgressionAction.INCREASE_REPS)
            .count();
        long deloadCount = items.stream()
            .filter(i -> i.action() == ProgressionAction.DELOAD)
            .count();

        var activeMeso = mesocycles.active(user, zone.getId());
        Instant now = clock.instant();
        var row = new TrainingWeeklyProgression();
        row.id = UUID.randomUUID();
        row.userId = user;
        row.weekStartDate = weekStart;
        row.mesocycleId = activeMeso == null ? null : activeMeso.id();
        row.status = ProgressionStatus.PENDING;
        row.summaryText = "本周完成度评估已生成：" + increaseCount + " 项建议进阶，" + deloadCount + " 项建议减载调整。";
        row.suggestionsJson = json.writeValueAsString(items);
        row.version = 1L;
        row.createdAt = now;
        row.updatedAt = now;
        return row;
    }

    private ProgressionItem evaluateExercise(TrainingPlan plan, UUID exerciseId, String exerciseName,
                                             RecordType recordType, List<WorkoutSet> sets) {
        if (recordType != RecordType.WEIGHT_REPS && recordType != RecordType.BODYWEIGHT_REPS
            && recordType != RecordType.ASSISTED_REPS) {
            return null;
        }
        int hitTargetCount = 0;
        int missedCount = 0;
        BigDecimal latestWeight = null;
        Integer latestReps = null;
        var rpes = new ArrayList<BigDecimal>();
        boolean exceededRepsWithoutRpe = false;

        for (var s : sets) {
            if (s.weight != null) {
                latestWeight = s.weight;
            }
            if (s.reps != null) {
                latestReps = s.reps;
            }
            if (s.rpe != null) {
                rpes.add(s.rpe);
            }
            if (s.targetReps != null && s.reps != null) {
                if (s.reps >= s.targetReps) {
                    hitTargetCount++;
                    if (s.reps > s.targetReps) {
                        exceededRepsWithoutRpe = true;
                    }
                } else if (s.reps < s.targetReps - 1) {
                    missedCount++;
                }
            }
        }
        if (latestReps == null) {
            return null;
        }
        BigDecimal avgRpe = rpes.isEmpty() ? null
            : rpes.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(rpes.size()), 1, RoundingMode.HALF_UP);

        if (missedCount > 0 || (avgRpe != null && avgRpe.compareTo(new BigDecimal("9.5")) >= 0)) {
            if (recordType == RecordType.WEIGHT_REPS && latestWeight != null && latestWeight.compareTo(BigDecimal.valueOf(5)) >= 0) {
                BigDecimal reduced = roundHalfKg(latestWeight.multiply(new BigDecimal("0.925")));
                return new ProgressionItem(plan.id, plan.name, exerciseId, exerciseName, ProgressionAction.DELOAD,
                    latestWeight, reduced, latestReps, latestReps, avgRpe,
                    "平均 RPE 偏高或未达目标次数，建议小幅回退重量恢复动作质量");
            }
            int reducedReps = Math.max(1, latestReps - 1);
            return new ProgressionItem(plan.id, plan.name, exerciseId, exerciseName, ProgressionAction.DELOAD,
                latestWeight, latestWeight, latestReps, reducedReps, avgRpe,
                "动作疲劳度较高，建议下调 1 次目标次数巩固动作");
        }

        boolean readyToProgress = hitTargetCount == sets.size()
            && ((avgRpe != null && avgRpe.compareTo(new BigDecimal("7.5")) <= 0)
                || (avgRpe == null && exceededRepsWithoutRpe));
        if (!readyToProgress) {
            return null;
        }

        if (recordType == RecordType.WEIGHT_REPS && latestWeight != null) {
            BigDecimal increment = latestWeight.compareTo(BigDecimal.valueOf(20)) >= 0
                ? new BigDecimal("2.5")
                : new BigDecimal("1.0");
            BigDecimal nextWeight = latestWeight.add(increment).setScale(1, RoundingMode.HALF_UP);
            return new ProgressionItem(plan.id, plan.name, exerciseId, exerciseName, ProgressionAction.INCREASE_WEIGHT,
                latestWeight, nextWeight, latestReps, latestReps, avgRpe,
                "本周正式组稳定达标且余力充足，建议加重 " + increment.stripTrailingZeros().toPlainString() + " kg");
        }

        return new ProgressionItem(plan.id, plan.name, exerciseId, exerciseName, ProgressionAction.INCREASE_REPS,
            latestWeight, latestWeight, latestReps, latestReps + 1, avgRpe,
            "本周完成度稳定且余力充足，建议每组增加 1 次目标次数");
    }

    private static BigDecimal roundHalfKg(BigDecimal value) {
        double doubled = Math.max(1.0, Math.round(value.doubleValue() * 2.0));
        return BigDecimal.valueOf(doubled / 2.0).setScale(1, RoundingMode.HALF_UP);
    }

    private TrainingWeeklyProgression findByWeek(UUID user, LocalDate weekStart) {
        return progressions.selectOne(Wrappers.lambdaQuery(TrainingWeeklyProgression.class)
            .eq(TrainingWeeklyProgression::getUserId, user)
            .eq(TrainingWeeklyProgression::getWeekStartDate, weekStart));
    }

    private TrainingWeeklyProgression owned(UUID user, UUID id) {
        var row = progressions.selectOne(Wrappers.lambdaQuery(TrainingWeeklyProgression.class)
            .eq(TrainingWeeklyProgression::getId, id)
            .eq(TrainingWeeklyProgression::getUserId, user));
        if (row == null) {
            throw missing();
        }
        return row;
    }

    private List<ProgressionItem> decodeItems(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return json.readValue(raw, ITEMS_TYPE);
    }

    private WeeklyProgressionView view(TrainingWeeklyProgression row) {
        return new WeeklyProgressionView(
            row.id,
            row.weekStartDate,
            row.mesocycleId,
            row.status,
            row.summaryText,
            decodeItems(row.suggestionsJson),
            row.appliedAt,
            row.dismissedAt,
            row.version,
            row.createdAt);
    }
}
