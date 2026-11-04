package io.github.dayz316.ji.identity.api;

import java.util.UUID;

/** Explicitly confirmed preferences only. Compares the value shown to the user before writing. */
public interface TrainingProfileUpdates {
    void confirmTrainingPreference(UUID user, String field, String expected, String value);
}
