package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.TrainingModels.MesocycleStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@TableName("training_mesocycle")
public class TrainingMesocycle {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public UUID scheduleId;
    public String name;
    public String goal;
    public MesocycleStatus status;
    public Integer durationWeeks;
    public LocalDate startDate;
    public String timeZone;
    public Boolean deloadFinalWeek;
    public String notes;
    public Long version;
    public Instant createdAt;
    public Instant updatedAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public UUID getScheduleId() {
        return scheduleId;
    }

    public String getName() {
        return name;
    }

    public String getGoal() {
        return goal;
    }

    public MesocycleStatus getStatus() {
        return status;
    }

    public Integer getDurationWeeks() {
        return durationWeeks;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public String getTimeZone() {
        return timeZone;
    }

    public Boolean getDeloadFinalWeek() {
        return deloadFinalWeek;
    }

    public String getNotes() {
        return notes;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
