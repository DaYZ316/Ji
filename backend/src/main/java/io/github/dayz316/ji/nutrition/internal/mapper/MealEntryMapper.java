package io.github.dayz316.ji.nutrition.internal.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import io.github.dayz316.ji.nutrition.internal.entity.MealEntry;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Mapper
public interface MealEntryMapper extends BaseMapper<MealEntry> {
    @Select("""
        select meal_date, count(*)::int as meal_count, coalesce(sum(calories_kcal), 0)::int as calories_kcal
        from meal_entry
        where user_id = #{user} and meal_date >= #{start} and meal_date < #{end}
        group by meal_date
        order by meal_date
        """)
    List<CalendarRow> calendar(@Param("user") UUID user, @Param("start") LocalDate start,
                               @Param("end") LocalDate end);

    @Select("""
        select meal_date, count(*)::int as meal_count, coalesce(sum(calories_kcal), 0)::int as calories_kcal
        from meal_entry
        where user_id = #{user} and meal_date >= #{start} and meal_date <= #{end}
        group by meal_date
        order by meal_date
        """)
    List<CalendarRow> selectDailyTotalsInRange(@Param("user") UUID user, @Param("start") LocalDate start,
                                               @Param("end") LocalDate end);

    record CalendarRow(LocalDate mealDate, int mealCount, int caloriesKcal) {
    }
}
