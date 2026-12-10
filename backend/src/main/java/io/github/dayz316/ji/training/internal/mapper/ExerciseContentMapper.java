package io.github.dayz316.ji.training.internal.mapper;

import io.github.dayz316.ji.training.api.ExerciseModels.Translation;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.UUID;

@Mapper
public interface ExerciseContentMapper {
    @Select("""
        <script>select exercise_id,locale,name,instructions,tips,mistakes from exercise_translation where exercise_id in
        <foreach collection="ids" item="id" open="(" separator="," close=")">#{id}</foreach></script>
        """)
    List<TextRow> texts(@Param("ids") List<UUID> ids);

    @Select("""
        <script>select exercise_id,locale,name from exercise_translation where exercise_id in
        <foreach collection="ids" item="id" open="(" separator="," close=")">#{id}</foreach></script>
        """)
    List<NameRow> names(@Param("ids") List<UUID> ids);

    @Select("""
        <script>select exercise_id,source,source_id,difficulty,revision from exercise_source where exercise_id in
        <foreach collection="ids" item="id" open="(" separator="," close=")">#{id}</foreach></script>
        """)
    List<SourceRow> sources(@Param("ids") List<UUID> ids);

    @Insert("""
        insert into exercise_translation(exercise_id,locale,name,instructions,tips,mistakes)
        values(#{id},#{locale},#{text.name},#{text.instructions},#{text.tips},#{text.mistakes})
        on conflict(exercise_id,locale) do update set name=excluded.name,instructions=excluded.instructions,
            tips=excluded.tips,mistakes=excluded.mistakes
        """)
    void save(@Param("id") UUID id, @Param("locale") String locale, @Param("text") Translation text);

    record TextRow(UUID exerciseId, String locale, String name, String instructions, String tips, String mistakes) {
        public Translation content() {
            return new Translation(name, instructions, tips, mistakes);
        }
    }

    record NameRow(UUID exerciseId, String locale, String name) {
    }

    record SourceRow(UUID exerciseId, String source, String sourceId, Integer difficulty, String revision) {
    }
}
