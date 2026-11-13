package io.github.dayz316.ji.training.internal.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType.*;
import static io.github.dayz316.ji.training.api.TrainingModels.Pause;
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
        for (var type : io.github.dayz316.ji.training.api.ExerciseModels.RecordType.values()) {
            assertDoesNotThrow(() -> TrainingService.validateValues(type, null));
            assertDoesNotThrow(() -> TrainingService.validateValues(type, new Values(null, null, null, null)));
        }
    }
}
