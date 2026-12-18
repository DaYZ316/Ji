package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.AccountDataExporter;
import io.github.dayz316.ji.identity.api.AccountDataPurger;
import io.github.dayz316.ji.training.internal.entity.ExerciseFavorite;
import io.github.dayz316.ji.training.internal.entity.ExerciseIdentity;
import io.github.dayz316.ji.training.internal.entity.PersonalExercise;
import io.github.dayz316.ji.training.internal.entity.PersonalExerciseAlias;
import io.github.dayz316.ji.training.internal.entity.PersonalExerciseEquipment;
import io.github.dayz316.ji.training.internal.entity.PersonalExerciseMuscle;
import io.github.dayz316.ji.training.internal.entity.TrainingMesocycle;
import io.github.dayz316.ji.training.internal.entity.TrainingMesocycleWeek;
import io.github.dayz316.ji.training.internal.entity.TrainingOperation;
import io.github.dayz316.ji.training.internal.entity.TrainingPlan;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanExercise;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanSet;
import io.github.dayz316.ji.training.internal.entity.TrainingPreference;
import io.github.dayz316.ji.training.internal.entity.TrainingWeeklyProgression;
import io.github.dayz316.ji.training.internal.entity.TrainingWeeklySchedule;
import io.github.dayz316.ji.training.internal.entity.TrainingWeeklyScheduleDay;
import io.github.dayz316.ji.training.internal.entity.Workout;
import io.github.dayz316.ji.training.internal.entity.WorkoutExercise;
import io.github.dayz316.ji.training.internal.entity.WorkoutPause;
import io.github.dayz316.ji.training.internal.entity.WorkoutRest;
import io.github.dayz316.ji.training.internal.entity.WorkoutSet;
import io.github.dayz316.ji.training.internal.mapper.ExerciseFavoriteMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseIdentityMapper;
import io.github.dayz316.ji.training.internal.mapper.PersonalExerciseAliasMapper;
import io.github.dayz316.ji.training.internal.mapper.PersonalExerciseEquipmentMapper;
import io.github.dayz316.ji.training.internal.mapper.PersonalExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.PersonalExerciseMuscleMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingMesocycleMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingMesocycleWeekMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingOperationMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPlanSetMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingPreferenceMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingWeeklyProgressionMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingWeeklyScheduleDayMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingWeeklyScheduleMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutPauseMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutRestMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Exports training plans, workouts, schedules, preferences, and personal exercises, and purges all
 * training data owned by a user during account deletion.
 */
@Component
public class TrainingAccountDataContributor implements AccountDataExporter, AccountDataPurger {
    private static final int ORIGIN_CUSTOM = 1;

    private final TrainingPreferenceMapper preferences;
    private final TrainingWeeklyScheduleMapper schedules;
    private final TrainingWeeklyScheduleDayMapper scheduleDays;
    private final TrainingMesocycleMapper mesocycles;
    private final TrainingMesocycleWeekMapper mesocycleWeeks;
    private final TrainingWeeklyProgressionMapper progressions;
    private final TrainingPlanMapper plans;
    private final TrainingPlanExerciseMapper planExercises;
    private final TrainingPlanSetMapper planSets;
    private final WorkoutMapper workouts;
    private final WorkoutExerciseMapper workoutExercises;
    private final WorkoutSetMapper workoutSets;
    private final WorkoutRestMapper workoutRests;
    private final WorkoutPauseMapper workoutPauses;
    private final TrainingOperationMapper operations;
    private final ExerciseFavoriteMapper favorites;
    private final PersonalExerciseMapper personalExercises;
    private final PersonalExerciseAliasMapper personalAliases;
    private final PersonalExerciseMuscleMapper personalMuscles;
    private final PersonalExerciseEquipmentMapper personalEquipments;
    private final ExerciseIdentityMapper identities;

    public TrainingAccountDataContributor(TrainingPreferenceMapper preferences,
                                          TrainingWeeklyScheduleMapper schedules,
                                          TrainingWeeklyScheduleDayMapper scheduleDays,
                                          TrainingMesocycleMapper mesocycles,
                                          TrainingMesocycleWeekMapper mesocycleWeeks,
                                          TrainingWeeklyProgressionMapper progressions,
                                          TrainingPlanMapper plans,
                                          TrainingPlanExerciseMapper planExercises,
                                          TrainingPlanSetMapper planSets,
                                          WorkoutMapper workouts,
                                          WorkoutExerciseMapper workoutExercises,
                                          WorkoutSetMapper workoutSets,
                                          WorkoutRestMapper workoutRests,
                                          WorkoutPauseMapper workoutPauses,
                                          TrainingOperationMapper operations,
                                          ExerciseFavoriteMapper favorites,
                                          PersonalExerciseMapper personalExercises,
                                          PersonalExerciseAliasMapper personalAliases,
                                          PersonalExerciseMuscleMapper personalMuscles,
                                          PersonalExerciseEquipmentMapper personalEquipments,
                                          ExerciseIdentityMapper identities) {
        this.preferences = preferences;
        this.schedules = schedules;
        this.scheduleDays = scheduleDays;
        this.mesocycles = mesocycles;
        this.mesocycleWeeks = mesocycleWeeks;
        this.progressions = progressions;
        this.plans = plans;
        this.planExercises = planExercises;
        this.planSets = planSets;
        this.workouts = workouts;
        this.workoutExercises = workoutExercises;
        this.workoutSets = workoutSets;
        this.workoutRests = workoutRests;
        this.workoutPauses = workoutPauses;
        this.operations = operations;
        this.favorites = favorites;
        this.personalExercises = personalExercises;
        this.personalAliases = personalAliases;
        this.personalMuscles = personalMuscles;
        this.personalEquipments = personalEquipments;
        this.identities = identities;
    }

    @Override
    public String section() {
        return "training";
    }

    @Override
    public int order() {
        return 300;
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportData(UUID userId) {
        var result = new LinkedHashMap<String, Object>();
        TrainingPreference pref = preferences.selectById(userId);
        result.put("preferences", pref == null ? null : exportPreference(pref));
        result.put("weeklySchedule", exportWeeklySchedule(userId));
        result.put("mesocycles", exportMesocycles(userId));
        result.put("weeklyProgressions", exportProgressions(userId));
        result.put("plans", exportPlans(userId));
        result.put("workouts", exportWorkouts(userId));
        result.put("personalExercises", exportPersonalExercises(userId));
        result.put("favoriteExerciseIds", favorites.selectList(
                Wrappers.lambdaQuery(ExerciseFavorite.class)
                    .eq(ExerciseFavorite::getUserId, userId)
                    .orderByAsc(ExerciseFavorite::getCreatedAt))
            .stream()
            .map(ExerciseFavorite::getExerciseId)
            .toList());
        return result;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void purgeUserData(UUID userId) {
        progressions.delete(Wrappers.lambdaQuery(TrainingWeeklyProgression.class)
            .eq(TrainingWeeklyProgression::getUserId, userId));
        mesocycles.delete(Wrappers.lambdaQuery(TrainingMesocycle.class)
            .eq(TrainingMesocycle::getUserId, userId));
        schedules.delete(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
            .eq(TrainingWeeklySchedule::getUserId, userId));
        workouts.delete(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getUserId, userId));
        plans.delete(Wrappers.lambdaQuery(TrainingPlan.class)
            .eq(TrainingPlan::getUserId, userId));
        preferences.delete(Wrappers.lambdaQuery(TrainingPreference.class)
            .eq(TrainingPreference::getUserId, userId));
        operations.delete(Wrappers.lambdaQuery(TrainingOperation.class)
            .eq(TrainingOperation::getUserId, userId));
        favorites.delete(Wrappers.lambdaQuery(ExerciseFavorite.class)
            .eq(ExerciseFavorite::getUserId, userId));
        personalExercises.delete(Wrappers.lambdaQuery(PersonalExercise.class)
            .eq(PersonalExercise::getOwnerId, userId));
        identities.delete(new QueryWrapper<ExerciseIdentity>()
            .eq("owner_id", userId)
            .eq("origin", ORIGIN_CUSTOM));
    }

    private static Map<String, Object> exportPreference(TrainingPreference pref) {
        var row = new LinkedHashMap<String, Object>();
        row.put("soundEnabled", pref.soundEnabled);
        row.put("soundPreset", pref.soundPreset);
        row.put("soundVolume", pref.soundVolume);
        row.put("restEndEnabled", pref.restEndEnabled);
        row.put("countdownEnabled", pref.countdownEnabled);
        row.put("setCompleteEnabled", pref.setCompleteEnabled);
        row.put("workoutCompleteEnabled", pref.workoutCompleteEnabled);
        row.put("vibrationEnabled", pref.vibrationEnabled);
        row.put("restAlertMode", pref.restAlertMode);
        row.put("restAlertDurationSeconds", pref.restAlertDurationSeconds);
        row.put("updatedAt", pref.updatedAt);
        return row;
    }

    private Map<String, Object> exportWeeklySchedule(UUID userId) {
        TrainingWeeklySchedule schedule = schedules.selectOne(
            Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
                .eq(TrainingWeeklySchedule::getUserId, userId));
        if (schedule == null) {
            return null;
        }
        List<TrainingWeeklyScheduleDay> days = scheduleDays.selectList(
            Wrappers.lambdaQuery(TrainingWeeklyScheduleDay.class)
                .eq(TrainingWeeklyScheduleDay::getScheduleId, schedule.id)
                .orderByAsc(TrainingWeeklyScheduleDay::getDayOfWeek));
        var row = new LinkedHashMap<String, Object>();
        row.put("id", schedule.id);
        row.put("name", schedule.name);
        row.put("notes", schedule.notes);
        row.put("createdAt", schedule.createdAt);
        row.put("updatedAt", schedule.updatedAt);
        row.put("days", days.stream().map(d -> {
            var day = new LinkedHashMap<String, Object>();
            day.put("dayOfWeek", d.dayOfWeek);
            day.put("dayType", d.dayType);
            day.put("planId", d.planId);
            day.put("label", d.label);
            day.put("notes", d.notes);
            return day;
        }).toList());
        return row;
    }

    private List<Map<String, Object>> exportMesocycles(UUID userId) {
        List<TrainingMesocycle> list = mesocycles.selectList(
            Wrappers.lambdaQuery(TrainingMesocycle.class)
                .eq(TrainingMesocycle::getUserId, userId)
                .orderByAsc(TrainingMesocycle::getCreatedAt, TrainingMesocycle::getId));
        if (list.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = list.stream().map(TrainingMesocycle::getId).toList();
        Map<UUID, List<Map<String, Object>>> weeksById = new LinkedHashMap<>();
        for (TrainingMesocycleWeek week : mesocycleWeeks.selectList(
            Wrappers.lambdaQuery(TrainingMesocycleWeek.class)
                .in(TrainingMesocycleWeek::getMesocycleId, ids)
                .orderByAsc(TrainingMesocycleWeek::getWeekNumber))) {
            var w = new LinkedHashMap<String, Object>();
            w.put("weekNumber", week.weekNumber);
            w.put("phase", week.phase);
            w.put("targetRir", week.targetRir);
            w.put("volumeMultiplier", week.volumeMultiplier);
            w.put("intensityMultiplier", week.intensityMultiplier);
            w.put("notes", week.notes);
            weeksById.computeIfAbsent(week.mesocycleId, ignored -> new ArrayList<>()).add(w);
        }
        return list.stream().map(m -> {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", m.id);
            row.put("name", m.name);
            row.put("goal", m.goal);
            row.put("status", m.status);
            row.put("durationWeeks", m.durationWeeks);
            row.put("startDate", m.startDate);
            row.put("timeZone", m.timeZone);
            row.put("deloadFinalWeek", m.deloadFinalWeek);
            row.put("notes", m.notes);
            row.put("createdAt", m.createdAt);
            row.put("updatedAt", m.updatedAt);
            row.put("weeks", weeksById.getOrDefault(m.id, List.of()));
            return (Map<String, Object>) row;
        }).toList();
    }

    private List<Map<String, Object>> exportProgressions(UUID userId) {
        return progressions.selectList(
                Wrappers.lambdaQuery(TrainingWeeklyProgression.class)
                    .eq(TrainingWeeklyProgression::getUserId, userId)
                    .orderByDesc(TrainingWeeklyProgression::getWeekStartDate))
            .stream()
            .map(p -> {
                var row = new LinkedHashMap<String, Object>();
                row.put("id", p.id);
                row.put("weekStartDate", p.weekStartDate);
                row.put("mesocycleId", p.mesocycleId);
                row.put("status", p.status);
                row.put("summaryText", p.summaryText);
                row.put("suggestionsJson", p.suggestionsJson);
                row.put("appliedAt", p.appliedAt);
                row.put("dismissedAt", p.dismissedAt);
                row.put("createdAt", p.createdAt);
                return (Map<String, Object>) row;
            }).toList();
    }

    private List<Map<String, Object>> exportPlans(UUID userId) {
        List<TrainingPlan> planList = plans.selectList(
            Wrappers.lambdaQuery(TrainingPlan.class)
                .eq(TrainingPlan::getUserId, userId)
                .orderByAsc(TrainingPlan::getCreatedAt, TrainingPlan::getId));
        if (planList.isEmpty()) {
            return List.of();
        }
        List<UUID> planIds = planList.stream().map(TrainingPlan::getId).toList();
        List<TrainingPlanExercise> items = planExercises.selectList(
            Wrappers.lambdaQuery(TrainingPlanExercise.class)
                .in(TrainingPlanExercise::getPlanId, planIds)
                .orderByAsc(TrainingPlanExercise::getPosition));
        Map<UUID, List<Map<String, Object>>> setsByItem = new LinkedHashMap<>();
        if (!items.isEmpty()) {
            List<UUID> itemIds = items.stream().map(TrainingPlanExercise::getId).toList();
            for (TrainingPlanSet s : planSets.selectList(
                Wrappers.lambdaQuery(TrainingPlanSet.class)
                    .in(TrainingPlanSet::getPlanExerciseId, itemIds)
                    .orderByAsc(TrainingPlanSet::getPosition))) {
                var setRow = new LinkedHashMap<String, Object>();
                setRow.put("id", s.id);
                setRow.put("position", s.position);
                setRow.put("reps", s.reps);
                setRow.put("weight", s.weight);
                setRow.put("durationSeconds", s.durationSeconds);
                setRow.put("distanceMeters", s.distanceMeters);
                setRow.put("restSeconds", s.restSeconds);
                setRow.put("setType", s.setType);
                setRow.put("rpe", s.rpe);
                setsByItem.computeIfAbsent(s.planExerciseId, ignored -> new ArrayList<>()).add(setRow);
            }
        }
        Map<UUID, List<Map<String, Object>>> itemsByPlan = new LinkedHashMap<>();
        for (TrainingPlanExercise e : items) {
            var exRow = new LinkedHashMap<String, Object>();
            exRow.put("id", e.id);
            exRow.put("exerciseId", e.exerciseId);
            exRow.put("position", e.position);
            exRow.put("name", e.name);
            exRow.put("recordType", e.recordType);
            exRow.put("restSeconds", e.restSeconds);
            exRow.put("notes", e.notes);
            exRow.put("sets", setsByItem.getOrDefault(e.id, List.of()));
            itemsByPlan.computeIfAbsent(e.planId, ignored -> new ArrayList<>()).add(exRow);
        }
        return planList.stream().map(p -> {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", p.id);
            row.put("name", p.name);
            row.put("notes", p.notes);
            row.put("createdAt", p.createdAt);
            row.put("updatedAt", p.updatedAt);
            row.put("exercises", itemsByPlan.getOrDefault(p.id, List.of()));
            return (Map<String, Object>) row;
        }).toList();
    }

    private List<Map<String, Object>> exportWorkouts(UUID userId) {
        List<Workout> workoutList = workouts.selectList(
            Wrappers.lambdaQuery(Workout.class)
                .eq(Workout::getUserId, userId)
                .orderByAsc(Workout::getStartedAt, Workout::getId));
        if (workoutList.isEmpty()) {
            return List.of();
        }
        List<UUID> workoutIds = workoutList.stream().map(Workout::getId).toList();
        List<WorkoutExercise> items = workoutExercises.selectList(
            Wrappers.lambdaQuery(WorkoutExercise.class)
                .in(WorkoutExercise::getWorkoutId, workoutIds)
                .orderByAsc(WorkoutExercise::getPosition));
        Map<UUID, List<Map<String, Object>>> setsByItem = new LinkedHashMap<>();
        if (!items.isEmpty()) {
            List<UUID> itemIds = items.stream().map(WorkoutExercise::getId).toList();
            for (WorkoutSet s : workoutSets.selectList(
                Wrappers.lambdaQuery(WorkoutSet.class)
                    .in(WorkoutSet::getWorkoutExerciseId, itemIds)
                    .orderByAsc(WorkoutSet::getPosition))) {
                var setRow = new LinkedHashMap<String, Object>();
                setRow.put("id", s.id);
                setRow.put("position", s.position);
                setRow.put("status", s.status);
                setRow.put("targetReps", s.targetReps);
                setRow.put("targetWeight", s.targetWeight);
                setRow.put("targetDurationSeconds", s.targetDurationSeconds);
                setRow.put("targetDistanceMeters", s.targetDistanceMeters);
                setRow.put("reps", s.reps);
                setRow.put("weight", s.weight);
                setRow.put("durationSeconds", s.durationSeconds);
                setRow.put("distanceMeters", s.distanceMeters);
                setRow.put("restSeconds", s.restSeconds);
                setRow.put("setType", s.setType);
                setRow.put("rpe", s.rpe);
                setRow.put("startedAt", s.startedAt);
                setRow.put("completedAt", s.completedAt);
                setsByItem.computeIfAbsent(s.workoutExerciseId, ignored -> new ArrayList<>()).add(setRow);
            }
        }
        Map<UUID, List<Map<String, Object>>> itemsByWorkout = new LinkedHashMap<>();
        for (WorkoutExercise e : items) {
            var exRow = new LinkedHashMap<String, Object>();
            exRow.put("id", e.id);
            exRow.put("exerciseId", e.exerciseId);
            exRow.put("position", e.position);
            exRow.put("name", e.name);
            exRow.put("recordType", e.recordType);
            exRow.put("restSeconds", e.restSeconds);
            exRow.put("notes", e.notes);
            exRow.put("sets", setsByItem.getOrDefault(e.id, List.of()));
            itemsByWorkout.computeIfAbsent(e.workoutId, ignored -> new ArrayList<>()).add(exRow);
        }
        Map<UUID, List<Map<String, Object>>> restsByWorkout = new LinkedHashMap<>();
        for (WorkoutRest r : workoutRests.selectList(
            Wrappers.lambdaQuery(WorkoutRest.class)
                .in(WorkoutRest::getWorkoutId, workoutIds)
                .orderByAsc(WorkoutRest::getStartedAt))) {
            var restRow = new LinkedHashMap<String, Object>();
            restRow.put("id", r.id);
            restRow.put("afterSetId", r.afterSetId);
            restRow.put("beforeSetId", r.beforeSetId);
            restRow.put("targetSeconds", r.targetSeconds);
            restRow.put("startedAt", r.startedAt);
            restRow.put("endedAt", r.endedAt);
            restRow.put("actualSeconds", r.actualSeconds);
            restsByWorkout.computeIfAbsent(r.workoutId, ignored -> new ArrayList<>()).add(restRow);
        }
        Map<UUID, List<Map<String, Object>>> pausesByWorkout = new LinkedHashMap<>();
        for (WorkoutPause p : workoutPauses.selectList(
            Wrappers.lambdaQuery(WorkoutPause.class)
                .in(WorkoutPause::getWorkoutId, workoutIds)
                .orderByAsc(WorkoutPause::getStartedAt))) {
            var pauseRow = new LinkedHashMap<String, Object>();
            pauseRow.put("id", p.id);
            pauseRow.put("startedAt", p.startedAt);
            pauseRow.put("endedAt", p.endedAt);
            pausesByWorkout.computeIfAbsent(p.workoutId, ignored -> new ArrayList<>()).add(pauseRow);
        }
        return workoutList.stream().map(w -> {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", w.id);
            row.put("planId", w.planId);
            row.put("name", w.name);
            row.put("notes", w.notes);
            row.put("status", w.status);
            row.put("quickLogged", Boolean.TRUE.equals(w.quickLogged));
            row.put("startedAt", w.startedAt);
            row.put("endedAt", w.endedAt);
            row.put("exercises", itemsByWorkout.getOrDefault(w.id, List.of()));
            row.put("rests", restsByWorkout.getOrDefault(w.id, List.of()));
            row.put("pauses", pausesByWorkout.getOrDefault(w.id, List.of()));
            return (Map<String, Object>) row;
        }).toList();
    }

    private List<Map<String, Object>> exportPersonalExercises(UUID userId) {
        List<PersonalExercise> list = personalExercises.selectList(
            Wrappers.lambdaQuery(PersonalExercise.class)
                .eq(PersonalExercise::getOwnerId, userId)
                .orderByAsc(PersonalExercise::getCreatedAt, PersonalExercise::getId));
        if (list.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = list.stream().map(PersonalExercise::getId).toList();
        Map<UUID, List<String>> aliasesByEx = new LinkedHashMap<>();
        for (PersonalExerciseAlias alias : personalAliases.selectList(
            Wrappers.lambdaQuery(PersonalExerciseAlias.class)
                .in(PersonalExerciseAlias::getExerciseId, ids))) {
            aliasesByEx.computeIfAbsent(alias.exerciseId, ignored -> new ArrayList<>()).add(alias.name);
        }
        Map<UUID, List<String>> primaryByEx = new LinkedHashMap<>();
        Map<UUID, List<String>> secondaryByEx = new LinkedHashMap<>();
        for (PersonalExerciseMuscle muscle : personalMuscles.selectList(
            Wrappers.lambdaQuery(PersonalExerciseMuscle.class)
                .in(PersonalExerciseMuscle::getExerciseId, ids))) {
            var target = Boolean.TRUE.equals(muscle.isPrimary) ? primaryByEx : secondaryByEx;
            target.computeIfAbsent(muscle.exerciseId, ignored -> new ArrayList<>()).add(muscle.muscle.name());
        }
        Map<UUID, List<String>> equipByEx = new LinkedHashMap<>();
        for (PersonalExerciseEquipment equip : personalEquipments.selectList(
            Wrappers.lambdaQuery(PersonalExerciseEquipment.class)
                .in(PersonalExerciseEquipment::getExerciseId, ids))) {
            equipByEx.computeIfAbsent(equip.exerciseId, ignored -> new ArrayList<>()).add(equip.equipment.name());
        }
        return list.stream().map(e -> {
            var row = new LinkedHashMap<String, Object>();
            row.put("id", e.id);
            row.put("name", e.name);
            row.put("englishName", e.englishName);
            row.put("status", e.status);
            row.put("category", e.category);
            row.put("recordType", e.recordType);
            row.put("instructions", e.instructions);
            row.put("tips", e.tips);
            row.put("mistakes", e.mistakes);
            row.put("copiedFromId", e.copiedFromId);
            row.put("copiedFromName", e.copiedFromName);
            row.put("aliases", aliasesByEx.getOrDefault(e.id, List.of()));
            row.put("primaryMuscles", primaryByEx.getOrDefault(e.id, List.of()));
            row.put("secondaryMuscles", secondaryByEx.getOrDefault(e.id, List.of()));
            row.put("equipment", equipByEx.getOrDefault(e.id, List.of()));
            row.put("createdAt", e.createdAt);
            row.put("updatedAt", e.updatedAt);
            return (Map<String, Object>) row;
        }).toList();
    }
}
