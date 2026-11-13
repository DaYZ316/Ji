package io.github.dayz316.ji.training.internal.mapper;

import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface ExerciseMapper extends BaseMapper<Exercise> {
    @Select("""
        <script>select exercise_catalog.* from exercise_catalog ${ew.customSqlSegment}
        order by case
            when normalized_name=#{term} or normalized_english_name=#{term}
                or exists(select 1 from exercise_translation text where text.exercise_id=exercise_catalog.id and lower(text.name)=#{term}) then 0
            when position(#{term} in normalized_name)>0 or position(#{term} in normalized_english_name)>0
                or exists(select 1 from exercise_translation text where text.exercise_id=exercise_catalog.id and position(#{term} in lower(text.name))>0) then 1
            else 2 end, normalized_name,id</script>
        """)
    IPage<Exercise> search(IPage<Exercise> page, @Param("ew") Wrapper<Exercise> filter, @Param("term") String term);
}
