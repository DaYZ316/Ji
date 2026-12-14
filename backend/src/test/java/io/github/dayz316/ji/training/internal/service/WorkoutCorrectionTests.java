package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.RecordCorrection;
import io.github.dayz316.ji.training.api.TrainingModels.SetCorrection;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.SetType;
import io.github.dayz316.ji.training.api.TrainingModels.Values;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
import io.github.dayz316.ji.training.internal.entity.TrainingOperation;
import io.github.dayz316.ji.training.internal.entity.Workout;
import io.github.dayz316.ji.training.internal.entity.WorkoutExercise;
import io.github.dayz316.ji.training.internal.entity.WorkoutPause;
import io.github.dayz316.ji.training.internal.entity.WorkoutRest;
import io.github.dayz316.ji.training.internal.entity.WorkoutSet;
import io.github.dayz316.ji.training.internal.mapper.TrainingOperationMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutPauseMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutRestMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WorkoutCorrectionTests {
    private static final Instant NOW = Instant.parse("2026-12-11T10:00:00Z");
    private static final Clock CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    @BeforeAll
    static void initMybatisTables() {
        var assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, Workout.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutExercise.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutSet.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutRest.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutPause.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void correctsCompletedSetAndNotesClearsRpeOnWarmupAndPreservesTimestamps() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);
        var service = createService(workouts, workoutExercises, workoutSets, rests, pauses, opMapper, users, exercises);

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID exerciseRowId = UUID.randomUUID();
        UUID exerciseId = UUID.randomUUID();
        UUID completedSetId = UUID.randomUUID();
        UUID skippedSetId = UUID.randomUUID();

        var workout = workout(workoutId, userId, WorkoutStatus.COMPLETED, 3L);
        var ex = exercise(exerciseRowId, workoutId, exerciseId, RecordType.WEIGHT_REPS);
        var completedSet = set(completedSetId, exerciseRowId, 0, SetStatus.COMPLETED, SetType.NORMAL,
            8, new BigDecimal("60.0"), new BigDecimal("8.5"));
        var skippedSet = set(skippedSetId, exerciseRowId, 1, SetStatus.SKIPPED, SetType.NORMAL,
            null, null, null);

        var updatedSet = set(completedSetId, exerciseRowId, 0, SetStatus.COMPLETED, SetType.WARMUP,
            10, new BigDecimal("40.0"), null);
        var updatedWorkout = workout(workoutId, userId, WorkoutStatus.COMPLETED, 4L);
        updatedWorkout.notes = null;

        when(workouts.selectOne(any())).thenReturn(workout, updatedWorkout);
        when(workoutExercises.selectList(any())).thenReturn(List.of(ex));
        when(workoutSets.selectList(any())).thenReturn(List.of(completedSet, skippedSet), List.of(updatedSet, skippedSet));
        when(workoutSets.previousSets(any(), any(), any())).thenReturn(List.of());
        when(rests.selectList(any())).thenReturn(List.of());
        when(pauses.selectList(any())).thenReturn(List.of());
        when(exercises.localizedName(any(), isNull(Detail.class))).thenReturn("卧推");

        var input = new RecordCorrection(
            UUID.randomUUID(),
            NOW.minusSeconds(10),
            3L,
            "   ",
            List.of(new SetCorrection(completedSetId, new Values(10, new BigDecimal("40.0"), null, null),
                SetType.WARMUP, new BigDecimal("7.5")))
        );

        var session = service.correctRecord(userId, workoutId, input);
        assertEquals(4L, session.version());
        assertEquals(workout.startedAt, session.startedAt());
        assertEquals(workout.endedAt, session.endedAt());
        assertNull(session.notes());
        assertEquals(SetType.WARMUP, session.exercises().getFirst().sets().getFirst().setType());
        assertNull(session.exercises().getFirst().sets().getFirst().rpe());

        verify(workoutSets, times(1)).update(isNull(), any(LambdaUpdateWrapper.class));
        verify(workouts, times(1)).update(isNull(), any(LambdaUpdateWrapper.class));
        verify(opMapper, times(1)).insert(any(TrainingOperation.class));
    }

    @Test
    void rejectsActiveAbandonedSkippedDuplicateVersionConflictAndSupportsReplay() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);
        var service = createService(workouts, workoutExercises, workoutSets, rests, pauses, opMapper, users, exercises);

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID exerciseRowId = UUID.randomUUID();
        UUID setId = UUID.randomUUID();
        UUID skippedId = UUID.randomUUID();

        var active = workout(workoutId, userId, WorkoutStatus.IN_PROGRESS, 2L);
        when(workouts.selectOne(any())).thenReturn(active);
        var stillActive = assertThrows(ApiProblem.class, () -> service.correctRecord(
            userId, workoutId, new RecordCorrection(UUID.randomUUID(), NOW, 2L, "note", List.of())));
        assertEquals("TRAINING_STILL_ACTIVE", stillActive.code);

        var abandoned = workout(workoutId, userId, WorkoutStatus.ABANDONED, 2L);
        when(workouts.selectOne(any())).thenReturn(abandoned);
        var abandonedReadonly = assertThrows(ApiProblem.class, () -> service.correctRecord(
            userId, workoutId, new RecordCorrection(UUID.randomUUID(), NOW, 2L, "note", List.of())));
        assertEquals("TRAINING_ABANDONED_READONLY", abandonedReadonly.code);

        var endedEarly = workout(workoutId, userId, WorkoutStatus.ENDED_EARLY, 5L);
        var ex = exercise(exerciseRowId, workoutId, UUID.randomUUID(), RecordType.WEIGHT_REPS);
        var completed = set(setId, exerciseRowId, 0, SetStatus.COMPLETED, SetType.NORMAL,
            6, new BigDecimal("80.0"), new BigDecimal("8.0"));
        var skipped = set(skippedId, exerciseRowId, 1, SetStatus.SKIPPED, SetType.NORMAL, null, null, null);
        when(workouts.selectOne(any())).thenReturn(endedEarly);
        when(workoutExercises.selectList(any())).thenReturn(List.of(ex));
        when(workoutSets.selectList(any())).thenReturn(List.of(completed, skipped));
        when(workoutSets.previousSets(any(), any(), any())).thenReturn(List.of());
        when(rests.selectList(any())).thenReturn(List.of());
        when(pauses.selectList(any())).thenReturn(List.of());
        when(exercises.localizedName(any(), isNull(Detail.class))).thenReturn("深蹲");

        var versionConflict = assertThrows(ApiProblem.class, () -> service.correctRecord(
            userId, workoutId, new RecordCorrection(UUID.randomUUID(), NOW, 4L, "note", List.of())));
        assertEquals("TRAINING_VERSION_CONFLICT", versionConflict.code);

        var skippedRejection = assertThrows(ApiProblem.class, () -> service.correctRecord(
            userId, workoutId, new RecordCorrection(UUID.randomUUID(), NOW, 5L, null,
                List.of(new SetCorrection(skippedId, new Values(5, new BigDecimal("50"), null, null), null, null)))));
        assertEquals("TRAINING_INVALID", skippedRejection.code);

        var duplicateSet = assertThrows(ApiProblem.class, () -> service.correctRecord(
            userId, workoutId, new RecordCorrection(UUID.randomUUID(), NOW, 5L, null, List.of(
                new SetCorrection(setId, new Values(6, new BigDecimal("85"), null, null), null, null),
                new SetCorrection(setId, new Values(6, new BigDecimal("85"), null, null), null, null)
            ))));
        assertEquals("TRAINING_INVALID", duplicateSet.code);

        // Idempotent replay with identical hash skips writes and returns session directly.
        UUID opId = UUID.randomUUID();
        var input = new RecordCorrection(opId, NOW.minusSeconds(5), 5L, "修正备注",
            List.of(new SetCorrection(setId, new Values(6, new BigDecimal("82.5"), null, null), SetType.DROP, null)));
        service.correctRecord(userId, workoutId, input);

        var recorded = org.mockito.ArgumentCaptor.forClass(TrainingOperation.class);
        verify(opMapper, atLeastOnce()).insert(recorded.capture());
        TrainingOperation savedOp = recorded.getValue();
        when(opMapper.selectById(opId)).thenReturn(savedOp);
        var replayed = service.correctRecord(userId, workoutId, input);
        assertEquals(workoutId, replayed.id());
        verify(opMapper, times(1)).insert(any(TrainingOperation.class));

        // Reusing operationId with altered payload raises conflict.
        var altered = new RecordCorrection(opId, NOW.minusSeconds(5), 5L, "不同备注", List.of());
        var replayConflict = assertThrows(ApiProblem.class, () -> service.correctRecord(userId, workoutId, altered));
        assertEquals("TRAINING_OPERATION_CONFLICT", replayConflict.code);
    }

    @Test
    @SuppressWarnings("unchecked")
    void correctRecordRejectsHalfDateAndShiftsDateAtomically() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);
        var service = createService(workouts, workoutExercises, workoutSets, rests, pauses, opMapper, users, exercises);

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID exerciseRowId = UUID.randomUUID();
        UUID setId = UUID.randomUUID();

        var existing = workout(workoutId, userId, WorkoutStatus.COMPLETED, 1L);
        when(workouts.selectOne(any())).thenReturn(existing);
        var halfDate = assertThrows(ApiProblem.class, () -> service.correctRecord(
            userId, workoutId, new RecordCorrection(UUID.randomUUID(), NOW, 1L, null, List.of(), LocalDate.of(2026, 12, 9), null)));
        assertEquals("TRAINING_INVALID", halfDate.code);

        var ex = exercise(exerciseRowId, workoutId, UUID.randomUUID(), RecordType.WEIGHT_REPS);
        var completed = set(setId, exerciseRowId, 0, SetStatus.COMPLETED, SetType.NORMAL,
            8, new BigDecimal("60.0"), new BigDecimal("8.0"));
        completed.startedAt = existing.startedAt;
        completed.completedAt = existing.startedAt.plusSeconds(60);

        var updatedWorkout = workout(workoutId, userId, WorkoutStatus.COMPLETED, 2L);
        updatedWorkout.startedAt = Instant.parse("2026-12-09T09:00:00Z");
        updatedWorkout.endedAt = Instant.parse("2026-12-09T09:50:00Z");
        updatedWorkout.notes = "补录修正";

        when(workouts.selectOne(any())).thenReturn(existing, updatedWorkout);
        when(workoutExercises.selectList(any())).thenReturn(List.of(ex));
        when(workoutSets.selectList(any())).thenReturn(List.of(completed));
        when(workoutSets.previousSets(any(), any(), any())).thenReturn(List.of());
        when(rests.selectList(any())).thenReturn(List.of());
        when(pauses.selectList(any())).thenReturn(List.of());
        when(exercises.localizedName(any(), isNull(Detail.class))).thenReturn("卧推");

        var session = service.correctRecord(userId, workoutId, new RecordCorrection(
            UUID.randomUUID(),
            NOW,
            1L,
            "补录修正",
            List.of(),
            LocalDate.of(2026, 12, 9),
            "UTC"));

        assertEquals(2L, session.version());
        assertEquals(Instant.parse("2026-12-09T09:00:00Z"), session.startedAt());
        assertEquals("补录修正", session.notes());
        verify(workoutSets, atLeastOnce()).update(isNull(), any(LambdaUpdateWrapper.class));
        verify(workouts, times(1)).update(isNull(), any(LambdaUpdateWrapper.class));
    }

    private WorkoutService createService(WorkoutMapper workouts, WorkoutExerciseMapper workoutExercises,
                                         WorkoutSetMapper workoutSets, WorkoutRestMapper rests,
                                         WorkoutPauseMapper pauses, TrainingOperationMapper opMapper,
                                         UserDirectory users, TrainingExerciseSupport exercises) {
        var operations = new TrainingOperations(opMapper, users, CLOCK, JsonMapper.builder().build());
        return new WorkoutService(workouts, workoutExercises, workoutSets, rests, pauses,
            mock(TrainingPlanService.class), mock(TrainingMesocycleService.class), operations, exercises, CLOCK);
    }

    private static Workout workout(UUID id, UUID userId, WorkoutStatus status, long version) {
        var w = new Workout();
        w.id = id;
        w.userId = userId;
        w.name = "推举日";
        w.notes = "原备注";
        w.status = status;
        w.version = version;
        w.startedAt = NOW.minusSeconds(3600);
        w.endedAt = status.open() ? null : NOW.minusSeconds(600);
        w.lastEventAt = w.endedAt != null ? w.endedAt : w.startedAt;
        w.receivedAt = w.lastEventAt;
        return w;
    }

    private static WorkoutExercise exercise(UUID id, UUID workoutId, UUID exerciseId, RecordType recordType) {
        var ex = new WorkoutExercise();
        ex.id = id;
        ex.workoutId = workoutId;
        ex.exerciseId = exerciseId;
        ex.position = 0;
        ex.name = "卧推";
        ex.recordType = recordType;
        ex.restSeconds = 90;
        return ex;
    }

    private static WorkoutSet set(UUID id, UUID exerciseRowId, int position, SetStatus status, SetType setType,
                                  Integer reps, BigDecimal weight, BigDecimal rpe) {
        var s = new WorkoutSet();
        s.id = id;
        s.workoutExerciseId = exerciseRowId;
        s.position = position;
        s.status = status;
        s.setType = setType;
        s.targetReps = 8;
        s.targetWeight = new BigDecimal("60.0");
        s.reps = reps;
        s.weight = weight;
        s.rpe = rpe;
        s.restSeconds = 90;
        return s;
    }
}
