package io.github.dayz316.ji.identity.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Minimal, owner-scoped body and training preferences for planning.
 */
public interface TrainingProfileQueries {
    Body trainingProfile(UUID user);

    record Body(String gender, Integer age, BigDecimal heightCm, BigDecimal weightKg, Instant updatedAt,
                String trainingGoal, String trainingExperience, String trainingLocation, String trainingLimitations) {
    }
}
