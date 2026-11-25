package io.github.dayz316.ji.nutrition.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionGoal;
import io.github.dayz316.ji.nutrition.api.NutritionModels.WeeklyReportStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@TableName("nutrition_weekly_report")
public class NutritionWeeklyReport {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public LocalDate weekStartDate;
    public String timeZone;
    public WeeklyReportStatus status;
    public Integer previousTdeeKcal;
    public Integer currentTdeeKcal;
    public Integer formulaTdeeKcal;
    public Integer averageIntakeKcal;
    public BigDecimal trendWeightStartKg;
    public BigDecimal trendWeightEndKg;
    public BigDecimal weeklyRateKg;
    public NutritionGoal goal;
    public Integer recommendedCaloriesKcal;
    public BigDecimal recommendedProteinG;
    public BigDecimal recommendedCarbsG;
    public BigDecimal recommendedFatG;
    public Integer targetDeltaKcal;
    public String summaryText;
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

    public WeeklyReportStatus getStatus() {
        return status;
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

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
