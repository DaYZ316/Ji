package io.github.dayz316.ji.training.internal.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import io.github.dayz316.ji.training.internal.entity.TrainingPlanExercise;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.UUID;

@Mapper
public interface TrainingPlanExerciseMapper extends BaseMapper<TrainingPlanExercise> {
    /**
     * One grouped count for the current plan summaries; ids stay bound parameters.
     */
    @Select("""
        <script>
        select plan_id, count(*) as exercise_count
        from training_plan_exercise
        where plan_id in
        <foreach collection="ids" item="id" open="(" separator="," close=")">#{id}</foreach>
        group by plan_id
        </script>
        """)
    List<PlanExerciseCount> counts(@Param("ids") List<UUID> ids);

    record PlanExerciseCount(UUID planId, long exerciseCount) {
    }
}
