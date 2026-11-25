package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.TrainingModels.*;
import io.github.dayz316.ji.training.internal.entity.*;
import io.github.dayz316.ji.training.internal.mapper.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.internal.service.TrainingRules.*;

@Service
public class TrainingWeeklyScheduleService {
    private static final String SAVE_KIND = "SAVE_WEEKLY_SCHEDULE";
    private static final String DELETE_KIND = "DELETE_WEEKLY_SCHEDULE";
    private static final String APPLY_KIND = "APPLY_WEEKLY_PLAN";

    private final TrainingWeeklyScheduleMapper schedules;
    private final TrainingWeeklyScheduleDayMapper scheduleDays;
    private final TrainingPlanMapper plans;
    private final TrainingPlanExerciseMapper planExercises;
    private final TrainingPlanSetMapper planSets;
    private final WorkoutMapper workouts;
    private final TrainingPlanService planService;
    private final TrainingMesocycleService mesocycles;
    private final TrainingOperations operations;
    private final TrainingExerciseSupport exercises;
    private final JsonMapper json;
    private final Clock clock;

    public TrainingWeeklyScheduleService(TrainingWeeklyScheduleMapper schedules,
                                         TrainingWeeklyScheduleDayMapper scheduleDays,
                                         TrainingPlanMapper plans,
                                         TrainingPlanExerciseMapper planExercises,
                                         TrainingPlanSetMapper planSets,
                                         WorkoutMapper workouts,
                                         TrainingPlanService planService,
                                         TrainingMesocycleService mesocycles,
                                         TrainingOperations operations,
                                         TrainingExerciseSupport exercises,
                                         JsonMapper json,
                                         Clock clock) {
        this.schedules = schedules;
        this.scheduleDays = scheduleDays;
        this.plans = plans;
        this.planExercises = planExercises;
        this.planSets = planSets;
        this.workouts = workouts;
        this.planService = planService;
        this.mesocycles = mesocycles;
        this.operations = operations;
        this.exercises = exercises;
        this.json = json;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public WeeklyScheduleView get(UUID user, String timeZone) {
        ZoneId zone = timeZone(timeZone == null || timeZone.isBlank() ? "UTC" : timeZone);
        LocalDate today = clock.instant().atZone(zone).toLocalDate();
        int todayDow = today.getDayOfWeek().getValue();
        LocalDate weekStart = today.with(DayOfWeek.MONDAY);
        Instant startInstant = weekStart.atStartOfDay(zone).toInstant();
        Instant endInstant = weekStart.plusDays(7).atStartOfDay(zone).toInstant();

        var weekWorkouts = workouts.selectList(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getUserId, user)
            .in(Workout::getStatus, WorkoutStatus.COMPLETED, WorkoutStatus.ENDED_EARLY)
            .ge(Workout::getStartedAt, startInstant)
            .lt(Workout::getStartedAt, endInstant)
            .orderByAsc(Workout::getStartedAt)
            .orderByAsc(Workout::getId));
        var workoutByDow = new HashMap<Integer, Workout>();
        for (var w : weekWorkouts) {
            int dow = w.startedAt.atZone(zone).toLocalDate().getDayOfWeek().getValue();
            workoutByDow.put(dow, w);
        }

        var activeMesocycle = mesocycles.active(user, zone.getId());
        var schedule = schedules.selectOne(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
            .eq(TrainingWeeklySchedule::getUserId, user));
        if (schedule == null) {
            var emptyDays = new ArrayList<WeeklyScheduleDayView>(7);
            for (int dow = 1; dow <= 7; dow++) {
                var w = workoutByDow.get(dow);
                emptyDays.add(new WeeklyScheduleDayView(dow, ScheduleDayType.REST, null, null, null, null,
                    List.of(), false, "", "", dow == todayDow, w != null, w == null ? null : w.id, w == null ? null : w.name));
            }
            return new WeeklyScheduleView(false, null, "", "", 0L, null, zone.getId(), weekStart.toString(),
                todayDow, 0, 0, weekWorkouts.size(), List.copyOf(emptyDays), List.of(), activeMesocycle);
        }

        var dayRows = scheduleDays.selectList(Wrappers.lambdaQuery(TrainingWeeklyScheduleDay.class)
            .eq(TrainingWeeklyScheduleDay::getScheduleId, schedule.id)
            .orderByAsc(TrainingWeeklyScheduleDay::getDayOfWeek));
        var dayByDow = dayRows.stream().collect(Collectors.toMap(d -> d.dayOfWeek, Function.identity(), (a, b) -> a));

        var referencedPlanIds = dayRows.stream()
            .map(d -> d.planId)
            .filter(Objects::nonNull)
            .distinct()
            .toList();
        var plansById = referencedPlanIds.isEmpty() ? Map.<UUID, TrainingPlan>of()
            : plans.selectByIds(referencedPlanIds).stream()
                .filter(p -> user.equals(p.userId))
                .collect(Collectors.toMap(p -> p.id, Function.identity()));
        var allPlanItems = referencedPlanIds.isEmpty() ? List.<TrainingPlanExercise>of()
            : planExercises.selectList(Wrappers.lambdaQuery(TrainingPlanExercise.class)
                .in(TrainingPlanExercise::getPlanId, referencedPlanIds)
                .orderByAsc(TrainingPlanExercise::getPosition));
        var itemsByPlan = allPlanItems.stream().collect(Collectors.groupingBy(e -> e.planId));
        var setsByPlanExercise = loadPlanSets(allPlanItems);

        int plannedTrainingDays = 0;
        int completedTrainingDays = 0;
        var days = new ArrayList<WeeklyScheduleDayView>(7);
        var muscleVolumeCounts = new LinkedHashMap<Muscle, Integer>();
        for (int dow = 1; dow <= 7; dow++) {
            var row = dayByDow.get(dow);
            ScheduleDayType dayType = row == null ? ScheduleDayType.REST : row.dayType;
            String label = row == null ? "" : Objects.toString(row.label, "");
            String notes = row == null ? "" : Objects.toString(row.notes, "");
            var w = workoutByDow.get(dow);
            boolean completed = w != null;

            if (dayType == ScheduleDayType.TRAINING) {
                plannedTrainingDays++;
                if (completed) {
                    completedTrainingDays++;
                }
                TrainingPlan plan = row != null && row.planId != null ? plansById.get(row.planId) : null;
                if (plan == null) {
                    days.add(new WeeklyScheduleDayView(dow, ScheduleDayType.TRAINING, null, null, null, null,
                        List.of(), true, label, notes, dow == todayDow, completed,
                        w == null ? null : w.id, w == null ? null : w.name));
                } else {
                    var items = itemsByPlan.getOrDefault(plan.id, List.of());
                    var targetMuscles = extractPrimaryMuscles(items);
                    for (var item : items) {
                        int workingSets = (int) setsByPlanExercise.getOrDefault(item.id, List.of()).stream()
                            .filter(s -> setType(s.setType) != SetType.WARMUP)
                            .count();
                        if (workingSets > 0) {
                            for (var muscle : safeSnapshot(item.snapshot).primaryMuscles()) {
                                muscleVolumeCounts.merge(muscle, workingSets, Integer::sum);
                            }
                        }
                    }
                    days.add(new WeeklyScheduleDayView(dow, ScheduleDayType.TRAINING, plan.id, plan.name, plan.version,
                        items.size(), targetMuscles, false, label, notes, dow == todayDow, completed,
                        w == null ? null : w.id, w == null ? null : w.name));
                }
            } else {
                days.add(new WeeklyScheduleDayView(dow, ScheduleDayType.REST, null, null, null, null,
                    List.of(), false, label, notes, dow == todayDow, completed,
                    w == null ? null : w.id, w == null ? null : w.name));
            }
        }

        var plannedMuscleVolumes = muscleVolumeCounts.entrySet().stream()
            .map(e -> {
                int count = e.getValue();
                VolumeZone zoneEnum = count < 10 ? VolumeZone.UNDER : (count > 20 ? VolumeZone.HIGH : VolumeZone.OPTIMAL);
                return new MuscleVolumeSummary(e.getKey(), count, zoneEnum, 10, 20);
            })
            .sorted(Comparator.comparingInt(MuscleVolumeSummary::effectiveSets).reversed()
                .thenComparing(m -> m.muscle().name()))
            .toList();

        return new WeeklyScheduleView(true, schedule.id, schedule.name, schedule.notes, schedule.version,
            schedule.updatedAt, zone.getId(), weekStart.toString(), todayDow,
            plannedTrainingDays, completedTrainingDays, weekWorkouts.size(), List.copyOf(days),
            plannedMuscleVolumes, activeMesocycle);
    }

    @Transactional
    public WeeklyScheduleView save(UUID user, WeeklyScheduleInput input) {
        operations.lockUser(user);
        var replay = operations.replay(user, input.operationId(), SAVE_KIND, input);
        if (replay != null) {
            return get(user, "UTC");
        }
        operations.eventTime(input.occurredAt(), null);

        String cleanName = input.name() == null ? "" : input.name().strip();
        if (cleanName.isEmpty()) {
            throw invalid();
        }
        var sortedDays = normalizeAndValidateDays(input.days());
        var referencedPlanIds = sortedDays.stream()
            .filter(d -> d.dayType() == ScheduleDayType.TRAINING)
            .map(ScheduleDayInput::planId)
            .distinct()
            .toList();
        if (!referencedPlanIds.isEmpty()) {
            var owned = plans.selectByIds(referencedPlanIds).stream()
                .filter(p -> user.equals(p.userId))
                .map(p -> p.id)
                .collect(Collectors.toSet());
            if (owned.size() != referencedPlanIds.size()) {
                throw missing();
            }
        }

        var existing = schedules.selectOne(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
            .eq(TrainingWeeklySchedule::getUserId, user));
        long expectedVersion = existing == null ? 0L : existing.version;
        operations.version(expectedVersion, input.version());

        var schedule = upsertSchedule(user, existing, cleanName, clean(input.notes()), sortedDays);
        operations.remember(user, input.operationId(), SAVE_KIND, input, schedule.id, input.occurredAt());
        return get(user, "UTC");
    }

    @Transactional
    public void delete(UUID user, Mutation input) {
        operations.lockUser(user);
        if (operations.replay(user, input.operationId(), DELETE_KIND, input) != null) {
            return;
        }
        operations.eventTime(input.occurredAt(), null);
        var existing = schedules.selectOne(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
            .eq(TrainingWeeklySchedule::getUserId, user));
        if (existing == null) {
            throw missing();
        }
        operations.version(existing.version, input.version());
        schedules.deleteById(existing.id);
        operations.remember(user, input.operationId(), DELETE_KIND, input, existing.id, input.occurredAt());
    }

    @Transactional(readOnly = true)
    public WeeklyPlanPreview previewWeeklyPlan(UUID user, WeeklyPlanDraft draft) {
        var existing = schedules.selectOne(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
            .eq(TrainingWeeklySchedule::getUserId, user));
        long currentVersion = existing == null ? 0L : existing.version;
        operations.version(currentVersion, draft.scheduleVersion());

        var validated = validateWeeklyDraft(user, draft);
        var newPlanPreviews = new LinkedHashMap<String, WeeklyTemplatePreview>();
        var planDetailByKey = new LinkedHashMap<String, Plan>();

        for (var newPlan : draft.newPlans()) {
            String key = newPlan.key().strip();
            var preview = planService.previewPlan(user, newPlan.draft());
            planDetailByKey.put(key, preview);
            var exercisePreviews = preview.exercises().stream()
                .map(item -> new WeeklyTemplateExercisePreview(
                    item.exerciseId(),
                    item.name(),
                    item.recordType(),
                    item.restSeconds(),
                    item.notes(),
                    item.snapshot() == null ? List.of() : item.snapshot().primaryMuscles(),
                    item.sets()))
                .toList();
            newPlanPreviews.put(key, new WeeklyTemplatePreview(key, preview.name(), preview.notes(), exercisePreviews));
        }

        var existingPlansById = validated.existingPlans();
        var existingItemsByPlan = existingPlansById.isEmpty() ? Map.<UUID, List<TrainingPlanExercise>>of()
            : planExercises.selectList(Wrappers.lambdaQuery(TrainingPlanExercise.class)
                    .in(TrainingPlanExercise::getPlanId, existingPlansById.keySet())
                    .orderByAsc(TrainingPlanExercise::getPosition))
                .stream()
                .collect(Collectors.groupingBy(e -> e.planId));
        var existingSetsByExercise = existingItemsByPlan.isEmpty() ? Map.<UUID, List<TrainingPlanSet>>of()
            : loadPlanSets(existingItemsByPlan.values().stream().flatMap(List::stream).toList());

        var primaryCounts = new EnumMap<Muscle, Integer>(Muscle.class);
        var secondaryCounts = new EnumMap<Muscle, Integer>(Muscle.class);
        var dayPreviews = new ArrayList<WeeklyScheduleDayPreview>(7);
        int plannedTrainingDays = 0;
        int restDays = 0;
        var reusedIds = new LinkedHashSet<UUID>();

        for (var day : validated.sortedDays()) {
            String label = clean(day.label());
            String notes = clean(day.notes());
            if (day.dayType() == ScheduleDayType.REST) {
                restDays++;
                dayPreviews.add(new WeeklyScheduleDayPreview(day.dayOfWeek(), ScheduleDayType.REST, "REST",
                    null, null, null, 0, 0, List.of(), label, notes));
                continue;
            }
            plannedTrainingDays++;
            if (day.planKey() != null && !day.planKey().isBlank()) {
                String key = day.planKey().strip();
                var plan = planDetailByKey.get(key);
                var muscles = new LinkedHashSet<Muscle>();
                int totalSets = 0;
                for (var ex : plan.exercises()) {
                    if (ex.snapshot() != null) {
                        muscles.addAll(ex.snapshot().primaryMuscles());
                    }
                    for (var s : ex.sets()) {
                        totalSets++;
                        if (setType(s.setType()) != SetType.WARMUP && ex.snapshot() != null) {
                            accumulateMuscles(ex.snapshot().primaryMuscles(), ex.snapshot().secondaryMuscles(),
                                primaryCounts, secondaryCounts);
                        }
                    }
                }
                dayPreviews.add(new WeeklyScheduleDayPreview(day.dayOfWeek(), ScheduleDayType.TRAINING, "NEW",
                    key, null, plan.name(), plan.exercises().size(), totalSets, List.copyOf(muscles), label, notes));
            } else {
                var plan = existingPlansById.get(day.existingPlanId());
                reusedIds.add(plan.id);
                var items = existingItemsByPlan.getOrDefault(plan.id, List.of());
                var muscles = new LinkedHashSet<Muscle>();
                int totalSets = 0;
                for (var item : items) {
                    var snap = safeSnapshot(item.snapshot);
                    muscles.addAll(snap.primaryMuscles());
                    for (var s : existingSetsByExercise.getOrDefault(item.id, List.of())) {
                        totalSets++;
                        if (setType(s.setType) != SetType.WARMUP) {
                            accumulateMuscles(snap.primaryMuscles(), snap.secondaryMuscles(), primaryCounts, secondaryCounts);
                        }
                    }
                }
                dayPreviews.add(new WeeklyScheduleDayPreview(day.dayOfWeek(), ScheduleDayType.TRAINING, "EXISTING",
                    null, plan.id, plan.name, items.size(), totalSets, List.copyOf(muscles), label, notes));
            }
        }

        return new WeeklyPlanPreview(
            draft.name().strip(),
            clean(draft.notes()),
            plannedTrainingDays,
            restDays,
            newPlanPreviews.size(),
            reusedIds.size(),
            List.copyOf(newPlanPreviews.values()),
            List.copyOf(dayPreviews),
            toMuscleSetCounts(primaryCounts, secondaryCounts));
    }

    @Transactional
    public WeeklyPlanApplyResult applyWeeklyPlan(UUID user, WeeklyPlanApplyInput input) {
        operations.lockUser(user);
        var replay = operations.replay(user, input.operationId(), APPLY_KIND, input);
        if (replay != null) {
            var current = get(user, "UTC");
            return new WeeklyPlanApplyResult(current.id(), current, List.of());
        }
        operations.eventTime(input.occurredAt(), null);

        var draft = input.draft();
        var existingSchedule = schedules.selectOne(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
            .eq(TrainingWeeklySchedule::getUserId, user));
        long currentVersion = existingSchedule == null ? 0L : existingSchedule.version;
        operations.version(currentVersion, draft.scheduleVersion());

        var validated = validateWeeklyDraft(user, draft);

        // Lock all referenced exercises in deterministic UUID order before creating any plan.
        var allExerciseIds = draft.newPlans().stream()
            .flatMap(np -> np.draft().exercises().stream())
            .map(PlanItemInput::exerciseId)
            .distinct()
            .sorted()
            .toList();
        if (!allExerciseIds.isEmpty()) {
            exercises.lockExercises(allExerciseIds);
        }

        var createdByKey = new LinkedHashMap<String, TrainingPlan>();
        var createdSummaries = new ArrayList<PlanSummary>();
        for (var newPlan : draft.newPlans()) {
            String key = newPlan.key().strip();
            var d = newPlan.draft();
            var resolved = new ArrayList<Detail>(d.exercises().size());
            for (var item : d.exercises()) {
                exercises.requireActive(user, item.exerciseId(), item.recordType());
                resolved.add(exercises.resolve(user, item, null));
            }
            var inserted = planService.insertPlanWithinTransaction(user, d.name(), d.notes(), d.exercises(), resolved);
            createdByKey.put(key, inserted);
            createdSummaries.add(new PlanSummary(inserted.id, inserted.name, inserted.notes, inserted.version,
                inserted.updatedAt, d.exercises().size()));
        }

        var resolvedDays = new ArrayList<ScheduleDayInput>(7);
        for (var day : validated.sortedDays()) {
            if (day.dayType() == ScheduleDayType.REST) {
                resolvedDays.add(new ScheduleDayInput(day.dayOfWeek(), ScheduleDayType.REST, null,
                    clean(day.label()), clean(day.notes())));
            } else {
                UUID planId = day.planKey() != null && !day.planKey().isBlank()
                    ? createdByKey.get(day.planKey().strip()).id
                    : day.existingPlanId();
                resolvedDays.add(new ScheduleDayInput(day.dayOfWeek(), ScheduleDayType.TRAINING, planId,
                    clean(day.label()), clean(day.notes())));
            }
        }

        var savedSchedule = upsertSchedule(user, existingSchedule, draft.name().strip(), clean(draft.notes()), resolvedDays);
        operations.remember(user, input.operationId(), APPLY_KIND, input, savedSchedule.id, input.occurredAt());
        return new WeeklyPlanApplyResult(savedSchedule.id, get(user, "UTC"), List.copyOf(createdSummaries));
    }

    private TrainingWeeklySchedule upsertSchedule(UUID user, TrainingWeeklySchedule existing, String name, String notes,
                                                List<ScheduleDayInput> sortedDays) {
        Instant now = clock.instant();
        TrainingWeeklySchedule schedule;
        if (existing == null) {
            schedule = new TrainingWeeklySchedule();
            schedule.id = UUID.randomUUID();
            schedule.userId = user;
            schedule.name = name;
            schedule.notes = notes;
            schedule.version = 1L;
            schedule.createdAt = now;
            schedule.updatedAt = now;
            schedules.insert(schedule);
        } else {
            schedule = existing;
            schedule.name = name;
            schedule.notes = notes;
            schedule.version = existing.version + 1;
            schedule.updatedAt = now;
            schedules.updateById(schedule);
        }

        scheduleDays.delete(Wrappers.lambdaQuery(TrainingWeeklyScheduleDay.class)
            .eq(TrainingWeeklyScheduleDay::getScheduleId, schedule.id));
        for (var day : sortedDays) {
            var row = new TrainingWeeklyScheduleDay();
            row.id = UUID.randomUUID();
            row.scheduleId = schedule.id;
            row.dayOfWeek = day.dayOfWeek();
            row.dayType = day.dayType();
            row.planId = day.dayType() == ScheduleDayType.TRAINING ? day.planId() : null;
            row.label = clean(day.label());
            row.notes = clean(day.notes());
            scheduleDays.insert(row);
        }
        return schedule;
    }

    private List<ScheduleDayInput> normalizeAndValidateDays(List<ScheduleDayInput> days) {
        if (days == null || days.size() != 7) {
            throw invalid();
        }
        var seen = new boolean[8];
        int trainingCount = 0;
        var sorted = new ArrayList<ScheduleDayInput>(7);
        for (var day : days) {
            int dow = day.dayOfWeek();
            if (dow < 1 || dow > 7 || seen[dow]) {
                throw invalid();
            }
            seen[dow] = true;
            if (day.dayType() == ScheduleDayType.REST) {
                if (day.planId() != null) {
                    throw invalid();
                }
            } else {
                trainingCount++;
                if (day.planId() == null) {
                    throw invalid();
                }
            }
            sorted.add(day);
        }
        if (trainingCount == 0) {
            throw invalid();
        }
        sorted.sort(Comparator.comparingInt(ScheduleDayInput::dayOfWeek));
        return sorted;
    }

    private ValidatedWeeklyDraft validateWeeklyDraft(UUID user, WeeklyPlanDraft draft) {
        if (draft == null || draft.name() == null || draft.name().isBlank() || draft.days() == null || draft.days().size() != 7) {
            throw invalid();
        }
        long existingCount = planService.planCount(user);
        if (existingCount + draft.newPlans().size() > 10) {
            throw conflict("TRAINING_PLAN_LIMIT", "problem.trainingPlanLimit");
        }

        var definedKeys = new HashSet<String>();
        for (var np : draft.newPlans()) {
            String key = np.key() == null ? "" : np.key().strip();
            if (key.isEmpty() || !definedKeys.add(key)) {
                throw invalid();
            }
        }

        var seenDow = new boolean[8];
        var usedKeys = new HashSet<String>();
        var existingPlanIds = new LinkedHashSet<UUID>();
        int trainingCount = 0;
        var sorted = new ArrayList<WeeklyDayDraft>(draft.days());
        sorted.sort(Comparator.comparingInt(WeeklyDayDraft::dayOfWeek));

        for (var day : sorted) {
            int dow = day.dayOfWeek();
            if (dow < 1 || dow > 7 || seenDow[dow]) {
                throw invalid();
            }
            seenDow[dow] = true;
            boolean hasKey = day.planKey() != null && !day.planKey().isBlank();
            boolean hasExisting = day.existingPlanId() != null;
            if (day.dayType() == ScheduleDayType.REST) {
                if (hasKey || hasExisting) {
                    throw invalid();
                }
                continue;
            }
            trainingCount++;
            if (hasKey == hasExisting) {
                throw invalid();
            }
            if (hasKey) {
                String key = day.planKey().strip();
                if (!definedKeys.contains(key)) {
                    throw invalid();
                }
                usedKeys.add(key);
            } else {
                existingPlanIds.add(day.existingPlanId());
            }
        }

        if (trainingCount == 0 || !usedKeys.equals(definedKeys)) {
            throw invalid();
        }

        var ownedExisting = new LinkedHashMap<UUID, TrainingPlan>();
        if (!existingPlanIds.isEmpty()) {
            var found = plans.selectByIds(existingPlanIds).stream()
                .filter(p -> user.equals(p.userId))
                .collect(Collectors.toMap(p -> p.id, Function.identity()));
            if (found.size() != existingPlanIds.size()) {
                throw missing();
            }
            var counts = planExercises.counts(List.copyOf(existingPlanIds)).stream()
                .collect(Collectors.toMap(TrainingPlanExerciseMapper.PlanExerciseCount::planId,
                    TrainingPlanExerciseMapper.PlanExerciseCount::exerciseCount));
            for (var id : existingPlanIds) {
                if (counts.getOrDefault(id, 0L) <= 0L) {
                    throw conflict("TRAINING_EMPTY_PLAN", "problem.trainingEmptyPlan");
                }
                ownedExisting.put(id, found.get(id));
            }
        }
        return new ValidatedWeeklyDraft(List.copyOf(sorted), Map.copyOf(ownedExisting));
    }

    private Map<UUID, List<TrainingPlanSet>> loadPlanSets(List<TrainingPlanExercise> items) {
        if (items.isEmpty()) {
            return Map.of();
        }
        return planSets.selectList(Wrappers.lambdaQuery(TrainingPlanSet.class)
                .in(TrainingPlanSet::getPlanExerciseId, items.stream().map(e -> e.id).toList())
                .orderByAsc(TrainingPlanSet::getPosition))
            .stream()
            .collect(Collectors.groupingBy(s -> s.planExerciseId));
    }

    private List<Muscle> extractPrimaryMuscles(List<TrainingPlanExercise> items) {
        var muscles = new LinkedHashSet<Muscle>();
        for (var item : items) {
            muscles.addAll(safeSnapshot(item.snapshot).primaryMuscles());
        }
        return List.copyOf(muscles);
    }

    private SnapshotMuscles safeSnapshot(String raw) {
        if (raw == null || raw.isBlank()) {
            return SnapshotMuscles.EMPTY;
        }
        JsonNode root = json.readTree(raw);
        if (root == null || !root.isObject()) {
            return SnapshotMuscles.EMPTY;
        }
        return new SnapshotMuscles(readMuscles(root.get("primaryMuscles")), readMuscles(root.get("secondaryMuscles")));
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

    private static void accumulateMuscles(List<Muscle> primary, List<Muscle> secondary,
                                          Map<Muscle, Integer> primaryCounts,
                                          Map<Muscle, Integer> secondaryCounts) {
        for (var m : primary) {
            primaryCounts.merge(m, 1, Integer::sum);
        }
        for (var m : secondary) {
            secondaryCounts.merge(m, 1, Integer::sum);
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

    private record SnapshotMuscles(List<Muscle> primaryMuscles, List<Muscle> secondaryMuscles) {
        static final SnapshotMuscles EMPTY = new SnapshotMuscles(List.of(), List.of());
    }

    private record ValidatedWeeklyDraft(List<WeeklyDayDraft> sortedDays, Map<UUID, TrainingPlan> existingPlans) {
    }
}
