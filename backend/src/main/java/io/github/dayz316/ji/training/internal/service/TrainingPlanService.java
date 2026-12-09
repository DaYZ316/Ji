package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;
import io.github.dayz316.ji.training.api.TrainingPlanning.Draft;
import io.github.dayz316.ji.training.internal.entity.TrainingPlan;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanExercise;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanSet;
import io.github.dayz316.ji.training.internal.entity.TrainingWeeklySchedule;
import io.github.dayz316.ji.training.internal.entity.TrainingWeeklyScheduleDay;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanSetMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingWeeklyScheduleDayMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingWeeklyScheduleMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static io.github.dayz316.ji.training.internal.service.TrainingRules.*;

@Service
public class TrainingPlanService {
    private final TrainingPlanMapper plans;
    private final TrainingPlanExerciseMapper planExercises;
    private final TrainingPlanSetMapper planSets;
    private final TrainingWeeklyScheduleMapper schedules;
    private final TrainingWeeklyScheduleDayMapper scheduleDays;
    private final TrainingOperations operations;
    private final TrainingExerciseSupport exercises;
    private final Clock clock;

    public TrainingPlanService(TrainingPlanMapper plans, TrainingPlanExerciseMapper planExercises,
                               TrainingPlanSetMapper planSets, TrainingWeeklyScheduleMapper schedules,
                               TrainingWeeklyScheduleDayMapper scheduleDays, TrainingOperations operations,
                               TrainingExerciseSupport exercises, Clock clock) {
        this.plans = plans;
        this.planExercises = planExercises;
        this.planSets = planSets;
        this.schedules = schedules;
        this.scheduleDays = scheduleDays;
        this.operations = operations;
        this.exercises = exercises;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<PlanSummary> plans(UUID user) {
        var found = plans.selectList(Wrappers.lambdaQuery(TrainingPlan.class).eq(TrainingPlan::getUserId, user)
            .orderByDesc(TrainingPlan::getUpdatedAt).orderByAsc(TrainingPlan::getId));
        if (found.isEmpty()) {
            return List.of();
        }
        var counts = planExercises.counts(found.stream().map(p -> p.id).toList()).stream()
            .collect(Collectors.toMap(TrainingPlanExerciseMapper.PlanExerciseCount::planId,
                TrainingPlanExerciseMapper.PlanExerciseCount::exerciseCount));
        return found.stream().map(p -> new PlanSummary(p.id, p.name, p.notes, p.version, p.updatedAt,
            counts.getOrDefault(p.id, 0L).intValue())).toList();
    }

    @Transactional(readOnly = true)
    public Plan plan(UUID user, UUID id) {
        var p = ownedPlan(user, id);
        var items = planItems(id);
        var sets = targetSets(items);
        return new Plan(p.id, p.name, p.notes, p.version, p.updatedAt, items.stream().map(e -> {
            var snapshot = exercises.snapshot(e.snapshot);
            return new PlanItem(e.id, e.exerciseId, exercises.localizedName(e.name, snapshot), e.recordType, e.restSeconds, e.notes,
                snapshot, sets.getOrDefault(e.id, List.of()).stream().map(this::target).toList());
        }).toList());
    }

    @Transactional(readOnly = true)
    public String planName(UUID user, UUID id) {
        var found = plans.selectOne(Wrappers.lambdaQuery(TrainingPlan.class)
            .select(TrainingPlan::getName)
            .eq(TrainingPlan::getId, id)
            .eq(TrainingPlan::getUserId, user));
        return found == null ? null : found.name;
    }

    @Transactional
    public Plan savePlan(UUID user, UUID id, PlanInput input) {
        operations.lockUser(user);
        String kind = id == null ? "CREATE_PLAN" : "UPDATE_PLAN:" + id;
        var replay = operations.replay(user, input.operationId(), kind, input);
        if (replay != null) {
            return plan(user, replay.resourceId);
        }
        operations.eventTime(input.occurredAt(), null);
        TrainingPlan p;
        if (id == null) {
            capacity(user);
            p = new TrainingPlan();
            p.id = UUID.randomUUID();
            p.userId = user;
            p.version = 0L;
            p.createdAt = clock.instant();
        } else {
            p = ownedPlan(user, id);
            operations.version(p.version, input.version());
            p.version++;
        }
        var previous = id == null ? List.<TrainingPlanExercise>of() : planItems(id);
        var old = previous.stream().collect(Collectors.toMap(e -> e.exerciseId, Function.identity(), (a, b) -> a));
        var resolved = resolveAll(user, input.exercises(), old);
        p.name = input.name().strip();
        p.notes = clean(input.notes());
        p.updatedAt = clock.instant();
        if (p.name.isEmpty()) {
            throw invalid();
        }
        if (id == null) {
            plans.insert(p);
        } else {
            plans.updateById(p);
        }
        planExercises.delete(Wrappers.lambdaQuery(TrainingPlanExercise.class).eq(TrainingPlanExercise::getPlanId, p.id));
        for (int i = 0; i < input.exercises().size(); i++) {
            addPlanExercise(p.id, i, input.exercises().get(i), resolved.get(i));
        }
        operations.remember(user, input.operationId(), kind, input, p.id, input.occurredAt());
        return plan(user, p.id);
    }

    @Transactional
    public Plan createPlan(UUID user, PlanInput input) {
        operations.lockUser(user);
        exercises.lockExercises(input.exercises().stream().map(PlanItemInput::exerciseId).toList());
        for (var item : input.exercises()) {
            exercises.requireActive(user, item.exerciseId(), item.recordType());
        }
        return savePlan(user, null, input);
    }

    @Transactional(readOnly = true)
    public Plan previewPlan(UUID user, Draft draft) {
        if (draft.exercises().isEmpty() || draft.exercises().size() > 50) {
            throw invalid();
        }
        var items = new ArrayList<PlanItem>();
        for (var item : draft.exercises()) {
            var detail = exercises.detail(user, item.exerciseId());
            if (detail.status() != Status.ACTIVE) {
                throw conflict("TRAINING_EXERCISE_UNAVAILABLE", "problem.trainingExerciseUnavailable");
            }
            if (detail.recordType() != item.recordType()) {
                throw conflict("TRAINING_TYPE_CHANGED", "problem.trainingTypeChanged");
            }
            if (item.sets().isEmpty() || item.sets().size() > 30) {
                throw invalid();
            }
            for (var target : item.sets()) {
                validateValues(item.recordType(), target.values());
            }
            items.add(new PlanItem(UUID.randomUUID(), detail.id(), detail.name(), detail.recordType(),
                item.restSeconds(), clean(item.notes()), detail, item.sets().stream()
                .map(target -> new Target(values(target.values()), target.restSeconds(),
                    setType(target.setType()), target.rpe())).toList()));
        }
        return new Plan(null, draft.name().strip(), clean(draft.notes()), 0, clock.instant(), items);
    }

    @Transactional(readOnly = true)
    public ExecutionPlan loadForExecution(UUID user, UUID id, long expectedVersion) {
        var plan = ownedPlan(user, id);
        operations.version(plan.version, expectedVersion);
        var items = planItems(id);
        return new ExecutionPlan(plan, items, targetSets(items));
    }

    @Transactional
    public Plan copyPlan(UUID user, UUID id, Mutation input) {
        operations.lockUser(user);
        String kind = "COPY_PLAN:" + id;
        var replay = operations.replay(user, input.operationId(), kind, input);
        if (replay != null) {
            return plan(user, replay.resourceId);
        }
        operations.eventTime(input.occurredAt(), null);
        capacity(user);
        var original = ownedPlan(user, id);
        operations.version(original.version, input.version());
        var p = new TrainingPlan();
        p.id = UUID.randomUUID();
        p.userId = user;
        p.name = original.name.length() > 95 ? original.name.substring(0, 95) + " 副本" : original.name + " 副本";
        p.notes = original.notes;
        p.version = 0L;
        p.createdAt = clock.instant();
        p.updatedAt = p.createdAt;
        plans.insert(p);
        var items = planItems(id);
        var targets = targetSets(items);
        for (var item : items) {
            var e = new TrainingPlanExercise();
            e.id = UUID.randomUUID();
            e.planId = p.id;
            e.exerciseId = item.exerciseId;
            e.position = item.position;
            e.name = item.name;
            e.recordType = item.recordType;
            e.snapshot = item.snapshot;
            e.restSeconds = item.restSeconds;
            e.notes = item.notes;
            planExercises.insert(e);
            for (var source : targets.getOrDefault(item.id, List.of())) {
                var s = new TrainingPlanSet();
                s.id = UUID.randomUUID();
                s.planExerciseId = e.id;
                s.position = source.position;
                s.reps = source.reps;
                s.weight = source.weight;
                s.durationSeconds = source.durationSeconds;
                s.distanceMeters = source.distanceMeters;
                s.restSeconds = source.restSeconds;
                s.setType = setType(source.setType);
                s.rpe = source.rpe;
                planSets.insert(s);
            }
        }
        operations.remember(user, input.operationId(), kind, input, p.id, input.occurredAt());
        return plan(user, p.id);
    }

    @Transactional
    public void deletePlan(UUID user, UUID id, Mutation input) {
        operations.lockUser(user);
        String kind = "DELETE_PLAN:" + id;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return;
        }
        operations.eventTime(input.occurredAt(), null);
        var p = ownedPlan(user, id);
        operations.version(p.version, input.version());
        boolean linkedToSchedule = scheduleDays.selectCount(Wrappers.lambdaQuery(TrainingWeeklyScheduleDay.class)
            .eq(TrainingWeeklyScheduleDay::getPlanId, id)) > 0;
        plans.deleteById(id);
        if (linkedToSchedule) {
            var schedule = schedules.selectOne(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
                .eq(TrainingWeeklySchedule::getUserId, user));
            if (schedule != null) {
                schedules.update(Wrappers.lambdaUpdate(TrainingWeeklySchedule.class)
                    .eq(TrainingWeeklySchedule::getId, schedule.id)
                    .set(TrainingWeeklySchedule::getVersion, schedule.version + 1)
                    .set(TrainingWeeklySchedule::getUpdatedAt, clock.instant()));
            }
        }
        operations.remember(user, input.operationId(), kind, input, id, input.occurredAt());
    }

    TrainingPlan insertPlanWithinTransaction(UUID user, String name, String notes,
                                             List<PlanItemInput> itemInputs, List<Detail> resolved) {
        String cleanName = name == null ? "" : name.strip();
        if (cleanName.isEmpty() || cleanName.length() > 100 || itemInputs.size() > 50 || itemInputs.size() != resolved.size()) {
            throw invalid();
        }
        var p = new TrainingPlan();
        p.id = UUID.randomUUID();
        p.userId = user;
        p.name = cleanName;
        p.notes = clean(notes);
        p.version = 0L;
        p.createdAt = clock.instant();
        p.updatedAt = p.createdAt;
        plans.insert(p);
        for (int i = 0; i < itemInputs.size(); i++) {
            addPlanExercise(p.id, i, itemInputs.get(i), resolved.get(i));
        }
        return p;
    }

    private void capacity(UUID user) {
        if (plans.selectCount(Wrappers.lambdaQuery(TrainingPlan.class).eq(TrainingPlan::getUserId, user)) >= 10) {
            throw conflict("TRAINING_PLAN_LIMIT", "problem.trainingPlanLimit");
        }
    }

    long planCount(UUID user) {
        return plans.selectCount(Wrappers.lambdaQuery(TrainingPlan.class).eq(TrainingPlan::getUserId, user));
    }

    private TrainingPlan ownedPlan(UUID user, UUID id) {
        var p = plans.selectOne(Wrappers.lambdaQuery(TrainingPlan.class).eq(TrainingPlan::getId, id).eq(TrainingPlan::getUserId, user));
        if (p == null) {
            throw missing();
        }
        return p;
    }

    private List<TrainingPlanExercise> planItems(UUID id) {
        return planExercises.selectList(Wrappers.lambdaQuery(TrainingPlanExercise.class).eq(TrainingPlanExercise::getPlanId, id).orderByAsc(TrainingPlanExercise::getPosition));
    }

    private Map<UUID, List<TrainingPlanSet>> targetSets(List<TrainingPlanExercise> items) {
        if (items.isEmpty()) {
            return Map.of();
        }
        return planSets.selectList(Wrappers.lambdaQuery(TrainingPlanSet.class).in(TrainingPlanSet::getPlanExerciseId, items.stream().map(e -> e.id).toList())
            .orderByAsc(TrainingPlanSet::getPosition)).stream().collect(Collectors.groupingBy(s -> s.planExerciseId));
    }

    private List<Detail> resolveAll(UUID user, List<PlanItemInput> inputs, Map<UUID, TrainingPlanExercise> old) {
        if (inputs.size() > 50) {
            throw invalid();
        }
        exercises.lockExercises(inputs.stream().map(PlanItemInput::exerciseId).toList());
        return inputs.stream().map(i -> exercises.resolve(user, i, old.get(i.exerciseId()))).toList();
    }

    private void addPlanExercise(UUID plan, int position, PlanItemInput input, Detail detail) {
        var e = new TrainingPlanExercise();
        e.id = UUID.randomUUID();
        e.planId = plan;
        e.exerciseId = input.exerciseId();
        e.position = position;
        e.name = detail.name();
        e.recordType = input.recordType();
        e.snapshot = exercises.toSnapshot(detail);
        e.restSeconds = input.restSeconds();
        e.notes = clean(input.notes());
        planExercises.insert(e);
        for (int i = 0; i < input.sets().size(); i++) {
            var target = input.sets().get(i);
            var values = values(target.values());
            var s = new TrainingPlanSet();
            s.id = UUID.randomUUID();
            s.planExerciseId = e.id;
            s.position = i;
            s.reps = values.reps();
            s.weight = values.weight();
            s.durationSeconds = values.durationSeconds();
            s.distanceMeters = values.distanceMeters();
            s.restSeconds = target.restSeconds();
            s.setType = setType(target.setType());
            s.rpe = target.rpe();
            planSets.insert(s);
        }
    }

    private Target target(TrainingPlanSet s) {
        return new Target(new Values(s.reps, s.weight, s.durationSeconds, s.distanceMeters), s.restSeconds,
            setType(s.setType), s.rpe);
    }

    /**
     * Plan plus its persisted children, read atomically when a workout snapshots the source plan.
     */
    public record ExecutionPlan(TrainingPlan plan, List<TrainingPlanExercise> items,
                                Map<UUID, List<TrainingPlanSet>> targets) {
    }
}
