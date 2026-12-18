package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.TrainingModels.RestAlertMode;
import io.github.dayz316.ji.training.api.TrainingModels.SoundPreferences;
import io.github.dayz316.ji.training.api.TrainingModels.SoundPreset;
import io.github.dayz316.ji.training.api.TrainingModels.TrainingPreferencesInput;
import io.github.dayz316.ji.training.api.TrainingModels.TrainingPreferencesView;
import io.github.dayz316.ji.training.internal.entity.TrainingPreference;
import io.github.dayz316.ji.training.internal.mapper.TrainingPreferenceMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

@Service
public class TrainingPreferenceService {
    private static final String SAVE_KIND = "TRAINING_PREFERENCE";

    private final TrainingPreferenceMapper preferences;
    private final TrainingOperations operations;
    private final Clock clock;

    public TrainingPreferenceService(TrainingPreferenceMapper preferences,
                                     TrainingOperations operations,
                                     Clock clock) {
        this.preferences = preferences;
        this.operations = operations;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public TrainingPreferencesView get(UUID user) {
        var row = preferences.selectById(user);
        return row == null ? new TrainingPreferencesView(0L, SoundPreferences.defaults()) : toView(row);
    }

    @Transactional
    public TrainingPreferencesView save(UUID user, TrainingPreferencesInput input) {
        operations.lockUser(user);
        if (operations.replay(user, input.operationId(), SAVE_KIND, input) != null) {
            return get(user);
        }
        Integer rawDuration = input.sound().restAlertDurationSeconds();
        if (rawDuration != null && rawDuration != 0 && (rawDuration < 5 || rawDuration > 120)) {
            throw TrainingRules.invalid("restAlertDurationSeconds 必须为 0 或 5–120 秒");
        }
        var existing = preferences.selectById(user);
        long currentVersion = existing == null ? 0L : existing.version;
        operations.version(currentVersion, input.version());

        Instant now = clock.instant();
        boolean creating = existing == null;
        var row = creating ? new TrainingPreference() : existing;
        row.userId = user;
        applySound(row, input.sound());
        row.version = currentVersion + 1L;
        row.updatedAt = now;
        if (creating) {
            preferences.insert(row);
        } else {
            preferences.updateById(row);
        }
        operations.remember(user, input.operationId(), SAVE_KIND, input, user, now);
        return toView(row);
    }

    private static void applySound(TrainingPreference row, SoundPreferences sound) {
        row.soundEnabled = sound.enabled();
        row.soundPreset = sound.preset();
        row.soundVolume = sound.volume();
        row.restEndEnabled = sound.restEndEnabled();
        row.countdownEnabled = sound.countdownEnabled();
        row.setCompleteEnabled = sound.setCompleteEnabled();
        row.workoutCompleteEnabled = sound.workoutCompleteEnabled();
        row.vibrationEnabled = sound.vibrationEnabled();
        row.restAlertMode = sound.restAlertMode() == null ? RestAlertMode.ONCE : sound.restAlertMode();
        row.restAlertDurationSeconds = sound.restAlertDurationSeconds() == null
            ? SoundPreferences.DEFAULT_ALERT_DURATION_SECONDS
            : sound.restAlertDurationSeconds();
    }

    private static TrainingPreferencesView toView(TrainingPreference row) {
        return new TrainingPreferencesView(
            row.version == null ? 0L : row.version,
            new SoundPreferences(
                !Boolean.FALSE.equals(row.soundEnabled),
                row.soundPreset == null ? SoundPreset.CHIME : row.soundPreset,
                row.soundVolume == null ? 75 : row.soundVolume,
                !Boolean.FALSE.equals(row.restEndEnabled),
                !Boolean.FALSE.equals(row.countdownEnabled),
                !Boolean.FALSE.equals(row.setCompleteEnabled),
                !Boolean.FALSE.equals(row.workoutCompleteEnabled),
                !Boolean.FALSE.equals(row.vibrationEnabled),
                row.restAlertMode == null ? RestAlertMode.ONCE : row.restAlertMode,
                row.restAlertDurationSeconds == null
                    ? SoundPreferences.DEFAULT_ALERT_DURATION_SECONDS
                    : row.restAlertDurationSeconds));
    }
}
