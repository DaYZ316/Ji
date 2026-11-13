package io.github.dayz316.ji.identity.api;

import java.util.UUID;

/**
 * Explicitly confirmed preferences only. Compares the value shown to the user before writing.
 */
public interface TrainingProfileUpdates {
    Object previewAgentChange(UUID user, String field, String value);

    void applyAgentChange(UUID user, String field, String value, Object expected);

    void confirmTrainingPreference(UUID user, String field, String expected, String value);
}
