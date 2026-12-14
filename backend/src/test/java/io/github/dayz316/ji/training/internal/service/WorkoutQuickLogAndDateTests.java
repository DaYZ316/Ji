package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.QuickLogInput;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.SetType;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutDateInput;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus;
import io.github.dayz316.ji.training.internal.entity.TrainingOperation;
import io.github.dayz316.ji.training.internal.entity.TrainingPlan;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanExercise;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanSet;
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
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WorkoutQuickLogAndDateTests {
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
    }

    @Test
    void quickLogCopiesPlanTargetsWithoutBlockingActiveWorkoutAndSupportsReplay() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);
        var plans = mock(TrainingPlanService.class);
        var mesocycles = mock(TrainingMesocycleService.class);
        var service = createService(workouts, workoutExercises, workoutSets, rests, pauses,
            opMapper, users, exercises, plans, mesocycles);

        UUID userId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        UUID planExId = UUID.randomUUID();
        UUID exerciseId = UUID.randomUUID();

        var plan = new TrainingPlan();
        plan.id = planId;
        plan.userId = userId;
        plan.name = "上肢推力";
        plan.notes = "热身充分";
        plan.version = 2L;

        var planItem = new TrainingPlanExercise();
        planItem.id = planExId;
        planItem.planId = planId;
        planItem.exerciseId = exerciseId;
        planItem.position = 0;
        planItem.name = "杠铃卧推";
        planItem.recordType = RecordType.WEIGHT_REPS;
        planItem.snapshot = "{}";
        planItem.restSeconds = 90;
        planItem.notes = "沉肩";

        var warmupSet = new TrainingPlanSet();
        warmupSet.id = UUID.randomUUID();
        warmupSet.planExerciseId = planExId;
        warmupSet.position = 0;
        warmupSet.reps = 10;
        warmupSet.weight = new BigDecimal("40.0");
        warmupSet.setType = SetType.WARMUP;
        warmupSet.rpe = new BigDecimal("6.5");

        var workingSet = new TrainingPlanSet();
        workingSet.id = UUID.randomUUID();
        workingSet.planExerciseId = planExId;
        workingSet.position = 1;
        workingSet.reps = 8;
        workingSet.weight = new BigDecimal("80.0");
        workingSet.restSeconds = 120;
        workingSet.setType = SetType.NORMAL;
        workingSet.rpe = new BigDecimal("8.5");

        when(plans.loadForExecution(userId, planId, 2L))
            .thenReturn(new TrainingPlanService.ExecutionPlan(plan, List.of(planItem),
                Map.of(planExId, List.of(warmupSet, workingSet))));

        var insertedWorkouts = new java.util.ArrayList<Workout>();
        var insertedExercises = new java.util.ArrayList<WorkoutExercise>();
        var insertedSets = new java.util.ArrayList<WorkoutSet>();
        when(workouts.insert(any(Workout.class))).thenAnswer(inv -> {
            insertedWorkouts.add(inv.getArgument(0));
            return 1;
        });
        when(workoutExercises.insert(any(WorkoutExercise.class))).thenAnswer(inv -> {
            insertedExercises.add(inv.getArgument(0));
            return 1;
        });
        when(workoutSets.insert(any(WorkoutSet.class))).thenAnswer(inv -> {
            insertedSets.add(inv.getArgument(0));
            return 1;
        });
        when(workouts.selectOne(any())).thenAnswer(inv -> insertedWorkouts.isEmpty() ? null : insertedWorkouts.getLast());
        when(workoutExercises.selectList(any())).thenAnswer(inv -> List.copyOf(insertedExercises));
        when(workoutSets.selectList(any())).thenAnswer(inv -> List.copyOf(insertedSets));
        when(workoutSets.previousSets(any(), any(), any())).thenReturn(List.of());
        when(exercises.localizedName(any(), isNull(Detail.class))).thenReturn("杠铃卧推");
        when(rests.selectList(any())).thenReturn(List.of());
        when(pauses.selectList(any())).thenReturn(List.of());

        UUID opId = UUID.randomUUID();
        var input = new QuickLogInput(opId, NOW.minusSeconds(2), planId, 2L,
            LocalDate.of(2026, 12, 10), "Asia/Shanghai");

        var session = service.quickLog(userId, input);
        verify(workouts, times(1)).insert(any(Workout.class));
        verify(workoutSets, times(2)).insert(any(WorkoutSet.class));
        verify(mesocycles, never()).currentWeekFor(any(), any());
        verify(rests, never()).insert(any(WorkoutRest.class));
        verify(pauses, never()).insert(any(WorkoutPause.class));

        var savedWorkout = insertedWorkouts.getFirst();
        assertEquals(WorkoutStatus.COMPLETED, savedWorkout.status);
        assertTrue(Boolean.TRUE.equals(savedWorkout.quickLogged));
        assertEquals(savedWorkout.startedAt, savedWorkout.endedAt);
        assertEquals(LocalDate.of(2026, 12, 10),
            savedWorkout.startedAt.atZone(java.time.ZoneId.of("Asia/Shanghai")).toLocalDate());
        assertTrue(session.quickLogged());

        var savedSets = insertedSets;
        assertEquals(SetStatus.COMPLETED, savedSets.get(0).status);
        assertEquals(SetType.WARMUP, savedSets.get(0).setType);
        assertNull(savedSets.get(0).rpe);
        assertEquals(new BigDecimal("40.0"), savedSets.get(0).weight);
        assertEquals(10, savedSets.get(0).reps);

        assertEquals(SetStatus.COMPLETED, savedSets.get(1).status);
        assertEquals(SetType.NORMAL, savedSets.get(1).setType);
        assertEquals(new BigDecimal("8.5"), savedSets.get(1).rpe);
        assertEquals(new BigDecimal("80.0"), savedSets.get(1).weight);
        assertEquals(120, savedSets.get(1).restSeconds);

        // Idempotent replay skips duplicate writes.
        var opCaptor = ArgumentCaptor.forClass(TrainingOperation.class);
        verify(opMapper, times(1)).insert(opCaptor.capture());
        when(opMapper.selectById(opId)).thenReturn(opCaptor.getValue());
        service.quickLog(userId, input);
        verify(workouts, times(1)).insert(any(Workout.class));

        // Altered payload reusing operationId fails with conflict.
        var altered = new QuickLogInput(opId, NOW.minusSeconds(2), planId, 2L,
            LocalDate.of(2026, 12, 11), "Asia/Shanghai");
        var conflict = assertThrows(ApiProblem.class, () -> service.quickLog(userId, altered));
        assertEquals("TRAINING_OPERATION_CONFLICT", conflict.code);
    }

    @Test
    void quickLogRejectsEmptyPlanAndFutureDate() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);
        var plans = mock(TrainingPlanService.class);
        var service = createService(workouts, workoutExercises, workoutSets, rests, pauses,
            opMapper, users, exercises, plans, mock(TrainingMesocycleService.class));

        UUID userId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        var plan = new TrainingPlan();
        plan.id = planId;
        plan.version = 0L;
        when(plans.loadForExecution(userId, planId, 0L))
            .thenReturn(new TrainingPlanService.ExecutionPlan(plan, List.of(), Map.of()));

        var empty = assertThrows(ApiProblem.class, () -> service.quickLog(userId,
            new QuickLogInput(UUID.randomUUID(), NOW, planId, 0L, LocalDate.of(2026, 12, 14), "UTC")));
        assertEquals("TRAINING_EMPTY_PLAN", empty.code);

        var future = assertThrows(ApiProblem.class, () -> service.quickLog(userId,
            new QuickLogInput(UUID.randomUUID(), NOW, planId, 0L, LocalDate.of(2026, 12, 15), "UTC")));
        assertEquals("TRAINING_INVALID", future.code);
    }

    @Test
    @SuppressWarnings("unchecked")
    void updateDateSupportsAllFinishedStatusesShiftsAllTimestampsAndClampsToday() {
        var workouts = mock(WorkoutMapper.class);
        var workoutExercises = mock(WorkoutExerciseMapper.class);
        var workoutSets = mock(WorkoutSetMapper.class);
        var rests = mock(WorkoutRestMapper.class);
        var pauses = mock(WorkoutPauseMapper.class);
        var opMapper = mock(TrainingOperationMapper.class);
        var users = mock(UserDirectory.class);
        var exercises = mock(TrainingExerciseSupport.class);
        var service = createService(workouts, workoutExercises, workoutSets, rests, pauses,
            opMapper, users, exercises, mock(TrainingPlanService.class), mock(TrainingMesocycleService.class));

        UUID userId = UUID.randomUUID();
        UUID workoutId = UUID.randomUUID();
        UUID exerciseRowId = UUID.randomUUID();

        // Active workout rejected.
        var active = workout(workoutId, userId, WorkoutStatus.IN_PROGRESS, 1L,
            Instant.parse("2026-12-14T08:00:00Z"), null);
        when(workouts.selectOne(any())).thenReturn(active);
        var stillActive = assertThrows(ApiProblem.class, () -> service.updateDate(userId, workoutId,
            new WorkoutDateInput(UUID.randomUUID(), NOW, 1L, LocalDate.of(2026, 12, 10), "UTC")));
        assertEquals("TRAINING_STILL_ACTIVE", stillActive.code);

        // Abandoned workout allowed.
        var abandoned = workout(workoutId, userId, WorkoutStatus.ABANDONED, 2L,
            Instant.parse("2026-12-12T08:00:00Z"), Instant.parse("2026-12-12T08:30:00Z"));
        var ex = new WorkoutExercise();
        ex.id = exerciseRowId;
        ex.workoutId = workoutId;
        ex.exerciseId = UUID.randomUUID();
        ex.recordType = RecordType.WEIGHT_REPS;
        ex.name = "深蹲";
        ex.restSeconds = 90;

        var set = new WorkoutSet();
        set.id = UUID.randomUUID();
        set.workoutExerciseId = exerciseRowId;
        set.position = 0;
        set.status = SetStatus.COMPLETED;
        set.restSeconds = 90;
        set.startedAt = Instant.parse("2026-12-12T08:01:00Z");
        set.completedAt = Instant.parse("2026-12-12T08:02:00Z");

        var rest = new WorkoutRest();
        rest.id = UUID.randomUUID();
        rest.workoutId = workoutId;
        rest.targetSeconds = 90;
        rest.startedAt = Instant.parse("2026-12-12T08:02:00Z");
        rest.endedAt = Instant.parse("2026-12-12T08:03:30Z");
        rest.actualSeconds = new BigDecimal("90.000");

        var pause = new WorkoutPause();
        pause.id = UUID.randomUUID();
        pause.workoutId = workoutId;
        pause.startedAt = Instant.parse("2026-12-12T08:10:00Z");
        pause.endedAt = Instant.parse("2026-12-12T08:12:00Z");

        var reloaded = workout(workoutId, userId, WorkoutStatus.ABANDONED, 3L,
            Instant.parse("2026-12-08T08:00:00Z"), Instant.parse("2026-12-08T08:30:00Z"));
        when(workouts.selectOne(any())).thenReturn(abandoned, reloaded);
        when(workoutExercises.selectList(any())).thenReturn(List.of(ex));
        when(workoutSets.selectList(any())).thenReturn(List.of(set));
        when(workoutSets.previousSets(any(), any(), any())).thenReturn(List.of());
        when(rests.selectList(any())).thenReturn(List.of(rest));
        when(pauses.selectList(any())).thenReturn(List.of(pause));
        when(exercises.localizedName(any(), isNull(Detail.class))).thenReturn("深蹲");

        var updated = service.updateDate(userId, workoutId, new WorkoutDateInput(
            UUID.randomUUID(), NOW, 2L, LocalDate.of(2026, 12, 8), "UTC"));
        assertEquals(3L, updated.version());
        assertEquals(Duration.ofMinutes(30), Duration.between(updated.startedAt(), updated.endedAt()));
        verify(workoutSets, times(1)).update(isNull(), any(LambdaUpdateWrapper.class));
        verify(rests, times(1)).update(isNull(), any(LambdaUpdateWrapper.class));
        verify(pauses, times(1)).update(isNull(), any(LambdaUpdateWrapper.class));
        verify(workouts, times(1)).update(isNull(), any(LambdaUpdateWrapper.class));

        // Moving an evening endedEarly workout to today (10:00Z) clamps endedAt <= NOW.
        var endedEarly = workout(workoutId, userId, WorkoutStatus.ENDED_EARLY, 4L,
            Instant.parse("2026-12-10T22:00:00Z"), Instant.parse("2026-12-10T22:40:00Z"));
        when(workouts.selectOne(any())).thenReturn(endedEarly);
        service.updateDate(userId, workoutId, new WorkoutDateInput(
            UUID.randomUUID(), NOW, 4L, LocalDate.of(2026, 12, 14), "UTC"));
        assertEquals(Instant.parse("2026-12-14T09:20:00Z"), endedEarly.startedAt);
        assertEquals(NOW, endedEarly.endedAt);
    }

    private static Workout workout(UUID id, UUID userId, WorkoutStatus status, long version,
                                   Instant startedAt, Instant endedAt) {
        var w = new Workout();
        w.id = id;
        w.userId = userId;
        w.name = "测试训练";
        w.notes = "";
        w.status = status;
        w.version = version;
        w.startedAt = startedAt;
        w.endedAt = endedAt;
        w.lastEventAt = endedAt != null ? endedAt : startedAt;
        w.receivedAt = w.lastEventAt;
        w.quickLogged = false;
        return w;
    }

    private static WorkoutService createService(WorkoutMapper workouts, WorkoutExerciseMapper workoutExercises,
                                                WorkoutSetMapper workoutSets, WorkoutRestMapper rests,
                                                WorkoutPauseMapper pauses, TrainingOperationMapper opMapper,
                                                UserDirectory users, TrainingExerciseSupport exercises,
                                                TrainingPlanService plans, TrainingMesocycleService mesocycles) {
        var operations = new TrainingOperations(opMapper, users, CLOCK, JsonMapper.builder().build());
        return new WorkoutService(workouts, workoutExercises, workoutSets, rests, pauses,
            plans, mesocycles, operations, exercises, CLOCK);
    }
}
