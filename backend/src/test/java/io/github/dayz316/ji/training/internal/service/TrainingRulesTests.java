package io.github.dayz316.ji.training.internal.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType.*;
import static io.github.dayz316.ji.training.api.TrainingModels.Pause;
import static io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import static io.github.dayz316.ji.training.api.TrainingModels.SetType;
import static io.github.dayz316.ji.training.api.TrainingModels.Values;
import static org.junit.jupiter.api.Assertions.*;

class TrainingRulesTests {
    @Test
    void restCountsOvertimeAndExcludesOnlyOverlappingActivePauses() {
        var start = Instant.parse("2026-11-03T00:00:00Z");
        var pauses = List.of(new Pause(UUID.randomUUID(), start.minusSeconds(10), start.plusSeconds(5)),
            new Pause(UUID.randomUUID(), start.plusSeconds(20), start.plusSeconds(40)),
            new Pause(UUID.randomUUID(), start.plusSeconds(80), null));
        assertEquals(new BigDecimal("55.000"), TrainingService.activeSeconds(start, start.plusSeconds(100), pauses));
        assertEquals(new BigDecimal("0.000"), TrainingService.activeSeconds(start, start, pauses));
    }

    @Test
    void actualValuesAllowMissingFieldsAndStillValidateTheirRecordType() {
        assertDoesNotThrow(() -> TrainingService.validateValues(WEIGHT_REPS, new Values(8, new BigDecimal("22.500"), null, null)));
        assertDoesNotThrow(() -> TrainingService.validateValues(ASSISTED_REPS, new Values(8, new BigDecimal("10"), null, null)));
        assertDoesNotThrow(() -> TrainingService.validateValues(BODYWEIGHT_REPS, new Values(8, null, null, null)));
        assertDoesNotThrow(() -> TrainingService.validateValues(DURATION, new Values(null, null, new BigDecimal("60"), null)));
        assertDoesNotThrow(() -> TrainingService.validateValues(WEIGHT_DURATION, new Values(null, BigDecimal.ZERO, new BigDecimal("60"), null)));
        assertDoesNotThrow(() -> TrainingService.validateValues(DISTANCE_DURATION, new Values(null, null, new BigDecimal("600"), new BigDecimal("1000"))));
        assertDoesNotThrow(() -> TrainingService.validateValues(WEIGHT_REPS, new Values(8, null, null, null)));
        assertThrows(RuntimeException.class, () -> TrainingService.validateValues(BODYWEIGHT_REPS, new Values(8, BigDecimal.ONE, null, null)));
        assertThrows(RuntimeException.class, () -> TrainingService.validateValues(DURATION, new Values(null, null, BigDecimal.ZERO, null)));
        assertThrows(RuntimeException.class, () -> TrainingService.validateValues(WEIGHT_REPS, new Values(0, BigDecimal.ONE, null, null)));
        assertThrows(RuntimeException.class, () -> TrainingService.validateValues(WEIGHT_REPS, new Values(8, new BigDecimal("0.0001"), null, null)));
        var badWeight = assertThrows(io.github.dayz316.ji.shared.api.ApiProblem.class,
            () -> TrainingService.validateValues(BODYWEIGHT_REPS, new Values(8, BigDecimal.ONE, null, null)));
        assertEquals("TRAINING_INVALID", badWeight.code);
        assertNotNull(badWeight.detail);
        assertTrue(badWeight.detail.contains("weight"));
        for (var type : io.github.dayz316.ji.training.api.ExerciseModels.RecordType.values()) {
            assertDoesNotThrow(() -> TrainingService.validateValues(type, null));
            assertDoesNotThrow(() -> TrainingService.validateValues(type, new Values(null, null, null, null)));
        }
    }

    @Test
    void epleyE1rmComputesScaleOneAndExcludesWarmupAndInvalidSets() {
        assertEquals(new BigDecimal("133.3"),
            TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.COMPLETED, SetType.NORMAL, new BigDecimal("100"), 10));
        assertEquals(new BigDecimal("70.0"),
            TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.COMPLETED, SetType.DROP, new BigDecimal("60"), 5));
        assertEquals(new BigDecimal("82.7"),
            TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.COMPLETED, SetType.FAILURE, new BigDecimal("80"), 1));
        assertEquals(new BigDecimal("133.3"),
            TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.COMPLETED, null, new BigDecimal("100"), 10));
        assertNull(TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.COMPLETED, SetType.WARMUP, new BigDecimal("120"), 10));
        assertNull(TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.PENDING, SetType.NORMAL, new BigDecimal("100"), 10));
        assertNull(TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.SKIPPED, SetType.NORMAL, new BigDecimal("100"), 10));
        assertNull(TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.COMPLETED, SetType.NORMAL, BigDecimal.ZERO, 10));
        assertNull(TrainingRules.epleyE1rm(WEIGHT_REPS, SetStatus.COMPLETED, SetType.NORMAL, new BigDecimal("100"), null));
        assertNull(TrainingRules.epleyE1rm(BODYWEIGHT_REPS, SetStatus.COMPLETED, SetType.NORMAL, new BigDecimal("100"), 10));
        assertNull(TrainingRules.epleyE1rm(ASSISTED_REPS, SetStatus.COMPLETED, SetType.NORMAL, new BigDecimal("30"), 10));
    }

    @Test
    void effectiveVolumeExcludesWarmupsNonCompletedAndNonWeightRepsSets() {
        assertEquals(0, new BigDecimal("660.0").compareTo(
            TrainingRules.setVolume(WEIGHT_REPS, SetStatus.COMPLETED, SetType.NORMAL, new BigDecimal("82.5"), 8)));
        assertEquals(0, new BigDecimal("500").compareTo(
            TrainingRules.setVolume(WEIGHT_REPS, SetStatus.COMPLETED, SetType.FAILURE, new BigDecimal("50"), 10)));
        assertEquals(BigDecimal.ZERO,
            TrainingRules.setVolume(WEIGHT_REPS, SetStatus.COMPLETED, SetType.WARMUP, new BigDecimal("100"), 10));
        assertEquals(BigDecimal.ZERO,
            TrainingRules.setVolume(WEIGHT_REPS, SetStatus.UNFINISHED, SetType.NORMAL, new BigDecimal("100"), 10));
        assertEquals(BigDecimal.ZERO,
            TrainingRules.setVolume(WEIGHT_REPS, SetStatus.COMPLETED, SetType.NORMAL, null, 10));
        assertEquals(BigDecimal.ZERO,
            TrainingRules.setVolume(ASSISTED_REPS, SetStatus.COMPLETED, SetType.NORMAL, new BigDecimal("40"), 10));
        assertEquals(BigDecimal.ZERO,
            TrainingRules.setVolume(WEIGHT_DURATION, SetStatus.COMPLETED, SetType.NORMAL, new BigDecimal("40"), null));
    }
}
