package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.TrainingModels.MesocycleWeekPhase;

import java.math.BigDecimal;
import java.util.UUID;

@TableName("training_mesocycle_week")
public class TrainingMesocycleWeek {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID mesocycleId;
    public Integer weekNumber;
    public MesocycleWeekPhase phase;
    public BigDecimal targetRir;
    public BigDecimal volumeMultiplier;
    public BigDecimal intensityMultiplier;
    public String notes;

    public UUID getId() {
        return id;
    }

    public UUID getMesocycleId() {
        return mesocycleId;
    }

    public Integer getWeekNumber() {
        return weekNumber;
    }

    public MesocycleWeekPhase getPhase() {
        return phase;
    }

    public BigDecimal getTargetRir() {
        return targetRir;
    }

    public BigDecimal getVolumeMultiplier() {
        return volumeMultiplier;
    }

    public BigDecimal getIntensityMultiplier() {
        return intensityMultiplier;
    }

    public String getNotes() {
        return notes;
    }
}
