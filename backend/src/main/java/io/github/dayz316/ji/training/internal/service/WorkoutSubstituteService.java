package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;
import io.github.dayz316.ji.training.api.TrainingModels.ExerciseSubstitutes;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.SubstituteOption;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutSubstitutes;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import io.github.dayz316.ji.training.internal.entity.ExerciseEquipment;
import io.github.dayz316.ji.training.internal.entity.ExerciseFavorite;
import io.github.dayz316.ji.training.internal.entity.ExerciseMuscle;
import io.github.dayz316.ji.training.internal.entity.Workout;
import io.github.dayz316.ji.training.internal.entity.WorkoutExercise;
import io.github.dayz316.ji.training.internal.entity.WorkoutSet;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper.BiomechanicsRow;
import io.github.dayz316.ji.training.internal.mapper.ExerciseEquipmentMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseFavoriteMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseMuscleMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper.RecentExerciseRow;
import io.github.dayz316.ji.training.internal.service.ExerciseCatalogCache.SubstituteCatalog;
import io.github.dayz316.ji.training.internal.service.ExerciseCatalogCache.SubstituteProfile;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.internal.service.TrainingRules.conflict;
import static io.github.dayz316.ji.training.internal.service.TrainingRules.missing;

@Service
public class WorkoutSubstituteService {
    private static final int HISTORY_DAYS = 90;

    private final WorkoutMapper workouts;
    private final WorkoutExerciseMapper workoutExercises;
    private final WorkoutSetMapper workoutSets;
    private final ExerciseMapper exercises;
    private final ExerciseMuscleMapper muscles;
    private final ExerciseEquipmentMapper equipment;
    private final ExerciseFavoriteMapper favorites;
    private final ExerciseContentMapper content;
    private final ExerciseLocalization localization;
    private final TrainingExerciseSupport exerciseSupport;
    private final ExerciseCatalogCache catalogCache;
    private final Clock clock;

    public WorkoutSubstituteService(WorkoutMapper workouts,
                                    WorkoutExerciseMapper workoutExercises,
                                    WorkoutSetMapper workoutSets,
                                    ExerciseMapper exercises,
                                    ExerciseMuscleMapper muscles,
                                    ExerciseEquipmentMapper equipment,
                                    ExerciseFavoriteMapper favorites,
                                    ExerciseContentMapper content,
                                    ExerciseLocalization localization,
                                    TrainingExerciseSupport exerciseSupport,
                                    ExerciseCatalogCache catalogCache,
                                    Clock clock) {
        this.workouts = workouts;
        this.workoutExercises = workoutExercises;
        this.workoutSets = workoutSets;
        this.exercises = exercises;
        this.muscles = muscles;
        this.equipment = equipment;
        this.favorites = favorites;
        this.content = content;
        this.localization = localization;
        this.exerciseSupport = exerciseSupport;
        this.catalogCache = catalogCache;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public WorkoutSubstitutes workoutSubstitutes(UUID user, UUID workoutId) {
        var workout = ownedOpenWorkout(user, workoutId);
        var items = workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class)
            .eq(WorkoutExercise::getWorkoutId, workout.id)
            .orderByAsc(WorkoutExercise::getPosition));
        if (items.isEmpty()) {
            return new WorkoutSubstitutes(Map.of());
        }
        var itemIds = items.stream().map(e -> e.id).toList();
        var groupedSets = workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class)
            .in(WorkoutSet::getWorkoutExerciseId, itemIds)
            .orderByAsc(WorkoutSet::getPosition))
            .stream()
            .collect(Collectors.groupingBy(s -> s.workoutExerciseId));

        var remaining = new ArrayList<WorkoutExercise>();
        for (var item : items) {
            var sets = groupedSets.getOrDefault(item.id, List.of());
            if (hasRemainingSets(sets)) {
                remaining.add(item);
            }
        }
        if (remaining.isEmpty()) {
            return new WorkoutSubstitutes(Map.of());
        }

        var context = loadUserContext(user, workout.id, items);
        var result = new LinkedHashMap<UUID, List<SubstituteOption>>(remaining.size());
        for (var item : remaining) {
            var sets = groupedSets.getOrDefault(item.id, List.of());
            result.put(item.id, matchForItem(item, sets, context));
        }
        return new WorkoutSubstitutes(Map.copyOf(result));
    }

    @Transactional(readOnly = true)
    public ExerciseSubstitutes exerciseSubstitutes(UUID user, UUID workoutId, UUID workoutExerciseId) {
        var workout = ownedOpenWorkout(user, workoutId);
        var items = workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class)
            .eq(WorkoutExercise::getWorkoutId, workout.id)
            .orderByAsc(WorkoutExercise::getPosition));
        WorkoutExercise target = null;
        for (var item : items) {
            if (item.id.equals(workoutExerciseId)) {
                target = item;
                break;
            }
        }
        if (target == null) {
            throw missing();
        }
        var sets = workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class)
            .eq(WorkoutSet::getWorkoutExerciseId, target.id)
            .orderByAsc(WorkoutSet::getPosition));
        if (!hasRemainingSets(sets)) {
            return new ExerciseSubstitutes(target.id, List.of());
        }
        var context = loadUserContext(user, workout.id, items);
        return new ExerciseSubstitutes(target.id, matchForItem(target, sets, context));
    }

    private Workout ownedOpenWorkout(UUID user, UUID workoutId) {
        var workout = workouts.selectOne(Wrappers.lambdaQuery(Workout.class)
            .eq(Workout::getId, workoutId)
            .eq(Workout::getUserId, user));
        if (workout == null) {
            throw missing();
        }
        if (!workout.status.open()) {
            throw conflict("TRAINING_FINISHED", "problem.trainingFinished");
        }
        return workout;
    }

    private static boolean hasRemainingSets(List<WorkoutSet> sets) {
        for (var set : sets) {
            if (set.status == SetStatus.PENDING || set.status == SetStatus.RUNNING) {
                return true;
            }
        }
        return false;
    }

    private UserSubstituteContext loadUserContext(UUID user, UUID workoutId, List<WorkoutExercise> workoutItems) {
        var official = loadOfficialCatalog();
        var customProfiles = loadCustomProfiles(user);
        var customById = customProfiles.stream()
            .collect(Collectors.toMap(SubstituteProfile::id, Function.identity(), (a, b) -> a));

        Set<UUID> favoriteIds = favorites.selectList(Wrappers.lambdaQuery(ExerciseFavorite.class)
            .select(ExerciseFavorite::getExerciseId)
            .eq(ExerciseFavorite::getUserId, user))
            .stream()
            .map(f -> f.exerciseId)
            .collect(Collectors.toSet());

        var since = clock.instant().minus(Duration.ofDays(HISTORY_DAYS));
        Map<UUID, RecentExerciseRow> recentByExercise = workoutSets.recentCompletedByExercise(user, workoutId, since)
            .stream()
            .collect(Collectors.toMap(RecentExerciseRow::exerciseId, Function.identity(), (a, b) -> a));

        Set<UUID> inWorkoutIds = workoutItems.stream()
            .map(e -> e.exerciseId)
            .collect(Collectors.toSet());

        boolean english = "en".equalsIgnoreCase(LocaleContextHolder.getLocale().getLanguage());
        return new UserSubstituteContext(official, customProfiles, customById, favoriteIds,
            recentByExercise, inWorkoutIds, english);
    }

    private SubstituteCatalog loadOfficialCatalog() {
        var cached = catalogCache.getOfficialSubstitutes();
        if (cached != null) {
            return cached;
        }
        var rows = exercises.selectList(Wrappers.lambdaQuery(Exercise.class)
            .select(Exercise::getId, Exercise::getName, Exercise::getEnglishName,
                Exercise::getCategory, Exercise::getRecordType)
            .eq(Exercise::getOrigin, Origin.SYSTEM)
            .eq(Exercise::getStatus, Status.ACTIVE));
        if (rows.isEmpty()) {
            var empty = new SubstituteCatalog(List.of(), Map.of(), Map.of());
            catalogCache.putOfficialSubstitutes(empty);
            return empty;
        }
        var ids = rows.stream().map(e -> e.id).toList();
        var namesById = localization.translatedNames(ids);
        var musclesById = muscles.selectList(Wrappers.lambdaQuery(ExerciseMuscle.class)
            .in(ExerciseMuscle::getExerciseId, ids))
            .stream()
            .collect(Collectors.groupingBy(m -> m.exerciseId));
        var equipmentById = equipment.selectList(Wrappers.lambdaQuery(ExerciseEquipment.class)
            .in(ExerciseEquipment::getExerciseId, ids))
            .stream()
            .collect(Collectors.groupingBy(d -> d.exerciseId));
        var biomechanicsById = content.allOfficialBiomechanics().stream()
            .collect(Collectors.toMap(BiomechanicsRow::exerciseId, Function.identity(), (a, b) -> a));

        var all = new ArrayList<SubstituteProfile>(rows.size());
        var byMuscle = new EnumMap<Muscle, List<SubstituteProfile>>(Muscle.class);
        var byId = new HashMap<UUID, SubstituteProfile>(rows.size() * 2);

        for (var e : rows) {
            var localized = namesById.getOrDefault(e.id, Map.of());
            String zhName = firstNonBlank(localized.get("zh-CN"), e.name);
            String enName = firstNonBlank(localized.get("en"), e.englishName);
            var muscleRows = musclesById.getOrDefault(e.id, List.of());
            var primary = muscleRows.stream().filter(m -> Boolean.TRUE.equals(m.isPrimary))
                .map(m -> m.muscle).sorted(Comparator.comparing(Enum::name)).toList();
            var secondary = muscleRows.stream().filter(m -> !Boolean.TRUE.equals(m.isPrimary))
                .map(m -> m.muscle).sorted(Comparator.comparing(Enum::name)).toList();
            var gear = equipmentById.getOrDefault(e.id, List.of()).stream()
                .map(d -> d.equipment).sorted(Comparator.comparing(Enum::name)).toList();
            var bio = biomechanicsById.get(e.id);
            String force = bio == null ? "" : bio.force();
            String mechanic = bio == null ? "" : bio.mechanic();
            String sourceCategory = bio == null ? "" : bio.sourceCategory();
            Set<String> finePrimary = bio == null ? Set.of() : splitCsv(bio.finePrimaryMuscles());
            Set<String> fineSecondary = bio == null ? Set.of() : splitCsv(bio.fineSecondaryMuscles());
            var pattern = ExerciseSubstituteMatcher.classifyPattern(primary, finePrimary, force, mechanic, enName, zhName);
            var angle = ExerciseSubstituteMatcher.classifyAngle(enName, zhName);

            var profile = new SubstituteProfile(e.id, Origin.SYSTEM, zhName, enName, e.name,
                e.category, e.recordType, primary, secondary, gear,
                force, mechanic, sourceCategory, finePrimary, fineSecondary, pattern, angle);
            all.add(profile);
            byId.put(profile.id(), profile);
            for (var m : primary) {
                byMuscle.computeIfAbsent(m, ignored -> new ArrayList<>()).add(profile);
            }
        }
        var immutableByMuscle = new EnumMap<Muscle, List<SubstituteProfile>>(Muscle.class);
        for (var entry : byMuscle.entrySet()) {
            immutableByMuscle.put(entry.getKey(), List.copyOf(entry.getValue()));
        }
        var catalog = new SubstituteCatalog(all, immutableByMuscle, byId);
        catalogCache.putOfficialSubstitutes(catalog);
        return catalog;
    }

    private List<SubstituteProfile> loadCustomProfiles(UUID user) {
        var rows = exercises.selectList(Wrappers.lambdaQuery(Exercise.class)
            .select(Exercise::getId, Exercise::getName, Exercise::getEnglishName,
                Exercise::getCategory, Exercise::getRecordType)
            .eq(Exercise::getOrigin, Origin.CUSTOM)
            .eq(Exercise::getOwnerId, user)
            .eq(Exercise::getStatus, Status.ACTIVE));
        if (rows.isEmpty()) {
            return List.of();
        }
        var ids = rows.stream().map(e -> e.id).toList();
        var musclesById = muscles.selectList(Wrappers.lambdaQuery(ExerciseMuscle.class)
            .in(ExerciseMuscle::getExerciseId, ids))
            .stream()
            .collect(Collectors.groupingBy(m -> m.exerciseId));
        var equipmentById = equipment.selectList(Wrappers.lambdaQuery(ExerciseEquipment.class)
            .in(ExerciseEquipment::getExerciseId, ids))
            .stream()
            .collect(Collectors.groupingBy(d -> d.exerciseId));

        var result = new ArrayList<SubstituteProfile>(rows.size());
        for (var e : rows) {
            var muscleRows = musclesById.getOrDefault(e.id, List.of());
            var primary = muscleRows.stream().filter(m -> Boolean.TRUE.equals(m.isPrimary))
                .map(m -> m.muscle).sorted(Comparator.comparing(Enum::name)).toList();
            var secondary = muscleRows.stream().filter(m -> !Boolean.TRUE.equals(m.isPrimary))
                .map(m -> m.muscle).sorted(Comparator.comparing(Enum::name)).toList();
            var gear = equipmentById.getOrDefault(e.id, List.of()).stream()
                .map(d -> d.equipment).sorted(Comparator.comparing(Enum::name)).toList();
            var pattern = ExerciseSubstituteMatcher.classifyPattern(primary, Set.of(), "", "", e.englishName, e.name);
            var angle = ExerciseSubstituteMatcher.classifyAngle(e.englishName, e.name);
            result.add(new SubstituteProfile(e.id, Origin.CUSTOM, e.name, e.englishName, e.name,
                e.category, e.recordType, primary, secondary, gear,
                "", "", "", Set.of(), Set.of(), pattern, angle));
        }
        return List.copyOf(result);
    }

    private List<SubstituteOption> matchForItem(WorkoutExercise item, List<WorkoutSet> sets, UserSubstituteContext ctx) {
        var source = resolveSourceProfile(item, ctx);
        var candidates = collectCandidates(source, ctx);
        if (candidates.isEmpty()) {
            return List.of();
        }
        int fallbackReps = defaultFallbackReps(sets);
        return ExerciseSubstituteMatcher.match(source, candidates, ctx.favoriteIds(),
            ctx.inWorkoutIds(), ctx.recentByExercise(), fallbackReps, ctx.english());
    }

    private SubstituteProfile resolveSourceProfile(WorkoutExercise item, UserSubstituteContext ctx) {
        var official = ctx.official().byId().get(item.exerciseId);
        if (official != null) {
            return official;
        }
        var custom = ctx.customById().get(item.exerciseId);
        if (custom != null) {
            return custom;
        }
        Detail snapshot = parseSnapshot(item.snapshot);
        if (snapshot != null) {
            String zhName = snapshot.name() == null ? item.name : snapshot.name();
            String enName = snapshot.englishName() == null ? "" : snapshot.englishName();
            var primary = snapshot.primaryMuscles() == null ? List.<Muscle>of() : snapshot.primaryMuscles();
            var secondary = snapshot.secondaryMuscles() == null ? List.<Muscle>of() : snapshot.secondaryMuscles();
            var gear = snapshot.equipment() == null ? List.<Equipment>of() : snapshot.equipment();
            var pattern = ExerciseSubstituteMatcher.classifyPattern(primary, Set.of(), "", "", enName, zhName);
            var angle = ExerciseSubstituteMatcher.classifyAngle(enName, zhName);
            return new SubstituteProfile(item.exerciseId, snapshot.origin() == null ? Origin.SYSTEM : snapshot.origin(),
                zhName, enName, item.name, snapshot.category(), item.recordType,
                primary, secondary, gear, "", "", "", Set.of(), Set.of(), pattern, angle);
        }
        var pattern = ExerciseSubstituteMatcher.classifyPattern(List.of(), Set.of(), "", "", "", item.name);
        var angle = ExerciseSubstituteMatcher.classifyAngle("", item.name);
        return new SubstituteProfile(item.exerciseId, Origin.SYSTEM, item.name, "", item.name,
            null, item.recordType, List.of(), List.of(), List.of(),
            "", "", "", Set.of(), Set.of(), pattern, angle);
    }

    private Detail parseSnapshot(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return exerciseSupport.snapshot(raw);
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private List<SubstituteProfile> collectCandidates(SubstituteProfile source, UserSubstituteContext ctx) {
        var collected = new LinkedHashSet<SubstituteProfile>();
        var primary = source.primaryMuscles();
        if (!primary.isEmpty()) {
            for (var muscle : primary) {
                var list = ctx.official().byPrimaryMuscle().get(muscle);
                if (list != null) {
                    collected.addAll(list);
                }
            }
            for (var custom : ctx.customProfiles()) {
                for (var muscle : primary) {
                    if (custom.primaryMuscles().contains(muscle)) {
                        collected.add(custom);
                        break;
                    }
                }
            }
        }
        if (collected.isEmpty() && source.category() != null) {
            for (var profile : ctx.official().all()) {
                if (profile.category() == source.category()) {
                    collected.add(profile);
                }
            }
            for (var custom : ctx.customProfiles()) {
                if (custom.category() == source.category()) {
                    collected.add(custom);
                }
            }
        }
        if (collected.isEmpty()) {
            collected.addAll(ctx.official().all());
            collected.addAll(ctx.customProfiles());
        }
        return List.copyOf(collected);
    }

    private static int defaultFallbackReps(List<WorkoutSet> sets) {
        for (var set : sets) {
            if (set.targetReps != null && set.targetReps >= 1) {
                return set.targetReps;
            }
        }
        for (var set : sets) {
            if (set.reps != null && set.reps >= 1) {
                return set.reps;
            }
        }
        return 10;
    }

    private static Set<String> splitCsv(String csv) {
        if (csv == null || csv.isBlank()) {
            return Set.of();
        }
        var set = new HashSet<String>();
        for (var part : csv.split(",")) {
            String trimmed = part.strip().toLowerCase(Locale.ROOT);
            if (!trimmed.isEmpty()) {
                set.add(trimmed);
            }
        }
        return Set.copyOf(set);
    }

    private static String firstNonBlank(String first, String fallback) {
        if (first != null && !first.isBlank()) {
            return first.strip();
        }
        return fallback == null ? "" : fallback.strip();
    }

    private record UserSubstituteContext(SubstituteCatalog official,
                                         List<SubstituteProfile> customProfiles,
                                         Map<UUID, SubstituteProfile> customById,
                                         Set<UUID> favoriteIds,
                                         Map<UUID, RecentExerciseRow> recentByExercise,
                                         Set<UUID> inWorkoutIds,
                                         boolean english) {
    }
}
