package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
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
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class WorkoutSubstituteServiceTests {
    private static final Instant NOW = Instant.parse("2026-12-18T12:00:00Z");

    @BeforeAll
    static void initMybatisTables() {
        var assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, Workout.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutExercise.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutSet.class);
        TableInfoHelper.initTableInfo(assistant, Exercise.class);
        TableInfoHelper.initTableInfo(assistant, ExerciseMuscle.class);
        TableInfoHelper.initTableInfo(assistant, ExerciseEquipment.class);
        TableInfoHelper.initTableInfo(assistant, ExerciseFavorite.class);
    }

    @Test
    void workoutSubstitutesUsesCacheAndEvictsAfterCatalogChange() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var exercises = mock(ExerciseMapper.class);
        var muscles = mock(ExerciseMuscleMapper.class);
        var equipment = mock(ExerciseEquipmentMapper.class);
        var favorites = mock(ExerciseFavoriteMapper.class);
        var content = mock(ExerciseContentMapper.class);
        var localization = new ExerciseLocalization(content);
        var storage = mock(ExerciseStorage.class);
        var cache = new ExerciseCatalogCache(Clock.fixed(NOW, ZoneOffset.UTC));
        var service = new WorkoutSubstituteService(
            workouts, workoutExercises, workoutSets, exercises, muscles, equipment, favorites,
            content, localization, new TrainingExerciseSupport(null, storage, JsonMapper.builder().build()),
            cache, Clock.fixed(NOW, ZoneOffset.UTC));

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID weId = UUID.randomUUID();
        UUID benchId = UUID.randomUUID();
        UUID dbPressId = UUID.randomUUID();

        var workout = openWorkout(workoutId, userId, WorkoutStatus.IN_PROGRESS);
        var we = workoutExercise(weId, workoutId, benchId, "杠铃卧推", RecordType.WEIGHT_REPS);
        var set = pendingSet(weId, 0, 8);

        when(workouts.selectOne(any())).thenReturn(workout);
        when(workoutExercises.selectList(any())).thenReturn(List.of(we));
        when(workoutSets.selectList(any())).thenReturn(List.of(set));
        when(favorites.selectList(any())).thenReturn(List.of());
        when(workoutSets.recentCompletedByExercise(eq(userId), eq(workoutId), any())).thenReturn(List.of(
            new RecentExerciseRow(dbPressId, RecordType.WEIGHT_REPS, 10, new BigDecimal("25"), null, null, NOW.minusSeconds(3600))
        ));

        var officialBench = exercise(benchId, Origin.SYSTEM, "杠铃卧推", "Barbell Bench Press");
        var officialDb = exercise(dbPressId, Origin.SYSTEM, "哑铃卧推", "Dumbbell Bench Press");
        when(exercises.selectList(any())).thenReturn(List.of(officialBench, officialDb), List.of());
        when(content.names(any())).thenReturn(List.of());
        when(muscles.selectList(any())).thenReturn(List.of(
            muscle(benchId, Muscle.CHEST, true),
            muscle(dbPressId, Muscle.CHEST, true)
        ));
        when(equipment.selectList(any())).thenReturn(List.of(
            gear(benchId, Equipment.BARBELL),
            gear(dbPressId, Equipment.DUMBBELL)
        ));
        when(content.allOfficialBiomechanics()).thenReturn(List.of(
            new BiomechanicsRow(benchId, "push", "compound", "strength", "chest", "triceps"),
            new BiomechanicsRow(dbPressId, "push", "compound", "strength", "chest", "triceps")
        ));

        var first = service.workoutSubstitutes(userId, workoutId);
        assertEquals(1, first.exercises().size());
        assertEquals(dbPressId, first.exercises().get(weId).getFirst().exerciseId());
        assertTrue(first.exercises().get(weId).getFirst().hasHistory());
        assertEquals(new BigDecimal("25"), first.exercises().get(weId).getFirst().suggestedWeight());

        // Second call hits official substitute cache without querying allOfficialBiomechanics again.
        var second = service.workoutSubstitutes(userId, workoutId);
        assertEquals(dbPressId, second.exercises().get(weId).getFirst().exerciseId());
        verify(content, times(1)).allOfficialBiomechanics();

        // Evicting official cache triggers reload on subsequent request.
        cache.evictAfterCommit(benchId);
        when(exercises.selectList(any())).thenReturn(List.of(officialBench, officialDb), List.of());
        service.exerciseSubstitutes(userId, workoutId, weId);
        verify(content, times(2)).allOfficialBiomechanics();
    }

    @Test
    void rejectsMissingOrFinishedWorkout() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var exercises = mock(ExerciseMapper.class);
        var muscles = mock(ExerciseMuscleMapper.class);
        var equipment = mock(ExerciseEquipmentMapper.class);
        var favorites = mock(ExerciseFavoriteMapper.class);
        var content = mock(ExerciseContentMapper.class);
        var cache = new ExerciseCatalogCache(Clock.fixed(NOW, ZoneOffset.UTC));
        var service = new WorkoutSubstituteService(
            workouts, workoutExercises, workoutSets, exercises, muscles, equipment, favorites,
            content, new ExerciseLocalization(content),
            new TrainingExerciseSupport(null, mock(ExerciseStorage.class), JsonMapper.builder().build()),
            cache, Clock.fixed(NOW, ZoneOffset.UTC));

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();

        when(workouts.selectOne(any())).thenReturn(null);
        var notFound = assertThrows(ApiProblem.class, () -> service.workoutSubstitutes(userId, workoutId));
        assertEquals(404, notFound.status);

        var finished = openWorkout(workoutId, userId, WorkoutStatus.COMPLETED);
        when(workouts.selectOne(any())).thenReturn(finished);
        var conflict = assertThrows(ApiProblem.class, () -> service.workoutSubstitutes(userId, workoutId));
        assertEquals(409, conflict.status);
        assertEquals("TRAINING_FINISHED", conflict.code);
    }

    private static Workout openWorkout(UUID id, UUID userId, WorkoutStatus status) {
        var w = new Workout();
        w.id = id;
        w.userId = userId;
        w.status = status;
        w.name = "Chest Day";
        w.notes = "";
        w.version = 0L;
        w.startedAt = NOW.minusSeconds(60);
        return w;
    }

    private static WorkoutExercise workoutExercise(UUID id, UUID workoutId, UUID exerciseId, String name, RecordType type) {
        var we = new WorkoutExercise();
        we.id = id;
        we.workoutId = workoutId;
        we.exerciseId = exerciseId;
        we.position = 0;
        we.name = name;
        we.recordType = type;
        we.restSeconds = 90;
        we.notes = "";
        return we;
    }

    private static WorkoutSet pendingSet(UUID workoutExerciseId, int pos, int reps) {
        var s = new WorkoutSet();
        s.id = UUID.randomUUID();
        s.workoutExerciseId = workoutExerciseId;
        s.position = pos;
        s.status = SetStatus.PENDING;
        s.targetReps = reps;
        return s;
    }

    private static Exercise exercise(UUID id, Origin origin, String name, String englishName) {
        var e = new Exercise();
        e.id = id;
        e.origin = origin;
        e.status = Status.ACTIVE;
        e.name = name;
        e.englishName = englishName;
        e.category = Category.STRENGTH;
        e.recordType = RecordType.WEIGHT_REPS;
        return e;
    }

    private static ExerciseMuscle muscle(UUID exerciseId, Muscle m, boolean primary) {
        var row = new ExerciseMuscle();
        row.id = UUID.randomUUID();
        row.exerciseId = exerciseId;
        row.muscle = m;
        row.isPrimary = primary;
        return row;
    }

    private static ExerciseEquipment gear(UUID exerciseId, Equipment eq) {
        var row = new ExerciseEquipment();
        row.id = UUID.randomUUID();
        row.exerciseId = exerciseId;
        row.equipment = eq;
        return row;
    }
}
