package io.github.dayz316.ji.nutrition.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionGoal;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@TableName("nutrition_profile")
public class NutritionProfile {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public NutritionGoal goal;
    public Integer targetCaloriesKcal;
    public BigDecimal targetProteinG;
    public BigDecimal targetCarbsG;
    public BigDecimal targetFatG;
    public Boolean trainingDayBonusEnabled;
    public Long version;
    public Instant createdAt;
    public Instant updatedAt;

    public UUID getUserId() {
        return userId;
    }

    public NutritionGoal getGoal() {
        return goal;
    }

    public Integer getTargetCaloriesKcal() {
        return targetCaloriesKcal;
    }

    public BigDecimal getTargetProteinG() {
        return targetProteinG;
    }

    public BigDecimal getTargetCarbsG() {
        return targetCarbsG;
    }

    public BigDecimal getTargetFatG() {
        return targetFatG;
    }

    public Boolean getTrainingDayBonusEnabled() {
        return trainingDayBonusEnabled;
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
