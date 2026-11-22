package io.github.dayz316.ji.nutrition.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealEntrySource;
import io.github.dayz316.ji.nutrition.api.NutritionModels.MealType;
import io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionConfidence;
import io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@TableName("meal_entry")
public class MealEntry {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID userId;
    public LocalDate mealDate;
    public MealType mealType;
    public String title;
    public OilLevel oilLevel;
    public MealEntrySource source;
    public NutritionConfidence confidence;
    public String rawInputSnapshot;
    public UUID workoutId;
    public UUID templateId;
    public BigDecimal caloriesKcal;
    public BigDecimal proteinG;
    public BigDecimal carbsG;
    public BigDecimal fatG;
    public String notes;
    public Long version;
    public Instant eatenAt;
    public Instant createdAt;
    public Instant updatedAt;

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public LocalDate getMealDate() {
        return mealDate;
    }

    public MealType getMealType() {
        return mealType;
    }

    public String getTitle() {
        return title;
    }

    public OilLevel getOilLevel() {
        return oilLevel;
    }

    public MealEntrySource getSource() {
        return source;
    }

    public NutritionConfidence getConfidence() {
        return confidence;
    }

    public String getRawInputSnapshot() {
        return rawInputSnapshot;
    }

    public UUID getWorkoutId() {
        return workoutId;
    }

    public UUID getTemplateId() {
        return templateId;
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

    public String getNotes() {
        return notes;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getEatenAt() {
        return eatenAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
