package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;
import java.util.Set;

import static io.github.dayz316.ji.training.api.TrainingModels.Pause;
import static io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import static io.github.dayz316.ji.training.api.TrainingModels.SetType;
import static io.github.dayz316.ji.training.api.TrainingModels.Values;

/**
 * Stateless training rules shared by plan, workout and history services.
 */
final class TrainingRules {
    private TrainingRules() {
    }

    static Values values(Values v) {
        return v == null ? new Values(null, null, null, null) : v;
    }

    static boolean sameValues(Values left, Values right) {
        return Objects.equals(left.reps(), right.reps()) && sameNumber(left.weight(), right.weight())
            && sameNumber(left.durationSeconds(), right.durationSeconds()) && sameNumber(left.distanceMeters(), right.distanceMeters());
    }

    static boolean sameNumber(BigDecimal left, BigDecimal right) {
        return left == null ? right == null : right != null && left.compareTo(right) == 0;
    }

    static void validateValues(RecordType type, Values input) {
        var v = values(input);
        boolean reps = Set.of(RecordType.WEIGHT_REPS, RecordType.BODYWEIGHT_REPS, RecordType.ASSISTED_REPS).contains(type);
        boolean weight = Set.of(RecordType.WEIGHT_REPS, RecordType.ASSISTED_REPS, RecordType.WEIGHT_DURATION).contains(type);
        boolean duration = Set.of(RecordType.DURATION, RecordType.WEIGHT_DURATION, RecordType.DISTANCE_DURATION).contains(type);
        boolean distance = type == RecordType.DISTANCE_DURATION;
        if (!reps && v.reps() != null) {
            throw invalid("当前动作记录类型为 " + type + "，不支持填写 reps（次数）");
        }
        if (!weight && v.weight() != null) {
            throw invalid("当前动作记录类型为 " + type + "，不支持填写 weight（重量）");
        }
        if (!duration && v.durationSeconds() != null) {
            throw invalid("当前动作记录类型为 " + type + "，不支持填写 durationSeconds（时长）");
        }
        if (!distance && v.distanceMeters() != null) {
            throw invalid("当前动作记录类型为 " + type + "，不支持填写 distanceMeters（距离）");
        }
        if (v.reps() != null && (v.reps() < 1 || v.reps() > 100000)) {
            throw invalid("reps（次数）必须在 1 到 100000 之间");
        }
        if (v.weight() != null && (v.weight().signum() < 0 || v.weight().compareTo(new BigDecimal("100000")) > 0 || v.weight().scale() > 3)) {
            throw invalid("weight（重量）必须在 0 到 100000 之间且最多保留 3 位小数");
        }
        if (v.durationSeconds() != null && (v.durationSeconds().signum() <= 0 || v.durationSeconds().compareTo(new BigDecimal("604800")) > 0 || v.durationSeconds().scale() > 3)) {
            throw invalid("durationSeconds（时长）必须大于 0 且不超过 604800 秒，最多保留 3 位小数");
        }
        if (v.distanceMeters() != null && (v.distanceMeters().signum() <= 0 || v.distanceMeters().compareTo(new BigDecimal("10000000")) > 0 || v.distanceMeters().scale() > 3)) {
            throw invalid("distanceMeters（距离）必须大于 0 且不超过 10000000 米，最多保留 3 位小数");
        }
    }

    static BigDecimal activeSeconds(Instant start, Instant end, List<Pause> pauses) {
        long millis = Duration.between(start, end).toMillis();
        for (var p : pauses) {
            Instant left = p.startedAt().isAfter(start) ? p.startedAt() : start;
            Instant right = p.endedAt() == null || p.endedAt().isAfter(end) ? end : p.endedAt();
            if (right.isAfter(left)) {
                millis -= Duration.between(left, right).toMillis();
            }
        }
        return BigDecimal.valueOf(Math.max(0, millis), 3);
    }

    static SetType setType(SetType value) {
        return value == null ? SetType.NORMAL : value;
    }

    static boolean isEffectiveSet(SetStatus status, SetType type) {
        return status == SetStatus.COMPLETED && setType(type) != SetType.WARMUP;
    }

    static BigDecimal setVolume(RecordType recordType, SetStatus status, SetType type, BigDecimal weight, Integer reps) {
        if (recordType != RecordType.WEIGHT_REPS || !isEffectiveSet(status, type)
            || weight == null || reps == null) {
            return BigDecimal.ZERO;
        }
        return weight.multiply(BigDecimal.valueOf(reps));
    }

    static BigDecimal epleyE1rm(RecordType recordType, SetStatus status, SetType type, BigDecimal weight, Integer reps) {
        if (recordType != RecordType.WEIGHT_REPS || !isEffectiveSet(status, type)
            || weight == null || weight.signum() <= 0 || reps == null || reps < 1) {
            return null;
        }
        BigDecimal ratio = BigDecimal.valueOf(reps).divide(BigDecimal.valueOf(30), MathContext.DECIMAL64);
        return weight.multiply(BigDecimal.ONE.add(ratio)).setScale(1, RoundingMode.HALF_UP);
    }

    static ZoneId timeZone(String value) {
        if (value == null || !ZoneId.getAvailableZoneIds().contains(value)) {
            throw invalid();
        }
        return ZoneId.of(value);
    }

    static String clean(String s) {
        return s == null ? "" : s.strip();
    }

    static ApiProblem missing() {
        return new ApiProblem(404, "TRAINING_NOT_FOUND", "problem.trainingNotFound");
    }

    static ApiProblem invalid() {
        return new ApiProblem(400, "TRAINING_INVALID", "problem.trainingInvalid");
    }

    static ApiProblem invalid(String detail) {
        return new ApiProblem(400, "TRAINING_INVALID", "problem.trainingInvalid").withDetail(detail);
    }

    static ApiProblem conflict(String code, String key) {
        return new ApiProblem(409, code, key);
    }
}
