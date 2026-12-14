package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.internal.entity.*;
import io.github.dayz316.ji.training.internal.mapper.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.api.TrainingAdjustments.*;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static io.github.dayz316.ji.training.internal.service.TrainingRules.*;

@Service
public class WorkoutService {
    private final WorkoutMapper workouts;
    private final WorkoutExerciseMapper workoutExercises;
    private final WorkoutSetMapper workoutSets;
    private final WorkoutRestMapper rests;
    private final WorkoutPauseMapper pauses;
    private final TrainingPlanService plans;
    private final TrainingMesocycleService mesocycles;
    private final TrainingOperations operations;
    private final TrainingExerciseSupport exercises;
    private final Clock clock;

    public WorkoutService(WorkoutMapper workouts, WorkoutExerciseMapper workoutExercises, WorkoutSetMapper workoutSets,
                          WorkoutRestMapper rests, WorkoutPauseMapper pauses, TrainingPlanService plans,
                          TrainingMesocycleService mesocycles, TrainingOperations operations,
                          TrainingExerciseSupport exercises, Clock clock) {
        this.workouts = workouts;
        this.workoutExercises = workoutExercises;
        this.workoutSets = workoutSets;
        this.rests = rests;
        this.pauses = pauses;
        this.plans = plans;
        this.mesocycles = mesocycles;
        this.operations = operations;
        this.exercises = exercises;
        this.clock = clock;
    }

    private static WorkoutSet findSet(List<WorkoutSet> all, UUID id) {
        return all.stream().filter(s -> s.id.equals(id)).findFirst().orElseThrow(TrainingRules::invalid);
    }

    private static WorkoutExercise findItem(List<WorkoutExercise> all, UUID id) {
        return all.stream().filter(e -> e.id.equals(id)).findFirst().orElseThrow(TrainingRules::invalid);
    }

    @Transactional
    public Session start(UUID user, StartInput input) {
        operations.lockUser(user);
        var replay = operations.replay(user, input.operationId(), "START_WORKOUT", input);
        if (replay != null) {
            return session(user, replay.resourceId);
        }
        operations.eventTime(input.occurredAt(), null);
        if (currentRow(user) != null) {
            throw conflict("TRAINING_ALREADY_ACTIVE", "problem.trainingAlreadyActive");
        }
        var execution = plans.loadForExecution(user, input.planId(), input.planVersion());
        var p = execution.plan();
        var items = execution.items();
        var targets = execution.targets();
        if (items.isEmpty()) {
            throw conflict("TRAINING_EMPTY_PLAN", "problem.trainingEmptyPlan");
        }
        // Lock in UUID order and recheck availability/type before starting the immutable execution snapshot.
        exercises.lockExercises(items.stream().map(e -> e.exerciseId).toList());
        for (var item : items) {
            exercises.requireActive(user, item.exerciseId, item.recordType);
        }
        var activeWeek = mesocycles.currentWeekFor(user, input.occurredAt());
        var w = new Workout();
        w.id = UUID.randomUUID();
        w.userId = user;
        w.planId = p.id;
        w.name = p.name;
        w.notes = p.notes;
        w.status = WorkoutStatus.IN_PROGRESS;
        w.version = 0L;
        w.startedAt = input.occurredAt();
        w.lastEventAt = w.startedAt;
        w.receivedAt = clock.instant();
        w.quickLogged = false;
        workouts.insert(w);
        for (var item : items) {
            var e = new WorkoutExercise();
            e.id = UUID.randomUUID();
            e.workoutId = w.id;
            e.exerciseId = item.exerciseId;
            e.position = item.position;
            e.name = item.name;
            e.recordType = item.recordType;
            e.snapshot = item.snapshot;
            e.restSeconds = item.restSeconds;
            e.notes = item.notes;
            workoutExercises.insert(e);
            var scaledTargets = applyMesocycleScaling(targets.getOrDefault(item.id, List.of()), activeWeek);
            for (int i = 0; i < scaledTargets.size(); i++) {
                addWorkoutSet(e, i, scaledTargets.get(i));
            }
        }
        operations.remember(user, input.operationId(), "START_WORKOUT", input, w.id, input.occurredAt());
        return session(user, w.id);
    }

    @Transactional
    public Session quickLog(UUID user, QuickLogInput input) {
        operations.lockUser(user);
        var replay = operations.replay(user, input.operationId(), "QUICK_LOG_WORKOUT", input);
        if (replay != null) {
            return session(user, replay.resourceId);
        }
        operations.eventTime(input.occurredAt(), null);
        ZoneId zone = timeZone(input.timeZone());
        validateWorkoutDate(input.date(), zone);

        var execution = plans.loadForExecution(user, input.planId(), input.planVersion());
        var p = execution.plan();
        var items = execution.items();
        var targets = execution.targets();
        if (items.isEmpty()) {
            throw conflict("TRAINING_EMPTY_PLAN", "problem.trainingEmptyPlan");
        }
        // Lock in UUID order and recheck availability/type before writing the completed snapshot.
        exercises.lockExercises(items.stream().map(e -> e.exerciseId).toList());
        for (var item : items) {
            exercises.requireActive(user, item.exerciseId, item.recordType);
        }

        Instant now = clock.instant();
        LocalDate today = now.plusSeconds(5).atZone(zone).toLocalDate();
        Instant loggedAt = input.date().equals(input.occurredAt().atZone(zone).toLocalDate())
            ? input.occurredAt()
            : ZonedDateTime.of(input.date(), input.occurredAt().atZone(zone).toLocalTime(), zone).toInstant();
        if (input.date().equals(today) && loggedAt.isAfter(now)) {
            loggedAt = now;
        }

        var w = new Workout();
        w.id = UUID.randomUUID();
        w.userId = user;
        w.planId = p.id;
        w.name = p.name;
        w.notes = p.notes;
        w.status = WorkoutStatus.COMPLETED;
        w.version = 0L;
        w.startedAt = loggedAt;
        w.endedAt = loggedAt;
        w.lastEventAt = loggedAt;
        w.receivedAt = now;
        w.quickLogged = true;
        workouts.insert(w);

        for (var item : items) {
            var e = new WorkoutExercise();
            e.id = UUID.randomUUID();
            e.workoutId = w.id;
            e.exerciseId = item.exerciseId;
            e.position = item.position;
            e.name = item.name;
            e.recordType = item.recordType;
            e.snapshot = item.snapshot;
            e.restSeconds = item.restSeconds;
            e.notes = item.notes;
            workoutExercises.insert(e);
            var planSets = targets.getOrDefault(item.id, List.of());
            for (int i = 0; i < planSets.size(); i++) {
                addQuickLoggedSet(e, i, planSets.get(i), loggedAt);
            }
        }
        operations.remember(user, input.operationId(), "QUICK_LOG_WORKOUT", input, w.id, input.occurredAt());
        return session(user, w.id);
    }

    @Transactional(readOnly = true)
    public Session current(UUID user) {
        var w = currentRow(user);
        return w == null ? null : session(user, w.id);
    }

    @Transactional(readOnly = true)
    public Session session(UUID user, UUID id) {
        var w = ownedWorkout(user, id);
        var items = workoutItems(id);
        var sets = actualSets(items);
        var previous = previousByExerciseAndPosition(user, id, items);
        return new Session(w.id, w.planId, w.name, w.notes, w.status, w.version, w.startedAt, w.endedAt, clock.instant(),
            items.stream().map(e -> {
                var exercisePrevious = previous.getOrDefault(e.exerciseId, Map.of());
                var snapshot = exercises.snapshot(e.snapshot);
                return new WorkoutItem(e.id, e.exerciseId, exercises.localizedName(e.name, snapshot), e.recordType, e.restSeconds, e.notes, snapshot,
                    sets.getOrDefault(e.id, List.of()).stream().map(s -> new SetView(s.id, s.position, s.status,
                        new Values(s.targetReps, s.targetWeight, s.targetDurationSeconds, s.targetDistanceMeters),
                        new Values(s.reps, s.weight, s.durationSeconds, s.distanceMeters), s.restSeconds, s.startedAt,
                        s.completedAt, setType(s.setType), s.rpe, exercisePrevious.get(s.position))).toList());
            }).toList(),
            restRows(id).stream().map(r -> new Rest(r.id, r.afterSetId, r.beforeSetId, r.targetSeconds, r.startedAt, r.endedAt, r.actualSeconds)).toList(),
            pauseRows(id).stream().map(p -> new Pause(p.id, p.startedAt, p.endedAt)).toList(),
            Boolean.TRUE.equals(w.quickLogged));
    }

    @Transactional
    public void deleteWorkout(UUID user, UUID id, Mutation input) {
        operations.lockUser(user);
        String kind = "DELETE_WORKOUT:" + id;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return;
        }
        var w = ownedWorkout(user, id);
        if (w.status.open()) {
            throw conflict("TRAINING_DELETE_ACTIVE", "problem.trainingDeleteActive");
        }
        operations.version(w.version, input.version());
        operations.eventTime(input.occurredAt(), null);
        workouts.deleteById(id);
        operations.remember(user, input.operationId(), kind, input, id, input.occurredAt());
    }

    @Transactional
    public Session updateDate(UUID user, UUID id, WorkoutDateInput input) {
        operations.lockUser(user);
        String kind = "UPDATE_WORKOUT_DATE:" + id;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return session(user, id);
        }
        var w = ownedWorkout(user, id);
        operations.version(w.version, input.version());
        if (w.status.open()) {
            throw conflict("TRAINING_STILL_ACTIVE", "problem.trainingStillActive");
        }
        operations.eventTime(input.occurredAt(), null);
        ZoneId zone = timeZone(input.timeZone());
        validateWorkoutDate(input.date(), zone);

        LocalDate oldDate = w.startedAt.atZone(zone).toLocalDate();
        if (!oldDate.equals(input.date())) {
            var items = workoutItems(id);
            var grouped = actualSets(items);
            Instant newStartedAt = computeShiftedStart(w, input.date(), zone);
            shiftWorkoutTimestamps(w, grouped, newStartedAt);
        }

        workouts.update(null, Wrappers.lambdaUpdate(Workout.class)
            .eq(Workout::getId, w.id)
            .set(Workout::getStartedAt, w.startedAt)
            .set(Workout::getEndedAt, w.endedAt)
            .set(Workout::getLastEventAt, w.lastEventAt)
            .set(Workout::getVersion, w.version + 1)
            .set(Workout::getReceivedAt, clock.instant()));
        operations.remember(user, input.operationId(), kind, input, id, input.occurredAt());
        return session(user, id);
    }

    @Transactional
    public Session correctRecord(UUID user, UUID id, RecordCorrection input) {
        operations.lockUser(user);
        String kind = "CORRECT_WORKOUT:" + id;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return session(user, id);
        }
        var w = ownedWorkout(user, id);
        operations.version(w.version, input.version());
        if (w.status.open()) {
            throw conflict("TRAINING_STILL_ACTIVE", "problem.trainingStillActive");
        }
        if (w.status == WorkoutStatus.ABANDONED) {
            throw conflict("TRAINING_ABANDONED_READONLY", "problem.trainingAbandonedReadonly");
        }
        if ((input.date() == null) != (input.timeZone() == null || input.timeZone().isBlank())) {
            throw invalid();
        }
        operations.eventTime(input.occurredAt(), null);
        ZoneId zone = input.date() != null ? timeZone(input.timeZone()) : null;
        if (input.date() != null) {
            validateWorkoutDate(input.date(), zone);
        }

        var items = workoutItems(id);
        var grouped = actualSets(items);
        var exerciseById = items.stream().collect(Collectors.toMap(item -> item.id, Function.identity()));
        var setById = items.stream()
            .flatMap(item -> grouped.getOrDefault(item.id, List.of()).stream())
            .collect(Collectors.toMap(set -> set.id, Function.identity()));

        if (input.sets() != null) {
            var seenSetIds = new HashSet<UUID>();
            for (var sc : input.sets()) {
                if (!seenSetIds.add(sc.setId())) {
                    throw invalid();
                }
                var s = setById.get(sc.setId());
                if (s == null || s.status != SetStatus.COMPLETED) {
                    throw invalid();
                }
                var ex = exerciseById.get(s.workoutExerciseId);
                if (ex == null) {
                    throw invalid();
                }
                SetType nextType = sc.setType() != null ? sc.setType() : setType(s.setType);
                Values nextValues = sc.values() != null
                    ? values(sc.values())
                    : new Values(s.reps, s.weight, s.durationSeconds, s.distanceMeters);
                validateValues(ex.recordType, nextValues);
                BigDecimal nextRpe = nextType == SetType.WARMUP ? null : sc.rpe();
                workoutSets.update(null, Wrappers.lambdaUpdate(WorkoutSet.class)
                    .eq(WorkoutSet::getId, s.id)
                    .set(WorkoutSet::getReps, nextValues.reps())
                    .set(WorkoutSet::getWeight, nextValues.weight())
                    .set(WorkoutSet::getDurationSeconds, nextValues.durationSeconds())
                    .set(WorkoutSet::getDistanceMeters, nextValues.distanceMeters())
                    .set(WorkoutSet::getSetType, nextType)
                    .set(WorkoutSet::getRpe, nextRpe));
            }
        }

        boolean dateChanged = false;
        if (input.date() != null && !w.startedAt.atZone(zone).toLocalDate().equals(input.date())) {
            Instant newStartedAt = computeShiftedStart(w, input.date(), zone);
            dateChanged = shiftWorkoutTimestamps(w, grouped, newStartedAt);
        }

        var workoutUpdate = Wrappers.lambdaUpdate(Workout.class)
            .eq(Workout::getId, w.id)
            .set(Workout::getVersion, w.version + 1)
            .set(Workout::getReceivedAt, clock.instant());
        if (input.notes() != null) {
            workoutUpdate.set(Workout::getNotes, clean(input.notes()));
        }
        if (dateChanged) {
            workoutUpdate.set(Workout::getStartedAt, w.startedAt)
                .set(Workout::getEndedAt, w.endedAt)
                .set(Workout::getLastEventAt, w.lastEventAt);
        }
        workouts.update(null, workoutUpdate);
        operations.remember(user, input.operationId(), kind, input, id, input.occurredAt());
        return session(user, id);
    }

    @Transactional
    public Session command(UUID user, UUID id, Command input) {
        operations.lockUser(user);
        applyCommandInTransaction(user, id, "WORKOUT:" + id, input);
        return session(user, id);
    }

    @Transactional
    public Session commandBatch(UUID user, UUID id, CommandBatch input) {
        operations.lockUser(user);
        String kind = "WORKOUT:" + id;
        for (var cmd : input.commands()) {
            applyCommandInTransaction(user, id, kind, cmd);
        }
        return session(user, id);
    }

    private void applyCommandInTransaction(UUID user, UUID id, String kind, Command input) {
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return;
        }
        var w = ownedWorkout(user, id);
        operations.version(w.version, input.version());
        if (!w.status.open()) {
            throw conflict("TRAINING_FINISHED", "problem.trainingFinished");
        }
        operations.eventTime(input.occurredAt(), w.lastEventAt);
        if (w.status == WorkoutStatus.PAUSED && !Set.of(Action.RESUME, Action.END_EARLY, Action.ABANDON, Action.NOTES).contains(input.action())) {
            throw conflict("TRAINING_PAUSED", "problem.trainingPaused");
        }
        var items = workoutItems(id);
        var grouped = actualSets(items);
        var all = items.stream().flatMap(e -> grouped.getOrDefault(e.id, List.of()).stream()).toList();
        Instant at = input.occurredAt();
        switch (input.action()) {
            case START_SET -> {
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.PENDING || all.stream().anyMatch(x -> x.status == SetStatus.RUNNING)) {
                    throw invalid();
                }
                var next = all.stream().filter(x -> x.status == SetStatus.PENDING).findFirst().orElseThrow(TrainingRules::invalid);
                if (!next.id.equals(s.id)) {
                    throw invalid();
                }
                closeRest(w, at, s.id);
                s.status = SetStatus.RUNNING;
                s.startedAt = at;
                workoutSets.updateById(s);
            }
            case COMPLETE_SET -> {
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.RUNNING) {
                    throw invalid();
                }
                var e = items.stream().filter(x -> x.id.equals(s.workoutExerciseId)).findFirst().orElseThrow(TrainingRules::invalid);
                var actual = values(input.values());
                validateValues(e.recordType, actual);
                s.reps = actual.reps();
                s.weight = actual.weight();
                s.durationSeconds = actual.durationSeconds();
                s.distanceMeters = actual.distanceMeters();
                if (input.setType() != null) {
                    s.setType = input.setType();
                }
                if (input.rpe() != null) {
                    s.rpe = input.rpe();
                }
                s.status = SetStatus.COMPLETED;
                s.completedAt = at;
                workoutSets.updateById(s);
                if (all.stream().anyMatch(x -> x.status == SetStatus.PENDING)) {
                    var r = new WorkoutRest();
                    r.id = UUID.randomUUID();
                    r.workoutId = id;
                    r.afterSetId = s.id;
                    r.targetSeconds = s.restSeconds;
                    r.startedAt = at;
                    rests.insert(r);
                }
            }
            case SKIP_SET, SKIP_EXERCISE -> {
                UUID parent = input.exerciseId();
                if (input.action() == Action.SKIP_EXERCISE && items.stream().noneMatch(e -> e.id.equals(parent))) {
                    throw invalid();
                }
                var selected = input.action() == Action.SKIP_SET ? List.of(findSet(all, input.setId())) :
                    all.stream().filter(s -> s.workoutExerciseId.equals(parent)).filter(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING).toList();
                for (var s : selected) {
                    if (s.status != SetStatus.PENDING && s.status != SetStatus.RUNNING) {
                        throw invalid();
                    }
                    s.status = SetStatus.SKIPPED;
                    s.completedAt = at;
                    workoutSets.updateById(s);
                }
                if (all.stream().noneMatch(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING)) {
                    closeRest(w, at, null);
                }
            }
            case ADD_EXERCISE -> {
                if (items.size() >= 50 || input.exercise() == null) {
                    throw invalid();
                }
                var detail = exercises.resolve(user, input.exercise(), null);
                var e = new WorkoutExercise();
                e.id = UUID.randomUUID();
                e.workoutId = id;
                e.exerciseId = detail.id();
                e.position = items.size();
                e.name = detail.name();
                e.recordType = detail.recordType();
                e.snapshot = exercises.toSnapshot(detail);
                e.restSeconds = input.exercise().restSeconds();
                e.notes = clean(input.exercise().notes());
                workoutExercises.insert(e);
                for (int i = 0; i < input.exercise().sets().size(); i++) {
                    addWorkoutSet(e, i, input.exercise().sets().get(i));
                }
            }
            case ADD_SET -> {
                var e = findItem(items, input.exerciseId());
                var sets = grouped.getOrDefault(e.id, List.of());
                if (sets.size() >= 30 || input.target() == null) {
                    throw invalid();
                }
                validateValues(e.recordType, input.target().values());
                addWorkoutSet(e, sets.size(), input.target());
            }
            case REMOVE_SET -> {
                var s = findSet(all, input.setId());
                var sets = grouped.get(s.workoutExerciseId);
                if (s.status != SetStatus.PENDING || sets.size() <= 1) {
                    throw invalid();
                }
                workoutSets.deleteById(s.id);
                for (var later : sets) {
                    if (later.position > s.position) {
                        later.position--;
                        workoutSets.updateById(later);
                    }
                }
                if (all.stream().filter(x -> !x.id.equals(s.id)).noneMatch(x -> x.status == SetStatus.PENDING || x.status == SetStatus.RUNNING)) {
                    closeRest(w, at, null);
                }
            }
            case REMOVE_EXERCISE -> {
                var e = findItem(items, input.exerciseId());
                if (grouped.getOrDefault(e.id, List.of()).stream().anyMatch(s -> s.status != SetStatus.PENDING)) {
                    throw invalid();
                }
                workoutExercises.deleteById(e.id);
                for (var later : items) {
                    if (later.position > e.position) {
                        later.position--;
                        workoutExercises.updateById(later);
                    }
                }
                if (all.stream().filter(s -> !s.workoutExerciseId.equals(e.id)).noneMatch(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING)) {
                    closeRest(w, at, null);
                }
            }
            case PAUSE -> {
                if (w.status != WorkoutStatus.IN_PROGRESS) {
                    throw invalid();
                }
                var p = new WorkoutPause();
                p.id = UUID.randomUUID();
                p.workoutId = id;
                p.startedAt = at;
                pauses.insert(p);
                w.status = WorkoutStatus.PAUSED;
            }
            case RESUME -> {
                if (w.status != WorkoutStatus.PAUSED) {
                    throw invalid();
                }
                closePause(w, at);
                w.status = WorkoutStatus.IN_PROGRESS;
            }
            case FINISH, END_EARLY, ABANDON -> {
                if (input.action() == Action.FINISH && all.stream().anyMatch(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING)) {
                    throw conflict("TRAINING_INCOMPLETE", "problem.trainingIncomplete");
                }
                closePause(w, at);
                closeRest(w, at, null);
                for (var s : all) {
                    if (s.status == SetStatus.RUNNING) {
                        s.status = SetStatus.UNFINISHED;
                        workoutSets.updateById(s);
                    }
                }
                w.endedAt = at;
                w.status = input.action() == Action.FINISH ? WorkoutStatus.COMPLETED :
                    input.action() == Action.ABANDON ? WorkoutStatus.ABANDONED : WorkoutStatus.ENDED_EARLY;
            }
            case NOTES -> w.notes = clean(input.notes());
            case SET_TYPE -> {
                if (input.setType() == null) {
                    throw invalid();
                }
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.PENDING && s.status != SetStatus.RUNNING && s.status != SetStatus.COMPLETED) {
                    throw invalid();
                }
                s.setType = input.setType();
                workoutSets.updateById(s);
            }
            case SET_RPE -> {
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.RUNNING && s.status != SetStatus.COMPLETED) {
                    throw invalid();
                }
                workoutSets.update(null, Wrappers.lambdaUpdate(WorkoutSet.class)
                    .eq(WorkoutSet::getId, s.id)
                    .set(WorkoutSet::getRpe, input.rpe()));
            }
            case ADJUST_REMAINING_SETS -> {
                var e = findItem(items, input.exerciseId());
                if (input.target() == null) {
                    throw invalid();
                }
                var targetValues = values(input.target().values());
                validateValues(e.recordType, targetValues);
                var pending = grouped.getOrDefault(e.id, List.of()).stream()
                    .filter(s -> s.status == SetStatus.PENDING).toList();
                if (pending.isEmpty()) {
                    throw invalid();
                }
                var update = Wrappers.lambdaUpdate(WorkoutSet.class)
                    .eq(WorkoutSet::getWorkoutExerciseId, e.id)
                    .eq(WorkoutSet::getStatus, SetStatus.PENDING)
                    .set(WorkoutSet::getTargetReps, targetValues.reps())
                    .set(WorkoutSet::getTargetWeight, targetValues.weight())
                    .set(WorkoutSet::getTargetDurationSeconds, targetValues.durationSeconds())
                    .set(WorkoutSet::getTargetDistanceMeters, targetValues.distanceMeters());
                if (input.target().restSeconds() != null) {
                    update.set(WorkoutSet::getRestSeconds, input.target().restSeconds());
                }
                workoutSets.update(null, update);
            }
            case REPLACE_EXERCISE -> {
                var e = findItem(items, input.exerciseId());
                if (input.exercise() == null) {
                    throw invalid();
                }
                var sets = grouped.getOrDefault(e.id, List.of());
                boolean allPending = sets.stream().allMatch(s -> s.status == SetStatus.PENDING);
                if (!allPending && (sets.stream().noneMatch(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING)
                    || items.size() >= 50)) {
                    throw invalid();
                }
                exercises.lockExercises(List.of(input.exercise().exerciseId()));
                exercises.requireActive(user, input.exercise().exerciseId(), input.exercise().recordType());
                var detail = exercises.resolve(user, input.exercise(), null);
                if (allPending) {
                    workoutSets.delete(Wrappers.lambdaQuery(WorkoutSet.class).eq(WorkoutSet::getWorkoutExerciseId, e.id));
                    e.exerciseId = detail.id();
                    e.name = detail.name();
                    e.recordType = detail.recordType();
                    e.snapshot = exercises.toSnapshot(detail);
                    e.restSeconds = input.exercise().restSeconds();
                    e.notes = clean(input.exercise().notes());
                    workoutExercises.updateById(e);
                    for (int i = 0; i < input.exercise().sets().size(); i++) {
                        addWorkoutSet(e, i, input.exercise().sets().get(i));
                    }
                } else {
                    for (var s : sets) {
                        if (s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING) {
                            s.status = SetStatus.SKIPPED;
                            s.completedAt = at;
                            workoutSets.updateById(s);
                        }
                    }
                    // Shift later exercises in descending position order to avoid violating (workout_id, position).
                    for (int i = items.size() - 1; i >= 0; i--) {
                        var later = items.get(i);
                        if (later.position > e.position) {
                            later.position++;
                            workoutExercises.updateById(later);
                        }
                    }
                    var inserted = new WorkoutExercise();
                    inserted.id = UUID.randomUUID();
                    inserted.workoutId = id;
                    inserted.exerciseId = detail.id();
                    inserted.position = e.position + 1;
                    inserted.name = detail.name();
                    inserted.recordType = detail.recordType();
                    inserted.snapshot = exercises.toSnapshot(detail);
                    inserted.restSeconds = input.exercise().restSeconds();
                    inserted.notes = clean(input.exercise().notes());
                    workoutExercises.insert(inserted);
                    for (int i = 0; i < input.exercise().sets().size(); i++) {
                        addWorkoutSet(inserted, i, input.exercise().sets().get(i));
                    }
                }
            }
        }
        w.version++;
        w.lastEventAt = at;
        w.receivedAt = clock.instant();
        workouts.updateById(w);
        operations.remember(user, input.operationId(), kind, input, id, at);
    }

    @Transactional(readOnly = true)
    public Object previewCommand(UUID user, UUID id, Command input) {
        var w = ownedWorkout(user, id);
        operations.version(w.version, input.version());
        if (!w.status.open()) {
            throw conflict("TRAINING_FINISHED", "problem.trainingFinished");
        }
        if (w.status == WorkoutStatus.PAUSED && !Set.of(Action.RESUME, Action.END_EARLY, Action.ABANDON, Action.NOTES).contains(input.action())) {
            throw conflict("TRAINING_PAUSED", "problem.trainingPaused");
        }
        var items = workoutItems(id);
        var grouped = actualSets(items);
        var all = items.stream().flatMap(e -> grouped.getOrDefault(e.id, List.of()).stream()).toList();
        switch (input.action()) {
            case START_SET -> {
                var selected = findSet(all, input.setId());
                if (selected.status != SetStatus.PENDING || all.stream().anyMatch(s -> s.status == SetStatus.RUNNING)
                    || !all.stream().filter(s -> s.status == SetStatus.PENDING).findFirst().orElseThrow(TrainingRules::invalid).id.equals(selected.id)) {
                    throw invalid();
                }
            }
            case COMPLETE_SET -> {
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.RUNNING) {
                    throw invalid();
                }
                validateValues(findItem(items, s.workoutExerciseId).recordType, input.values());
            }
            case SKIP_SET -> {
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.PENDING && s.status != SetStatus.RUNNING) {
                    throw invalid();
                }
            }
            case SKIP_EXERCISE -> findItem(items, input.exerciseId());
            case REMOVE_SET -> {
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.PENDING || grouped.get(s.workoutExerciseId).size() <= 1) {
                    throw invalid();
                }
            }
            case REMOVE_EXERCISE -> {
                var e = findItem(items, input.exerciseId());
                if (grouped.getOrDefault(e.id, List.of()).stream().anyMatch(s -> s.status != SetStatus.PENDING)) {
                    throw invalid();
                }
            }
            case ADD_SET -> {
                var e = findItem(items, input.exerciseId());
                if (input.target() == null || grouped.getOrDefault(e.id, List.of()).size() >= 30) {
                    throw invalid();
                }
                validateValues(e.recordType, input.target().values());
            }
            case ADD_EXERCISE -> {
                if (items.size() >= 50 || input.exercise() == null) {
                    throw invalid();
                }
                exercises.resolve(user, input.exercise(), null);
            }
            case PAUSE -> {
                if (w.status != WorkoutStatus.IN_PROGRESS) {
                    throw invalid();
                }
            }
            case RESUME -> {
                if (w.status != WorkoutStatus.PAUSED) {
                    throw invalid();
                }
            }
            case FINISH -> {
                if (all.stream().anyMatch(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING)) {
                    throw conflict("TRAINING_INCOMPLETE", "problem.trainingIncomplete");
                }
            }
            case SET_TYPE -> {
                if (input.setType() == null) {
                    throw invalid();
                }
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.PENDING && s.status != SetStatus.RUNNING && s.status != SetStatus.COMPLETED) {
                    throw invalid();
                }
            }
            case SET_RPE -> {
                var s = findSet(all, input.setId());
                if (s.status != SetStatus.RUNNING && s.status != SetStatus.COMPLETED) {
                    throw invalid();
                }
            }
            case ADJUST_REMAINING_SETS -> {
                var e = findItem(items, input.exerciseId());
                if (input.target() == null) {
                    throw invalid();
                }
                validateValues(e.recordType, input.target().values());
                if (grouped.getOrDefault(e.id, List.of()).stream().noneMatch(s -> s.status == SetStatus.PENDING)) {
                    throw invalid();
                }
            }
            case REPLACE_EXERCISE -> {
                var e = findItem(items, input.exerciseId());
                if (input.exercise() == null) {
                    throw invalid();
                }
                var sets = grouped.getOrDefault(e.id, List.of());
                boolean allPending = sets.stream().allMatch(s -> s.status == SetStatus.PENDING);
                if (!allPending && (sets.stream().noneMatch(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING)
                    || items.size() >= 50)) {
                    throw invalid();
                }
                exercises.requireActive(user, input.exercise().exerciseId(), input.exercise().recordType());
                exercises.resolve(user, input.exercise(), null);
            }
            default -> {
            }
        }
        return Map.of("before", session(user, id), "command", input);
    }

    @Transactional(readOnly = true)
    public Session adjustmentContext(UUID user, UUID workout) {
        return session(user, workout);
    }

    @Transactional(readOnly = true)
    public String workoutName(UUID user, UUID workout) {
        var found = workouts.selectOne(Wrappers.lambdaQuery(Workout.class)
            .select(Workout::getName)
            .eq(Workout::getId, workout)
            .eq(Workout::getUserId, user));
        return found == null ? null : found.name;
    }

    @Transactional(readOnly = true)
    public Preview previewAdjustment(UUID user, UUID workout, Adjustment input) {
        if (input == null || input.exercises() == null || input.exercises().size() > 50) {
            throw invalid("训练动作列表不能为空且不能超过 50 项");
        }
        var before = session(user, workout);
        operations.version(before.version(), input.workoutVersion());
        if (!before.status().open()) {
            throw conflict("TRAINING_FINISHED", "problem.trainingFinished");
        }
        var original = before.exercises().stream().collect(Collectors.toMap(WorkoutItem::id, Function.identity()));
        var seenItems = new HashSet<UUID>();
        var seenSets = new HashSet<UUID>();
        var after = new ArrayList<WorkoutItem>();
        int previousPosition = -1;
        boolean added = false;
        for (var item : input.exercises()) {
            if (item == null || item.exerciseId() == null || item.recordType() == null
                || item.sets() == null || item.sets().isEmpty() || item.sets().size() > 30 || item.notes() != null && item.notes().length() > 1000) {
                throw invalid("动作项参数无效：请检查 exerciseId、recordType、sets（1–30组）和 notes（不超过1000字）");
            }
            var old = item.workoutExerciseId() == null ? null : original.get(item.workoutExerciseId());
            if (item.workoutExerciseId() != null && (old == null || !seenItems.add(item.workoutExerciseId()))) {
                throw invalid("训练动作项 workoutExerciseId 不存在或重复：" + item.workoutExerciseId());
            }
            if (old == null) {
                added = true;
            } else {
                int position = before.exercises().indexOf(old);
                if (added || position <= previousPosition) {
                    throw invalid("已有动作必须保持原有相对顺序，新增动作只能追加在末尾");
                }
                previousPosition = position;
            }
            boolean protectedItem = old != null && old.sets().stream().anyMatch(s -> s.status() != SetStatus.PENDING);
            boolean same = old != null && old.exerciseId().equals(item.exerciseId()) && old.recordType() == item.recordType();
            if (protectedItem && !same) {
                throw invalid("已开始或有完成组的动作「" + old.name() + "」不能更换动作或记录类型");
            }
            var detail = same ? old.snapshot() : exercises.resolve(user, new PlanItemInput(item.exerciseId(), item.recordType(), item.restSeconds(), item.notes(),
                item.sets().stream().map(AdjustedSet::target).toList()), null);
            var sets = new ArrayList<SetView>();
            int previousSet = -1;
            boolean newSet = false;
            for (var proposed : item.sets()) {
                if (proposed == null || proposed.target() == null) {
                    throw invalid("组目标 target 不能为空");
                }
                var existing = old == null || proposed.setId() == null ? null : old.sets().stream().filter(s -> s.id().equals(proposed.setId())).findFirst()
                    .orElseThrow(() -> invalid("未找到对应的组 setId=" + proposed.setId()));
                if (proposed.setId() != null && (existing == null || !seenSets.add(proposed.setId()))) {
                    throw invalid("组 setId 不存在或重复：" + proposed.setId());
                }
                if (existing == null) {
                    newSet = true;
                } else {
                    if (newSet || existing.position() <= previousSet) {
                        throw invalid("已有组必须保持原有相对顺序，新增组只能追加在动作末尾");
                    }
                    previousSet = existing.position();
                }
                var v = values(proposed.target().values());
                int rest = proposed.target().restSeconds() == null ? item.restSeconds() : proposed.target().restSeconds();
                if (rest < 0 || rest > 3600) {
                    throw invalid("组间休息时间必须在 0 到 3600 秒之间");
                }
                validateValues(item.recordType(), v);
                if (existing != null && existing.status() != SetStatus.PENDING) {
                    if (!sameValues(v, existing.target()) || rest != existing.restSeconds()) {
                        throw invalid("已开始或已完成的组（setId=" + existing.id() + "）必须保留原有目标值和休息时间");
                    }
                    sets.add(new SetView(existing.id(), sets.size(), existing.status(), existing.target(), existing.actual(),
                        existing.restSeconds(), existing.startedAt(), existing.completedAt(),
                        setType(existing.setType()), existing.rpe(), existing.previous()));
                } else {
                    sets.add(new SetView(proposed.setId(), sets.size(), SetStatus.PENDING, v, values(null), rest, null, null,
                        setType(proposed.target().setType()), null, existing == null ? null : existing.previous()));
                }
            }
            if (old != null && old.sets().stream().anyMatch(s -> s.status() != SetStatus.PENDING && !seenSets.contains(s.id()))) {
                throw invalid("动作「" + old.name() + "」包含已开始或已完成的组，提交布局时不能省略这些组");
            }
            after.add(new WorkoutItem(item.workoutExerciseId(), item.exerciseId(), exercises.localizedName(detail.name(), detail), item.recordType(), item.restSeconds(), clean(item.notes()), detail, List.copyOf(sets)));
        }
        if (before.exercises().stream().anyMatch(e -> !seenItems.contains(e.id()) && e.sets().stream().anyMatch(s -> s.status() != SetStatus.PENDING))) {
            throw invalid("已有开始或完成组的动作不能被省略或移除");
        }
        return new Preview(before, new Session(before.id(), before.planId(), before.name(), before.notes(), before.status(), before.version(), before.startedAt(),
            before.endedAt(), before.serverNow(), List.copyOf(after), before.rests(), before.pauses(), before.quickLogged()));
    }

    @Transactional
    public Session applyAdjustment(UUID user, UUID workout, UUID operation, Instant at, Adjustment input) {
        operations.lockUser(user);
        String kind = "ADJUST:" + workout;
        if (operations.replay(user, operation, kind, input) != null) {
            return session(user, workout);
        }
        var preview = previewAdjustment(user, workout, input);
        exercises.lockExercises(input.exercises().stream().map(AdjustedItem::exerciseId).toList());
        for (var item : input.exercises()) {
            exercises.requireActive(user, item.exerciseId(), item.recordType());
        }
        var w = ownedWorkout(user, workout);
        Instant effectiveAt = clampEventTime(at, w.lastEventAt);
        operations.eventTime(effectiveAt, w.lastEventAt);
        var items = workoutItems(workout);
        var grouped = actualSets(items);
        var keptItems = input.exercises().stream().map(AdjustedItem::workoutExerciseId).filter(Objects::nonNull).collect(Collectors.toSet());
        var keptSets = input.exercises().stream().flatMap(e -> e.sets().stream()).map(AdjustedSet::setId).filter(Objects::nonNull).collect(Collectors.toSet());
        for (var e : items) {
            if (!keptItems.contains(e.id)) {
                workoutExercises.deleteById(e.id);
            } else {
                for (var s : grouped.getOrDefault(e.id, List.of())) {
                    if (!keptSets.contains(s.id)) {
                        workoutSets.deleteById(s.id);
                    }
                }
            }
        }
        for (int i = 0; i < preview.after().exercises().size(); i++) {
            var proposed = preview.after().exercises().get(i);
            var e = proposed.id() == null ? new WorkoutExercise() : findItem(items, proposed.id());
            boolean fresh = e.id == null;
            if (fresh) {
                e.id = UUID.randomUUID();
                e.workoutId = workout;
            }
            e.exerciseId = proposed.exerciseId();
            e.position = i;
            e.name = proposed.name();
            e.recordType = proposed.recordType();
            e.restSeconds = proposed.restSeconds();
            e.notes = proposed.notes();
            e.snapshot = exercises.toSnapshot(proposed.snapshot());
            if (fresh) {
                workoutExercises.insert(e);
            } else {
                workoutExercises.updateById(e);
            }
            var oldSets = grouped.getOrDefault(e.id, List.of());
            for (var target : proposed.sets()) {
                if (target.id() == null) {
                    addWorkoutSet(e, target.position(), new Target(target.target(), target.restSeconds(), setType(target.setType()), null));
                } else {
                    var s = findSet(oldSets, target.id());
                    s.position = target.position();
                    if (s.status == SetStatus.PENDING) {
                        var v = target.target();
                        workoutSets.update(null, Wrappers.lambdaUpdate(WorkoutSet.class).eq(WorkoutSet::getId, s.id)
                            .set(WorkoutSet::getPosition, s.position).set(WorkoutSet::getTargetReps, v.reps()).set(WorkoutSet::getTargetWeight, v.weight())
                            .set(WorkoutSet::getTargetDurationSeconds, v.durationSeconds()).set(WorkoutSet::getTargetDistanceMeters, v.distanceMeters())
                            .set(WorkoutSet::getRestSeconds, target.restSeconds())
                            .set(WorkoutSet::getSetType, setType(target.setType())));
                    } else {
                        workoutSets.updateById(s);
                    }
                }
            }
        }
        if (preview.after().exercises().stream().flatMap(e -> e.sets().stream()).noneMatch(s -> s.status() == SetStatus.PENDING || s.status() == SetStatus.RUNNING)) {
            closeRest(w, effectiveAt, null);
        }
        w.version++;
        w.lastEventAt = effectiveAt;
        w.receivedAt = clock.instant();
        workouts.updateById(w);
        operations.remember(user, operation, kind, input, workout, effectiveAt);
        return session(user, workout);
    }

    @Transactional
    public PatchResult applyPatch(UUID user, UUID workout, UUID operation, Instant at, Patch input) {
        operations.lockUser(user);
        String kind = "ADJUST_PATCH:" + workout;
        if (operations.replay(user, operation, kind, input) != null) {
            return new PatchResult(session(user, workout), List.of());
        }
        if (input == null) {
            throw invalid("调整请求不能为空");
        }
        var updates = input.updates() == null ? List.<ExercisePatch>of() : input.updates();
        var addExercises = input.addExercises() == null ? List.<PlanItemInput>of() : input.addExercises();
        var removeExerciseIds = input.removeExerciseIds() == null ? List.<UUID>of() : input.removeExerciseIds();
        if (input.workoutNotes() == null && updates.isEmpty() && addExercises.isEmpty() && removeExerciseIds.isEmpty()) {
            throw invalid("请至少提供一项调整内容（workoutNotes / updates / addExercises / removeExerciseIds）");
        }
        if (input.workoutNotes() != null && input.workoutNotes().length() > 2000) {
            throw invalid("训练备注不能超过 2000 个字符");
        }
        var w = ownedWorkout(user, workout);
        if (!w.status.open()) {
            throw conflict("TRAINING_FINISHED", "problem.trainingFinished");
        }
        Instant effectiveAt = clampEventTime(at, w.lastEventAt);
        operations.eventTime(effectiveAt, w.lastEventAt);

        var items = workoutItems(workout);
        var grouped = actualSets(items);
        var byId = items.stream().collect(Collectors.toMap(e -> e.id, Function.identity(), (a, b) -> a, LinkedHashMap::new));

        var removeExSet = new LinkedHashSet<UUID>();
        for (var exId : removeExerciseIds) {
            if (exId == null) {
                throw invalid("removeExerciseIds 不能包含空值");
            }
            if (!removeExSet.add(exId)) {
                throw invalid("removeExerciseIds 包含重复动作 ID：" + exId);
            }
            var ex = byId.get(exId);
            if (ex == null) {
                throw invalid("未找到要移除的训练动作 workoutExerciseId=" + exId + "，请先调用 workout_get 读取最新动作列表");
            }
            if (grouped.getOrDefault(ex.id, List.of()).stream().anyMatch(s -> s.status != SetStatus.PENDING)) {
                throw invalid("动作「" + ex.name + "」已有开始或完成的组，不能移除；如需跳过剩余组请使用 workout_command(action=SKIP_EXERCISE)");
            }
        }

        var seenUpdateIds = new HashSet<UUID>();
        var itemsToResolve = new ArrayList<PlanItemInput>();
        var resolvedDetails = new IdentityHashMap<PlanItemInput, io.github.dayz316.ji.training.api.ExerciseModels.Detail>();
        for (var patch : updates) {
            if (patch == null || patch.workoutExerciseId() == null) {
                throw invalid("updates 中的动作项和 workoutExerciseId 不能为空");
            }
            UUID exId = patch.workoutExerciseId();
            if (!seenUpdateIds.add(exId)) {
                throw invalid("updates 中存在重复的动作 workoutExerciseId=" + exId);
            }
            if (removeExSet.contains(exId)) {
                throw invalid("动作 workoutExerciseId=" + exId + " 不能同时出现在 updates 和 removeExerciseIds 中");
            }
            var ex = byId.get(exId);
            if (ex == null) {
                throw invalid("未找到训练动作 workoutExerciseId=" + exId + "，请先调用 workout_get 读取最新动作列表");
            }
            var exSets = grouped.getOrDefault(ex.id, List.of());
            var setUpdates = patch.setUpdates() == null ? List.<SetPatch>of() : patch.setUpdates();
            var addSets = patch.addSets() == null ? List.<Target>of() : patch.addSets();
            var removeSetIds = patch.removeSetIds() == null ? List.<UUID>of() : patch.removeSetIds();
            if (patch.notes() == null && patch.restSeconds() == null && patch.replaceWith() == null
                && patch.remainingSetsTarget() == null && setUpdates.isEmpty() && addSets.isEmpty() && removeSetIds.isEmpty()) {
                throw invalid("动作「" + ex.name + "」的更新项未包含任何修改字段");
            }
            if (patch.notes() != null && patch.notes().length() > 1000) {
                throw invalid("动作「" + ex.name + "」备注不能超过 1000 个字符");
            }
            if (patch.restSeconds() != null && (patch.restSeconds() < 0 || patch.restSeconds() > 3600)) {
                throw invalid("动作「" + ex.name + "」默认组间休息时间必须在 0 到 3600 秒之间");
            }
            if (patch.replaceWith() != null) {
                if (patch.remainingSetsTarget() != null || !setUpdates.isEmpty() || !addSets.isEmpty() || !removeSetIds.isEmpty()) {
                    throw invalid("动作「" + ex.name + "」使用 replaceWith 整项替换时，不能同时传入 remainingSetsTarget / setUpdates / addSets / removeSetIds");
                }
                if (exSets.stream().anyMatch(s -> s.status != SetStatus.PENDING)) {
                    throw invalid("动作「" + ex.name + "」已有开始或完成的组，不能直接替换；请改为调整其未开始组，或使用 workout_command(action=REPLACE_EXERCISE) 跳过剩余组并在其后插入新动作");
                }
                validatePlanItemBounds(patch.replaceWith());
                itemsToResolve.add(patch.replaceWith());
                continue;
            }
            var setById = exSets.stream().collect(Collectors.toMap(s -> s.id, Function.identity()));
            var removeSetIdSet = new HashSet<UUID>();
            for (var setId : removeSetIds) {
                if (setId == null) {
                    throw invalid("动作「" + ex.name + "」的 removeSetIds 不能包含空值");
                }
                if (!removeSetIdSet.add(setId)) {
                    throw invalid("动作「" + ex.name + "」的 removeSetIds 包含重复组 ID：" + setId);
                }
                if (!setById.containsKey(setId)) {
                    throw invalid("未找到属于动作「" + ex.name + "」的组 setId=" + setId + "，请先调用 workout_get 核对");
                }
            }
            var seenSetUpdateIds = new HashSet<UUID>();
            for (var sp : setUpdates) {
                if (sp == null || sp.setId() == null) {
                    throw invalid("动作「" + ex.name + "」的 setUpdates 中的组项和 setId 不能为空");
                }
                if (!seenSetUpdateIds.add(sp.setId())) {
                    throw invalid("动作「" + ex.name + "」的 setUpdates 包含重复组 ID：" + sp.setId());
                }
                if (removeSetIdSet.contains(sp.setId())) {
                    throw invalid("组 setId=" + sp.setId() + " 不能同时出现在 setUpdates 和 removeSetIds 中");
                }
                if (!setById.containsKey(sp.setId())) {
                    throw invalid("未找到属于动作「" + ex.name + "」的组 setId=" + sp.setId() + "，请先调用 workout_get 核对");
                }
                if (sp.values() == null && sp.restSeconds() == null && sp.setType() == null) {
                    throw invalid("组 setId=" + sp.setId() + " 的更新项至少需要提供 values、restSeconds 或 setType 之一");
                }
                if (sp.restSeconds() != null && (sp.restSeconds() < 0 || sp.restSeconds() > 3600)) {
                    throw invalid("组 setId=" + sp.setId() + " 的休息时间必须在 0 到 3600 秒之间");
                }
                if (sp.values() != null) {
                    validateValues(ex.recordType, sp.values());
                }
            }
            if (patch.remainingSetsTarget() != null) {
                var t = patch.remainingSetsTarget();
                if (t.values() == null && t.restSeconds() == null && t.setType() == null) {
                    throw invalid("动作「" + ex.name + "」的 remainingSetsTarget 至少需要提供 values、restSeconds 或 setType 之一");
                }
                if (t.restSeconds() != null && (t.restSeconds() < 0 || t.restSeconds() > 3600)) {
                    throw invalid("动作「" + ex.name + "」的 remainingSetsTarget 休息时间必须在 0 到 3600 秒之间");
                }
                if (t.values() != null) {
                    validateValues(ex.recordType, t.values());
                }
            }
            for (var t : addSets) {
                if (t == null) {
                    throw invalid("动作「" + ex.name + "」的 addSets 不能包含空值");
                }
                if (t.restSeconds() != null && (t.restSeconds() < 0 || t.restSeconds() > 3600)) {
                    throw invalid("动作「" + ex.name + "」的新增组休息时间必须在 0 到 3600 秒之间");
                }
                validateValues(ex.recordType, t.values());
            }
        }
        for (var addItem : addExercises) {
            if (addItem == null) {
                throw invalid("addExercises 不能包含空动作项");
            }
            validatePlanItemBounds(addItem);
            itemsToResolve.add(addItem);
        }
        int finalExerciseCount = items.size() - removeExSet.size() + addExercises.size();
        if (finalExerciseCount > 50) {
            throw invalid("单次训练最多包含 50 个动作，当前调整后为 " + finalExerciseCount + " 个");
        }
        if (!itemsToResolve.isEmpty()) {
            exercises.lockExercises(itemsToResolve.stream().map(PlanItemInput::exerciseId).toList());
            for (var item : itemsToResolve) {
                exercises.requireActive(user, item.exerciseId(), item.recordType());
                resolvedDetails.put(item, exercises.resolve(user, item, null));
            }
        }

        boolean changed = false;
        var skippedSets = new ArrayList<SkippedSet>();

        if (input.workoutNotes() != null) {
            w.notes = clean(input.workoutNotes());
            changed = true;
        }

        var remainingExercises = new ArrayList<WorkoutExercise>(items.size());
        for (var ex : items) {
            if (removeExSet.contains(ex.id)) {
                workoutExercises.deleteById(ex.id);
                changed = true;
            } else {
                remainingExercises.add(ex);
            }
        }
        if (!removeExSet.isEmpty()) {
            for (int i = 0; i < remainingExercises.size(); i++) {
                var ex = remainingExercises.get(i);
                if (!Objects.equals(ex.position, i)) {
                    ex.position = i;
                    workoutExercises.updateById(ex);
                }
            }
        }

        for (var patch : updates) {
            var ex = byId.get(patch.workoutExerciseId());
            if (patch.replaceWith() != null) {
                var r = patch.replaceWith();
                var detail = resolvedDetails.get(r);
                workoutSets.delete(Wrappers.lambdaQuery(WorkoutSet.class).eq(WorkoutSet::getWorkoutExerciseId, ex.id));
                ex.exerciseId = detail.id();
                ex.name = detail.name();
                ex.recordType = detail.recordType();
                ex.snapshot = exercises.toSnapshot(detail);
                ex.restSeconds = r.restSeconds();
                ex.notes = clean(r.notes());
                workoutExercises.updateById(ex);
                for (int i = 0; i < r.sets().size(); i++) {
                    addWorkoutSet(ex, i, r.sets().get(i));
                }
                changed = true;
                continue;
            }

            if (patch.restSeconds() != null || patch.notes() != null) {
                if (patch.restSeconds() != null) {
                    ex.restSeconds = patch.restSeconds();
                }
                if (patch.notes() != null) {
                    ex.notes = clean(patch.notes());
                }
                workoutExercises.updateById(ex);
                changed = true;
            }

            var exSets = new ArrayList<>(grouped.getOrDefault(ex.id, List.of()));
            var setById = exSets.stream().collect(Collectors.toMap(s -> s.id, Function.identity()));
            var setUpdates = patch.setUpdates() == null ? List.<SetPatch>of() : patch.setUpdates();
            var addSets = patch.addSets() == null ? List.<Target>of() : patch.addSets();
            var removeSetIds = patch.removeSetIds() == null ? List.<UUID>of() : patch.removeSetIds();

            if (!removeSetIds.isEmpty()) {
                var toRemovePending = new ArrayList<WorkoutSet>();
                var toRemoveSetIds = new HashSet<UUID>();
                for (var setId : removeSetIds) {
                    var s = setById.get(setId);
                    if (s.status != SetStatus.PENDING) {
                        skippedSets.add(new SkippedSet(ex.id, s.id, s.status, "该组已开始或已完成，不能移除，已原样保留"));
                    } else {
                        toRemovePending.add(s);
                        toRemoveSetIds.add(s.id);
                    }
                }
                int projectedCount = exSets.size() - toRemovePending.size() + addSets.size();
                if (projectedCount < 1) {
                    throw invalid("动作「" + ex.name + "」至少需要保留 1 组，不能删空；如需移除整个未开始动作请使用 removeExerciseIds");
                }
                if (projectedCount > 30) {
                    throw invalid("动作「" + ex.name + "」最多包含 30 组，当前调整后为 " + projectedCount + " 组");
                }
                if (!toRemovePending.isEmpty()) {
                    for (var s : toRemovePending) {
                        workoutSets.deleteById(s.id);
                    }
                    exSets.removeIf(s -> toRemoveSetIds.contains(s.id));
                    for (int i = 0; i < exSets.size(); i++) {
                        var s = exSets.get(i);
                        if (!Objects.equals(s.position, i)) {
                            s.position = i;
                            workoutSets.update(null, Wrappers.lambdaUpdate(WorkoutSet.class)
                                .eq(WorkoutSet::getId, s.id)
                                .set(WorkoutSet::getPosition, i));
                        }
                    }
                    changed = true;
                }
            } else if (exSets.size() + addSets.size() > 30) {
                throw invalid("动作「" + ex.name + "」最多包含 30 组，当前调整后为 " + (exSets.size() + addSets.size()) + " 组");
            }

            if (patch.remainingSetsTarget() != null) {
                var t = patch.remainingSetsTarget();
                for (var s : exSets) {
                    if (s.status == SetStatus.PENDING) {
                        updatePendingSetTarget(s.id, t.values(), t.restSeconds(), t.setType());
                        changed = true;
                    }
                }
            }

            for (var sp : setUpdates) {
                var s = setById.get(sp.setId());
                if (s.status != SetStatus.PENDING) {
                    skippedSets.add(new SkippedSet(ex.id, s.id, s.status, "该组已开始或已完成，已原样保留"));
                    continue;
                }
                updatePendingSetTarget(s.id, sp.values(), sp.restSeconds(), sp.setType());
                changed = true;
            }

            if (!addSets.isEmpty()) {
                int nextPos = exSets.size();
                for (var t : addSets) {
                    addWorkoutSet(ex, nextPos++, t);
                }
                changed = true;
            }
        }

        if (!addExercises.isEmpty()) {
            int nextExPos = remainingExercises.size();
            for (var addItem : addExercises) {
                var detail = resolvedDetails.get(addItem);
                var ex = new WorkoutExercise();
                ex.id = UUID.randomUUID();
                ex.workoutId = workout;
                ex.exerciseId = detail.id();
                ex.position = nextExPos++;
                ex.name = detail.name();
                ex.recordType = detail.recordType();
                ex.snapshot = exercises.toSnapshot(detail);
                ex.restSeconds = addItem.restSeconds();
                ex.notes = clean(addItem.notes());
                workoutExercises.insert(ex);
                for (int i = 0; i < addItem.sets().size(); i++) {
                    addWorkoutSet(ex, i, addItem.sets().get(i));
                }
            }
            changed = true;
        }

        if (!changed) {
            if (!skippedSets.isEmpty()) {
                throw invalid("目标组均已开始或已完成，没有可修改的未开始组；已开始或已完成的组必须保持原样");
            }
            throw invalid("本次调整未命中任何未开始（PENDING）组或有效变更，请先调用 workout_get 核对最新训练进度");
        }

        var latestItems = workoutItems(workout);
        var latestSets = actualSets(latestItems);
        boolean hasOpenSets = latestItems.stream()
            .flatMap(item -> latestSets.getOrDefault(item.id, List.of()).stream())
            .anyMatch(s -> s.status == SetStatus.PENDING || s.status == SetStatus.RUNNING);
        if (!hasOpenSets) {
            closeRest(w, effectiveAt, null);
        }
        w.version++;
        w.lastEventAt = effectiveAt;
        w.receivedAt = clock.instant();
        workouts.updateById(w);
        operations.remember(user, operation, kind, input, workout, effectiveAt);
        return new PatchResult(session(user, workout), List.copyOf(skippedSets));
    }

    private Instant clampEventTime(Instant at, Instant previous) {
        Instant now = clock.instant();
        Instant effective = at == null ? now : at;
        if (previous != null && effective.isBefore(previous) && !previous.isAfter(now.plusSeconds(5))) {
            return previous;
        }
        return effective;
    }

    private void validatePlanItemBounds(PlanItemInput item) {
        if (item.exerciseId() == null || item.recordType() == null
            || item.restSeconds() < 0 || item.restSeconds() > 3600
            || item.notes() != null && item.notes().length() > 1000
            || item.sets() == null || item.sets().isEmpty() || item.sets().size() > 30) {
            throw invalid("动作参数无效：请检查 exerciseId、recordType、restSeconds（0–3600）、notes（不超过1000字）和 sets（1–30组）");
        }
        for (var target : item.sets()) {
            if (target == null) {
                throw invalid("动作组的 target 不能为空");
            }
            if (target.restSeconds() != null && (target.restSeconds() < 0 || target.restSeconds() > 3600)) {
                throw invalid("组间休息时间必须在 0 到 3600 秒之间");
            }
        }
    }

    private void updatePendingSetTarget(UUID setId, Values values, Integer restSeconds, SetType setType) {
        var update = Wrappers.lambdaUpdate(WorkoutSet.class).eq(WorkoutSet::getId, setId);
        boolean any = false;
        if (values != null) {
            var v = values(values);
            update.set(WorkoutSet::getTargetReps, v.reps())
                .set(WorkoutSet::getTargetWeight, v.weight())
                .set(WorkoutSet::getTargetDurationSeconds, v.durationSeconds())
                .set(WorkoutSet::getTargetDistanceMeters, v.distanceMeters());
            any = true;
        }
        if (restSeconds != null) {
            update.set(WorkoutSet::getRestSeconds, restSeconds);
            any = true;
        }
        if (setType != null) {
            update.set(WorkoutSet::getSetType, setType);
            any = true;
        }
        if (any) {
            workoutSets.update(null, update);
        }
    }

    private Workout ownedWorkout(UUID user, UUID id) {
        var w = workouts.selectOne(Wrappers.lambdaQuery(Workout.class).eq(Workout::getId, id).eq(Workout::getUserId, user));
        if (w == null) {
            throw missing();
        }
        return w;
    }

    private Workout currentRow(UUID user) {
        return workouts.selectOne(Wrappers.lambdaQuery(Workout.class).eq(Workout::getUserId, user)
            .in(Workout::getStatus, WorkoutStatus.IN_PROGRESS, WorkoutStatus.PAUSED));
    }

    private List<WorkoutExercise> workoutItems(UUID id) {
        return workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class).eq(WorkoutExercise::getWorkoutId, id).orderByAsc(WorkoutExercise::getPosition));
    }

    private Map<UUID, List<WorkoutSet>> actualSets(List<WorkoutExercise> items) {
        if (items.isEmpty()) {
            return Map.of();
        }
        return workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class).in(WorkoutSet::getWorkoutExerciseId, items.stream().map(e -> e.id).toList())
            .orderByAsc(WorkoutSet::getPosition)).stream().collect(Collectors.groupingBy(s -> s.workoutExerciseId));
    }

    private List<WorkoutRest> restRows(UUID id) {
        return rests.selectList(Wrappers.lambdaQuery(WorkoutRest.class).eq(WorkoutRest::getWorkoutId, id).orderByAsc(WorkoutRest::getStartedAt));
    }

    private List<WorkoutPause> pauseRows(UUID id) {
        return pauses.selectList(Wrappers.lambdaQuery(WorkoutPause.class).eq(WorkoutPause::getWorkoutId, id).orderByAsc(WorkoutPause::getStartedAt));
    }

    private Map<UUID, Map<Integer, PreviousSet>> previousByExerciseAndPosition(UUID user, UUID workoutId,
                                                                              List<WorkoutExercise> items) {
        var exerciseIds = items.stream().map(e -> e.exerciseId).distinct().toList();
        if (exerciseIds.isEmpty()) {
            return Map.of();
        }
        var result = new HashMap<UUID, Map<Integer, PreviousSet>>();
        for (var row : workoutSets.previousSets(user, workoutId, exerciseIds)) {
            result.computeIfAbsent(row.exerciseId(), unused -> new HashMap<>()).put(row.position(),
                new PreviousSet(new Values(row.reps(), row.weight(), row.durationSeconds(), row.distanceMeters()),
                    row.rpe(), row.completedAt()));
        }
        return result;
    }

    private void addWorkoutSet(WorkoutExercise e, int position, Target target) {
        var v = values(target.values());
        var s = new WorkoutSet();
        s.id = UUID.randomUUID();
        s.workoutExerciseId = e.id;
        s.position = position;
        s.status = SetStatus.PENDING;
        s.targetReps = v.reps();
        s.targetWeight = v.weight();
        s.targetDurationSeconds = v.durationSeconds();
        s.targetDistanceMeters = v.distanceMeters();
        s.restSeconds = target.restSeconds() == null ? e.restSeconds : target.restSeconds();
        s.setType = setType(target.setType());
        s.rpe = null;
        workoutSets.insert(s);
    }

    private void addQuickLoggedSet(WorkoutExercise e, int position, TrainingPlanSet planSet, Instant loggedAt) {
        var v = values(new Values(planSet.reps, planSet.weight, planSet.durationSeconds, planSet.distanceMeters));
        SetType type = setType(planSet.setType);
        var s = new WorkoutSet();
        s.id = UUID.randomUUID();
        s.workoutExerciseId = e.id;
        s.position = position;
        s.status = SetStatus.COMPLETED;
        s.targetReps = v.reps();
        s.targetWeight = v.weight();
        s.targetDurationSeconds = v.durationSeconds();
        s.targetDistanceMeters = v.distanceMeters();
        s.reps = v.reps();
        s.weight = v.weight();
        s.durationSeconds = v.durationSeconds();
        s.distanceMeters = v.distanceMeters();
        s.restSeconds = planSet.restSeconds == null ? e.restSeconds : planSet.restSeconds;
        s.setType = type;
        s.rpe = type == SetType.WARMUP ? null : planSet.rpe;
        s.startedAt = loggedAt;
        s.completedAt = loggedAt;
        workoutSets.insert(s);
    }

    private void validateWorkoutDate(LocalDate date, ZoneId zone) {
        LocalDate today = clock.instant().plusSeconds(5).atZone(zone).toLocalDate();
        if (date == null || date.isBefore(LocalDate.of(2000, 1, 1)) || date.isAfter(today)) {
            throw invalid("训练日期必须在 2000-01-01 至今天之间");
        }
    }

    private Instant computeShiftedStart(Workout w, LocalDate targetDate, ZoneId zone) {
        ZonedDateTime oldZdt = w.startedAt.atZone(zone);
        Instant candidateStart = ZonedDateTime.of(targetDate, oldZdt.toLocalTime(), zone).toInstant();
        Duration duration = (w.endedAt != null && !w.endedAt.isBefore(w.startedAt))
            ? Duration.between(w.startedAt, w.endedAt)
            : Duration.ZERO;
        Instant now = clock.instant();
        LocalDate today = now.atZone(zone).toLocalDate();
        if (targetDate.equals(today) && candidateStart.plus(duration).isAfter(now)) {
            Instant dayStart = targetDate.atStartOfDay(zone).toInstant();
            Instant clamped = now.minus(duration);
            candidateStart = clamped.isBefore(dayStart) ? dayStart : clamped;
        }
        return candidateStart;
    }

    private boolean shiftWorkoutTimestamps(Workout w, Map<UUID, List<WorkoutSet>> grouped, Instant newStartedAt) {
        Duration delta = Duration.between(w.startedAt, newStartedAt);
        if (delta.isZero()) {
            return false;
        }
        for (var list : grouped.values()) {
            for (var s : list) {
                if (s.startedAt != null || s.completedAt != null) {
                    var setUpdate = Wrappers.lambdaUpdate(WorkoutSet.class).eq(WorkoutSet::getId, s.id);
                    if (s.startedAt != null) {
                        setUpdate.set(WorkoutSet::getStartedAt, s.startedAt.plus(delta));
                    }
                    if (s.completedAt != null) {
                        setUpdate.set(WorkoutSet::getCompletedAt, s.completedAt.plus(delta));
                    }
                    workoutSets.update(null, setUpdate);
                }
            }
        }
        for (var r : restRows(w.id)) {
            var restUpdate = Wrappers.lambdaUpdate(WorkoutRest.class)
                .eq(WorkoutRest::getId, r.id)
                .set(WorkoutRest::getStartedAt, r.startedAt.plus(delta));
            if (r.endedAt != null) {
                restUpdate.set(WorkoutRest::getEndedAt, r.endedAt.plus(delta));
            }
            rests.update(null, restUpdate);
        }
        for (var p : pauseRows(w.id)) {
            var pauseUpdate = Wrappers.lambdaUpdate(WorkoutPause.class)
                .eq(WorkoutPause::getId, p.id)
                .set(WorkoutPause::getStartedAt, p.startedAt.plus(delta));
            if (p.endedAt != null) {
                pauseUpdate.set(WorkoutPause::getEndedAt, p.endedAt.plus(delta));
            }
            pauses.update(null, pauseUpdate);
        }
        w.startedAt = newStartedAt;
        if (w.endedAt != null) {
            w.endedAt = w.endedAt.plus(delta);
        }
        w.lastEventAt = w.lastEventAt == null ? newStartedAt : w.lastEventAt.plus(delta);
        return true;
    }

    private Target target(TrainingPlanSet s) {
        return new Target(new Values(s.reps, s.weight, s.durationSeconds, s.distanceMeters), s.restSeconds,
            setType(s.setType), s.rpe);
    }

    private List<Target> applyMesocycleScaling(List<TrainingPlanSet> sourceSets, TrainingMesocycleWeek week) {
        if (sourceSets.isEmpty()) {
            return List.of();
        }
        if (week == null || (week.volumeMultiplier.compareTo(BigDecimal.ONE) == 0
            && week.intensityMultiplier.compareTo(BigDecimal.ONE) == 0)) {
            return sourceSets.stream().map(this::target).toList();
        }
        double volMult = week.volumeMultiplier.doubleValue();
        double intMult = week.intensityMultiplier.doubleValue();
        var warmups = new ArrayList<TrainingPlanSet>();
        var working = new ArrayList<TrainingPlanSet>();
        for (var s : sourceSets) {
            if (setType(s.setType) == SetType.WARMUP) {
                warmups.add(s);
            } else {
                working.add(s);
            }
        }
        var result = new ArrayList<Target>();
        for (var w : warmups) {
            result.add(target(w));
        }
        if (!working.isEmpty()) {
            int targetCount = volMult == 1.0 ? working.size()
                : Math.min(30 - warmups.size(), Math.max(1, (int) Math.round(working.size() * volMult)));
            int baseCount = Math.min(working.size(), targetCount);
            for (int i = 0; i < baseCount; i++) {
                result.add(scaleTarget(working.get(i), intMult));
            }
            var tail = working.getLast();
            for (int i = baseCount; i < targetCount; i++) {
                result.add(scaleTarget(tail, intMult));
            }
        }
        return result;
    }

    private Target scaleTarget(TrainingPlanSet s, double intensityMultiplier) {
        BigDecimal scaledWeight = s.weight;
        if (scaledWeight != null && scaledWeight.signum() > 0 && intensityMultiplier != 1.0) {
            double raw = scaledWeight.doubleValue() * intensityMultiplier;
            double rounded = Math.max(0.5, Math.round(raw * 2.0) / 2.0);
            scaledWeight = BigDecimal.valueOf(rounded).setScale(1, RoundingMode.HALF_UP);
        }
        return new Target(new Values(s.reps, scaledWeight, s.durationSeconds, s.distanceMeters),
            s.restSeconds, setType(s.setType), s.rpe);
    }

    private void closePause(Workout w, Instant at) {
        for (var p : pauseRows(w.id)) {
            if (p.endedAt == null) {
                p.endedAt = at;
                pauses.updateById(p);
            }
        }
    }

    private void closeRest(Workout w, Instant at, UUID next) {
        for (var r : restRows(w.id)) {
            if (r.endedAt == null) {
                r.endedAt = at;
                r.beforeSetId = next;
                r.actualSeconds = activeSeconds(r.startedAt, at, pauseRows(w.id).stream().map(p -> new Pause(p.id, p.startedAt, p.endedAt)).toList());
                rests.updateById(r);
            }
        }
    }
}
