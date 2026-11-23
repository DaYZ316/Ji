package io.github.dayz316.ji.identity.api;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Explicitly confirmed preferences only. Compares the value shown to the user before writing.
 */
public interface TrainingProfileUpdates {
    Object previewAgentChange(UUID user, String field, String value);

    void applyAgentChange(UUID user, String field, String value, Object expected);

    void confirmTrainingPreference(UUID user, String field, String expected, String value);

    /**
     * Syncs the latest logged body weight into user_profile.weight_kg. The caller must already
     * hold the user transaction lock; evicts the profile cache after commit.
     */
    void syncLatestWeightKg(UUID user, BigDecimal weightKg);
}
