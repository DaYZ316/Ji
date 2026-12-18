package io.github.dayz316.ji.training.internal.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.SetType;
import io.github.dayz316.ji.training.internal.entity.WorkoutSet;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Mapper
public interface WorkoutSetMapper extends BaseMapper<WorkoutSet> {
    // Fixed storage codes: workout COMPLETED=2, ENDED_EARLY=3; set COMPLETED=2.
    @Select("""
        <script>
        select distinct on (e.exercise_id, s.position)
            e.exercise_id, s.position, s.reps, s.weight, s.duration_seconds, s.distance_meters, s.rpe, s.completed_at
        from workout_set s
        join workout_exercise e on e.id = s.workout_exercise_id
        join workout w on w.id = e.workout_id
        where w.user_id = #{user}
            and w.id &lt;&gt; #{currentWorkoutId}
            and w.status in (2, 3)
            and s.status = 2
            and e.exercise_id in
            <foreach collection="exerciseIds" item="id" open="(" separator="," close=")">#{id}</foreach>
        order by e.exercise_id, s.position, w.started_at desc, s.completed_at desc
        </script>
        """)
    List<PreviousSetRow> previousSets(@Param("user") UUID user,
                                      @Param("currentWorkoutId") UUID currentWorkoutId,
                                      @Param("exerciseIds") List<UUID> exerciseIds);

    // Fixed storage codes: workout COMPLETED=2, ENDED_EARLY=3; set COMPLETED=2; set_type WARMUP=1.
    @Select("""
        <script>
        select e.exercise_id, e.record_type, s.weight, s.reps
        from workout_set s
        join workout_exercise e on e.id = s.workout_exercise_id
        join workout w on w.id = e.workout_id
        where w.user_id = #{user}
            and w.id &lt;&gt; #{workoutId}
            and w.started_at &lt; #{startedAt}
            and w.status in (2, 3)
            and s.status = 2
            and s.set_type &lt;&gt; 1
            and e.exercise_id in
            <foreach collection="exerciseIds" item="id" open="(" separator="," close=")">#{id}</foreach>
        </script>
        """)
    List<PriorSetFact> priorEffectiveSets(@Param("user") UUID user,
                                            @Param("workoutId") UUID workoutId,
                                            @Param("startedAt") Instant startedAt,
                                            @Param("exerciseIds") List<UUID> exerciseIds);

    // Fixed storage codes: workout COMPLETED=2, ENDED_EARLY=3; set COMPLETED=2.
    @Select("""
        select w.id as workout_id, w.started_at, e.record_type, s.position, s.set_type,
               s.reps, s.weight, s.duration_seconds, s.distance_meters, s.rpe
        from workout_set s
        join workout_exercise e on e.id = s.workout_exercise_id
        join workout w on w.id = e.workout_id
        where w.user_id = #{user}
            and w.status in (2, 3)
            and e.exercise_id = #{exerciseId}
            and s.status = 2
        order by w.started_at desc, e.position desc, s.position desc
        """)
    List<ExerciseSetHistoryRow> exerciseCompletedSets(@Param("user") UUID user, @Param("exerciseId") UUID exerciseId);

    // Fixed storage codes: workout COMPLETED=2, ENDED_EARLY=3; set COMPLETED=2; set_type WARMUP=1.
    @Select("""
        select w.id as workout_id, w.started_at, w.ended_at, e.snapshot
        from workout_set s
        join workout_exercise e on e.id = s.workout_exercise_id
        join workout w on w.id = e.workout_id
        where w.user_id = #{user}
            and w.status in (2, 3)
            and w.started_at >= #{since}
            and s.status = 2
            and s.set_type <> 1
        """)
    List<EffectiveMuscleSetRow> effectiveSetsSince(@Param("user") UUID user, @Param("since") Instant since);

    record PreviousSetRow(UUID exerciseId, int position, Integer reps, BigDecimal weight,
                          BigDecimal durationSeconds, BigDecimal distanceMeters,
                          BigDecimal rpe, Instant completedAt) {
    }

    record PriorSetFact(UUID exerciseId, RecordType recordType, BigDecimal weight, Integer reps) {
    }

    record ExerciseSetHistoryRow(UUID workoutId, Instant startedAt, RecordType recordType, int position,
                                 SetType setType, Integer reps, BigDecimal weight, BigDecimal durationSeconds,
                                 BigDecimal distanceMeters, BigDecimal rpe) {
    }

    record EffectiveMuscleSetRow(UUID workoutId, Instant startedAt, Instant endedAt, String snapshot) {
    }

    // Fixed storage codes: workout COMPLETED=2, ENDED_EARLY=3; set COMPLETED=2; set_type WARMUP=1.
    @Select("""
        select w.id as workout_id, w.started_at, w.ended_at,
               e.record_type, e.snapshot, s.weight, s.reps
        from workout_set s
        join workout_exercise e on e.id = s.workout_exercise_id
        join workout w on w.id = e.workout_id
        where w.user_id = #{user}
            and w.status in (2, 3)
            and w.started_at >= #{start}
            and w.started_at < #{end}
            and s.status = 2
            and s.set_type <> 1
        """)
    List<DailyLoadSetRow> dailyLoadSets(@Param("user") UUID user, @Param("start") Instant start,
                                        @Param("end") Instant end);

    record DailyLoadSetRow(UUID workoutId, Instant startedAt, Instant endedAt, RecordType recordType,
                           String snapshot, BigDecimal weight, Integer reps) {
    }

    // Fixed storage codes: workout COMPLETED=2, ENDED_EARLY=3; set COMPLETED=2; set_type WARMUP=1.
    @Select("""
        select distinct on (e.exercise_id)
            e.exercise_id, e.record_type, s.reps, s.weight, s.duration_seconds, s.distance_meters, s.completed_at
        from workout_set s
        join workout_exercise e on e.id = s.workout_exercise_id
        join workout w on w.id = e.workout_id
        where w.user_id = #{user}
            and w.id <> #{currentWorkoutId}
            and w.status in (2, 3)
            and w.started_at >= #{since}
            and s.status = 2
            and s.set_type <> 1
        order by e.exercise_id, w.started_at desc, s.completed_at desc, s.position desc
        """)
    List<RecentExerciseRow> recentCompletedByExercise(@Param("user") UUID user,
                                                      @Param("currentWorkoutId") UUID currentWorkoutId,
                                                      @Param("since") Instant since);

    record RecentExerciseRow(UUID exerciseId, RecordType recordType, Integer reps, BigDecimal weight,
                             BigDecimal durationSeconds, BigDecimal distanceMeters, Instant completedAt) {
    }
}
