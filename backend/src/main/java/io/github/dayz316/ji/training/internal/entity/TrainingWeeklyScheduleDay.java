package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.TrainingModels.ScheduleDayType;

import java.util.UUID;

@TableName("training_weekly_schedule_day")
public class TrainingWeeklyScheduleDay {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID scheduleId;
    public Integer dayOfWeek;
    public ScheduleDayType dayType;
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    public UUID planId;
    public String label;
    public String notes;

    public UUID getId() {
        return id;
    }

    public UUID getScheduleId() {
        return scheduleId;
    }

    public Integer getDayOfWeek() {
        return dayOfWeek;
    }

    public ScheduleDayType getDayType() {
        return dayType;
    }

    public UUID getPlanId() {
        return planId;
    }

    public String getLabel() {
        return label;
    }

    public String getNotes() {
        return notes;
    }
}
