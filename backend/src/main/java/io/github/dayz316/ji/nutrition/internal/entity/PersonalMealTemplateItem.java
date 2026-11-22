package io.github.dayz316.ji.nutrition.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.math.BigDecimal;
import java.util.UUID;

@TableName("personal_meal_template_item")
public class PersonalMealTemplateItem {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID templateId;
    public Integer position;
    public String name;
    public BigDecimal estimatedGrams;
    public String portionLabel;
    public BigDecimal caloriesKcal;
    public BigDecimal proteinG;
    public BigDecimal carbsG;
    public BigDecimal fatG;
    public BigDecimal baseCaloriesKcal;
    public BigDecimal baseFatG;

    public UUID getId() {
        return id;
    }

    public UUID getTemplateId() {
        return templateId;
    }

    public Integer getPosition() {
        return position;
    }

    public String getName() {
        return name;
    }

    public BigDecimal getEstimatedGrams() {
        return estimatedGrams;
    }

    public String getPortionLabel() {
        return portionLabel;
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

    public BigDecimal getBaseCaloriesKcal() {
        return baseCaloriesKcal;
    }

    public BigDecimal getBaseFatG() {
        return baseFatG;
    }
}
