package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.TrainingModels.ProgressionStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@TableName("training_weekly_progression")
public class TrainingWeeklyProgression {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public LocalDate weekStartDate;
    public UUID mesocycleId;
    public ProgressionStatus status;
    public String summaryText;
    public String suggestionsJson;
    public Instant appliedAt;
    public Instant dismissedAt;
    public Long version;
    public Instant createdAt;
    public Instant updatedAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public LocalDate getWeekStartDate() {
        return weekStartDate;
    }

    public UUID getMesocycleId() {
        return mesocycleId;
    }

    public ProgressionStatus getStatus() {
        return status;
    }

    public String getSummaryText() {
        return summaryText;
    }

    public String getSuggestionsJson() {
        return suggestionsJson;
    }

    public Instant getAppliedAt() {
        return appliedAt;
    }

    public Instant getDismissedAt() {
        return dismissedAt;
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
