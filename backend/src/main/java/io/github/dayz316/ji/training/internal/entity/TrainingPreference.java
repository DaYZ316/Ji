package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.TrainingModels.RestAlertMode;
import io.github.dayz316.ji.training.api.TrainingModels.SoundPreset;

import java.time.Instant;
import java.util.UUID;

@TableName("training_preference")
public class TrainingPreference {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public Boolean soundEnabled;
    public SoundPreset soundPreset;
    public Integer soundVolume;
    public Boolean restEndEnabled;
    public Boolean countdownEnabled;
    public Boolean setCompleteEnabled;
    public Boolean workoutCompleteEnabled;
    public Boolean vibrationEnabled;
    public RestAlertMode restAlertMode;
    public Integer restAlertDurationSeconds;
    public Long version;
    public Instant updatedAt;

    public UUID getUserId() {
        return userId;
    }

    public Boolean getSoundEnabled() {
        return soundEnabled;
    }

    public SoundPreset getSoundPreset() {
        return soundPreset;
    }

    public Integer getSoundVolume() {
        return soundVolume;
    }

    public Boolean getRestEndEnabled() {
        return restEndEnabled;
    }

    public Boolean getCountdownEnabled() {
        return countdownEnabled;
    }

    public Boolean getSetCompleteEnabled() {
        return setCompleteEnabled;
    }

    public Boolean getWorkoutCompleteEnabled() {
        return workoutCompleteEnabled;
    }

    public Boolean getVibrationEnabled() {
        return vibrationEnabled;
    }

    public RestAlertMode getRestAlertMode() {
        return restAlertMode;
    }

    public Integer getRestAlertDurationSeconds() {
        return restAlertDurationSeconds;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
