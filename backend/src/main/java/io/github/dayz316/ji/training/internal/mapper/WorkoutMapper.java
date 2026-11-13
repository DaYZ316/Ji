package io.github.dayz316.ji.training.internal.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import io.github.dayz316.ji.training.api.TrainingModels.CalendarDay;
import io.github.dayz316.ji.training.internal.entity.Workout;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Mapper
public interface WorkoutMapper extends BaseMapper<Workout> {
    /**
     * One aggregate for the current history page; set COMPLETED=2.
     */
    @Select("""
        <script>
        select e.workout_id, count(s.id) filter (where s.status=2) as completed_sets, count(s.id) as total_sets
        from workout_exercise e join workout_set s on s.workout_exercise_id=e.id
        where e.workout_id in
        <foreach collection="ids" item="id" open="(" separator="," close=")">#{id}</foreach>
        group by e.workout_id
        </script>
        """)
    List<SetCountRow> setCounts(@Param("ids") List<UUID> ids);

    // Fixed storage codes: workout COMPLETED=2, ENDED_EARLY=3, ABANDONED=4; set COMPLETED=2.
    @Select("""
        with entries as (
            select w.id, w.started_at, w.status, count(s.id) filter (where s.status=2) as completed_sets
            from workout w
            left join workout_exercise e on e.workout_id=w.id
            left join workout_set s on s.workout_exercise_id=e.id
            where w.user_id=#{user} and w.status in (2,3,4)
                and w.started_at >= #{start} and w.started_at < #{end}
            group by w.id, w.started_at, w.status
        )
        select to_char(started_at at time zone #{zone},'YYYY-MM-DD') as date,
            count(*) as record_count,
            count(*) filter (where status=2) as completed,
            count(*) filter (where status=3) as ended_early,
            count(*) filter (where status=4) as abandoned,
            sum(completed_sets)::bigint as completed_sets
        from entries group by date order by date
        """)
    List<CalendarDay> calendar(@Param("user") UUID user, @Param("start") Instant start,
                               @Param("end") Instant end, @Param("zone") String zone);

    record SetCountRow(UUID workoutId, long completedSets, long totalSets) {
    }
}
