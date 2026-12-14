package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.Action;
import io.github.dayz316.ji.training.api.TrainingModels.Command;
import io.github.dayz316.ji.training.api.TrainingModels.CommandBatch;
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
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WorkoutBatchCommandTests {
    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");
    private static final Clock CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    @BeforeAll
    static void initMybatisTables() {
        var assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, Workout.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutExercise.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutSet.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutRest.class);
        TableInfoHelper.initTableInfo(assistant, WorkoutPause.class);
        TableInfoHelper.initTableInfo(assistant, TrainingOperation.class);
    }

    @Test
    void commandBatchExecutesMultiSetAndFinishWithSingleLockAndIdempotentReplay() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID workoutExerciseId = UUID.randomUUID();
        UUID set1Id = UUID.randomUUID();
        UUID set2Id = UUID.randomUUID();

        var workout = new Workout();
        workout.id = workoutId;
        workout.userId = userId;
        workout.name = "推胸训练";
        workout.notes = "";
        workout.status = WorkoutStatus.IN_PROGRESS;
        workout.version = 0L;
        workout.startedAt = NOW.minusSeconds(120);
        workout.lastEventAt = workout.startedAt;
        workout.receivedAt = workout.startedAt;
        workout.quickLogged = false;

        var exercise = new WorkoutExercise();
        exercise.id = workoutExerciseId;
        exercise.workoutId = workoutId;
        exercise.exerciseId = UUID.randomUUID();
        exercise.position = 0;
        exercise.name = "杠铃卧推";
        exercise.recordType = RecordType.WEIGHT_REPS;
        exercise.restSeconds = 90;
        exercise.notes = "";

        var set1 = makeSet(set1Id, workoutExerciseId, 0);
        var set2 = makeSet(set2Id, workoutExerciseId, 1);
        var restRows = new ArrayList<WorkoutRest>();
        var storedOps = new HashMap<UUID, TrainingOperation>();

        when(workouts.selectOne(any())).thenReturn(workout);
        when(workoutExercises.selectList(any())).thenReturn(List.of(exercise));
        when(workoutSets.selectList(any())).thenReturn(List.of(set1, set2));
        when(workoutSets.previousSets(any(), any(), any())).thenReturn(List.of());
        when(rests.selectList(any())).thenAnswer(inv -> List.copyOf(restRows));
        when(pauses.selectList(any())).thenReturn(List.of());
        when(exercises.localizedName(any(), isNull(Detail.class))).thenReturn("杠铃卧推");

        when(rests.insert(any(WorkoutRest.class))).thenAnswer(inv -> {
            restRows.add(inv.getArgument(0));
            return 1;
        });
        when(rests.updateById(any(WorkoutRest.class))).thenReturn(1);
        when(workoutSets.updateById(any(WorkoutSet.class))).thenReturn(1);
        when(workouts.updateById(any(Workout.class))).thenReturn(1);
        when(opMapper.selectById(any())).thenAnswer(inv -> storedOps.get(inv.getArgument(0)));
        when(opMapper.insert(any(TrainingOperation.class))).thenAnswer(inv -> {
            TrainingOperation op = inv.getArgument(0);
            storedOps.put(op.id, op);
            return 1;
        });

        var operations = new TrainingOperations(opMapper, users, CLOCK, JsonMapper.builder().build());
        var service = new WorkoutService(workouts, workoutExercises, workoutSets, rests, pauses,
            mock(TrainingPlanService.class), mock(TrainingMesocycleService.class), operations, exercises, CLOCK);

        var op1 = UUID.randomUUID();
        var op2 = UUID.randomUUID();
        var op3 = UUID.randomUUID();
        var op4 = UUID.randomUUID();
        var op5 = UUID.randomUUID();

        var batch = new CommandBatch(List.of(
            new Command(op1, NOW.minusSeconds(60), 0L, Action.START_SET, set1Id, null, null, null, null, null),
            new Command(op2, NOW.minusSeconds(50), 1L, Action.COMPLETE_SET, set1Id, null,
                new Values(8, new BigDecimal("80"), null, null), null, null, null),
            new Command(op3, NOW.minusSeconds(40), 2L, Action.START_SET, set2Id, null, null, null, null, null),
            new Command(op4, NOW.minusSeconds(30), 3L, Action.COMPLETE_SET, set2Id, null,
                new Values(8, new BigDecimal("80"), null, null), null, null, null),
            new Command(op5, NOW.minusSeconds(20), 4L, Action.FINISH, null, null, null, null, null, null)
        ));

        var session = service.commandBatch(userId, workoutId, batch);
        verify(users, times(1)).lockExisting(userId);
        verify(workouts, times(5)).updateById(any(Workout.class));
        assertEquals(WorkoutStatus.COMPLETED, session.status());
        assertEquals(5L, session.version());
        assertEquals(SetStatus.COMPLETED, session.exercises().getFirst().sets().get(0).status());
        assertEquals(SetStatus.COMPLETED, session.exercises().getFirst().sets().get(1).status());
        assertEquals(1, session.rests().size());
        assertNotNull(session.rests().getFirst().endedAt());
        assertEquals(5, storedOps.size());

        // Replaying the full batch or a single command from the batch is idempotent.
        var replayed = service.commandBatch(userId, workoutId, batch);
        assertEquals(5L, replayed.version());
        assertEquals(WorkoutStatus.COMPLETED, replayed.status());
        verify(workouts, times(5)).updateById(any(Workout.class));

        var singleReplay = service.command(userId, workoutId, batch.commands().getFirst());
        assertEquals(5L, singleReplay.version());
        verify(workouts, times(5)).updateById(any(Workout.class));

        // Reusing an operationId with altered payload throws TRAINING_OPERATION_CONFLICT.
        var altered = new Command(op2, NOW.minusSeconds(50), 1L, Action.COMPLETE_SET, set1Id, null,
            new Values(10, new BigDecimal("80"), null, null), null, null, null);
        var conflict = assertThrows(ApiProblem.class, () -> service.command(userId, workoutId, altered));
        assertEquals("TRAINING_OPERATION_CONFLICT", conflict.code);
    }

    @Test
    void commandBatchRejectsInvalidMidBatchCommandWithoutRememberingFailedOperation() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID workoutExerciseId = UUID.randomUUID();
        UUID set1Id = UUID.randomUUID();
        UUID set2Id = UUID.randomUUID();

        var workout = new Workout();
        workout.id = workoutId;
        workout.userId = userId;
        workout.name = "推胸训练";
        workout.notes = "";
        workout.status = WorkoutStatus.IN_PROGRESS;
        workout.version = 0L;
        workout.startedAt = NOW.minusSeconds(120);
        workout.lastEventAt = workout.startedAt;
        workout.receivedAt = workout.startedAt;
        workout.quickLogged = false;

        var exercise = new WorkoutExercise();
        exercise.id = workoutExerciseId;
        exercise.workoutId = workoutId;
        exercise.exerciseId = UUID.randomUUID();
        exercise.position = 0;
        exercise.name = "杠铃卧推";
        exercise.recordType = RecordType.WEIGHT_REPS;
        exercise.restSeconds = 90;
        exercise.notes = "";

        var set1 = makeSet(set1Id, workoutExerciseId, 0);
        var set2 = makeSet(set2Id, workoutExerciseId, 1);
        var storedOps = new HashMap<UUID, TrainingOperation>();

        when(workouts.selectOne(any())).thenReturn(workout);
        when(workoutExercises.selectList(any())).thenReturn(List.of(exercise));
        when(workoutSets.selectList(any())).thenReturn(List.of(set1, set2));
        when(rests.selectList(any())).thenReturn(List.of());
        when(pauses.selectList(any())).thenReturn(List.of());
        when(opMapper.selectById(any())).thenAnswer(inv -> storedOps.get(inv.getArgument(0)));
        when(opMapper.insert(any(TrainingOperation.class))).thenAnswer(inv -> {
            TrainingOperation op = inv.getArgument(0);
            storedOps.put(op.id, op);
            return 1;
        });

        var operations = new TrainingOperations(opMapper, users, CLOCK, JsonMapper.builder().build());
        var service = new WorkoutService(workouts, workoutExercises, workoutSets, rests, pauses,
            mock(TrainingPlanService.class), mock(TrainingMesocycleService.class), operations, exercises, CLOCK);

        var opFinish = UUID.randomUUID();
        var batch = new CommandBatch(List.of(
            new Command(UUID.randomUUID(), NOW.minusSeconds(60), 0L, Action.START_SET, set1Id, null, null, null, null, null),
            new Command(UUID.randomUUID(), NOW.minusSeconds(50), 1L, Action.COMPLETE_SET, set1Id, null,
                new Values(8, new BigDecimal("80"), null, null), null, null, null),
            new Command(opFinish, NOW.minusSeconds(40), 2L, Action.FINISH, null, null, null, null, null, null)
        ));

        var incomplete = assertThrows(ApiProblem.class, () -> service.commandBatch(userId, workoutId, batch));
        assertEquals("TRAINING_INCOMPLETE", incomplete.code);
        assertEquals(null, storedOps.get(opFinish));
    }

    private static WorkoutSet makeSet(UUID id, UUID workoutExerciseId, int position) {
        var s = new WorkoutSet();
        s.id = id;
        s.workoutExerciseId = workoutExerciseId;
        s.position = position;
        s.status = SetStatus.PENDING;
        s.targetReps = 8;
        s.targetWeight = new BigDecimal("80");
        s.restSeconds = 90;
        s.setType = SetType.NORMAL;
        return s;
    }
}
