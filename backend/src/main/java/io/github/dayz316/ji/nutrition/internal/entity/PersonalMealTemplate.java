package io.github.dayz316.ji.nutrition.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@TableName("personal_meal_template")
public class PersonalMealTemplate {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public String name;
    public MealType defaultMealType;
    public OilLevel oilLevel;
    public BigDecimal caloriesKcal;
    public BigDecimal proteinG;
    public BigDecimal carbsG;
    public BigDecimal fatG;
    public Integer useCount;
    public Instant lastUsedAt;
    public Long version;
    public Instant createdAt;
    public Instant updatedAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getName() {
        return name;
    }

    public MealType getDefaultMealType() {
        return defaultMealType;
    }

    public OilLevel getOilLevel() {
        return oilLevel;
    }

    public BigDecimal getCaloriesKcal() {
        return caloriesKcal;
    }

    public BigDecimal getProteinG() {
        return proteinG;
    }

    public BigDecimal getCarbsG() {
        return carbsG;
    }

    public BigDecimal getFatG() {
        return fatG;
    }

    public Integer getUseCount() {
        return useCount;
    }

    public Instant getLastUsedAt() {
        return lastUsedAt;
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
