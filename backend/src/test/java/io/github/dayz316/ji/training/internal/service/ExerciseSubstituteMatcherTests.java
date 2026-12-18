package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper.RecentExerciseRow;
import io.github.dayz316.ji.training.internal.service.ExerciseCatalogCache.SubstituteProfile;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ExerciseSubstituteMatcherTests {

    private static SubstituteProfile profile(UUID id, String zh, String en,
                                           List<Muscle> primary, List<Muscle> secondary,
                                           List<Equipment> gear, RecordType recordType,
                                           String force, String mechanic, String sourceCat,
                                           Set<String> finePrimary, Set<String> fineSecondary) {
        return new SubstituteProfile(
            id, Origin.SYSTEM, zh, en, zh, Category.STRENGTH, recordType,
            primary, secondary, gear, force, mechanic, sourceCat, finePrimary, fineSecondary,
            ExerciseSubstituteMatcher.classifyPattern(primary, finePrimary, force, mechanic, en, zh),
            ExerciseSubstituteMatcher.classifyAngle(en, zh)
        );
    }

    @Test
    void latPulldownPrefersVerticalPullOverLowerBackDeadliftAndTrapsShrug() {
        var pulldown = profile(UUID.randomUUID(), "高位下拉", "Wide-Grip Lat Pulldown",
            List.of(Muscle.BACK), List.of(Muscle.BICEPS, Muscle.SHOULDERS),
            List.of(Equipment.CABLE), RecordType.WEIGHT_REPS,
            "pull", "compound", "strength", Set.of("lats"), Set.of("biceps", "middle back"));
        var pullUp = profile(UUID.randomUUID(), "引体向上", "Pullups",
            List.of(Muscle.BACK), List.of(Muscle.BICEPS),
            List.of(Equipment.PULL_UP_BAR), RecordType.BODYWEIGHT_REPS,
            "pull", "compound", "strength", Set.of("lats"), Set.of("biceps", "middle back"));
        var deadlift = profile(UUID.randomUUID(), "杠铃硬拉", "Barbell Deadlift",
            List.of(Muscle.BACK), List.of(Muscle.GLUTES, Muscle.HAMSTRINGS),
            List.of(Equipment.BARBELL), RecordType.WEIGHT_REPS,
            "pull", "compound", "strength", Set.of("lower back"), Set.of("glutes", "hamstrings"));
        var shrug = profile(UUID.randomUUID(), "哑铃耸肩", "Dumbbell Shrug",
            List.of(Muscle.BACK), List.of(),
            List.of(Equipment.DUMBBELL), RecordType.WEIGHT_REPS,
            "pull", "isolation", "strength", Set.of("traps"), Set.of());

        var result = ExerciseSubstituteMatcher.match(
            pulldown, List.of(deadlift, shrug, pullUp), Set.of(), Set.of(), Map.of(), 10, false);

        assertEquals(3, result.size());
        assertEquals(pullUp.id(), result.getFirst().exerciseId());
    }

    @Test
    void flatBenchPressPrefersCompoundPressOverFlyAndStrongman() {
        var bench = profile(UUID.randomUUID(), "杠铃平板卧推", "Barbell Bench Press",
            List.of(Muscle.CHEST), List.of(Muscle.SHOULDERS, Muscle.TRICEPS),
            List.of(Equipment.BARBELL), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("shoulders", "triceps"));
        var dbPress = profile(UUID.randomUUID(), "哑铃卧推", "Dumbbell Bench Press",
            List.of(Muscle.CHEST), List.of(Muscle.SHOULDERS, Muscle.TRICEPS),
            List.of(Equipment.DUMBBELL), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("shoulders", "triceps"));
        var cableFly = profile(UUID.randomUUID(), "绳索夹胸", "Cable Crossover",
            List.of(Muscle.CHEST), List.of(Muscle.SHOULDERS),
            List.of(Equipment.CABLE), RecordType.WEIGHT_REPS,
            "push", "isolation", "strength", Set.of("chest"), Set.of("shoulders"));
        var strongman = profile(UUID.randomUUID(), "药球爆发推掷", "Chest Pass Strongman",
            List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.MEDICINE_BALL), RecordType.WEIGHT_REPS,
            "push", "compound", "plyometrics", Set.of("chest"), Set.of("triceps"));

        var result = ExerciseSubstituteMatcher.match(
            bench, List.of(strongman, cableFly, dbPress), Set.of(), Set.of(), Map.of(), 8, false);

        assertEquals(dbPress.id(), result.get(0).exerciseId());
        assertEquals(cableFly.id(), result.get(1).exerciseId());
        assertEquals(strongman.id(), result.get(2).exerciseId());
    }

    @Test
    void inclinePressPrefersSameInclineAngleOverDecline() {
        var inclineBb = profile(UUID.randomUUID(), "上斜杠铃卧推", "Barbell Incline Bench Press",
            List.of(Muscle.CHEST), List.of(Muscle.SHOULDERS, Muscle.TRICEPS),
            List.of(Equipment.BARBELL), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("shoulders", "triceps"));
        var inclineDb = profile(UUID.randomUUID(), "上斜哑铃卧推", "Incline Dumbbell Press",
            List.of(Muscle.CHEST), List.of(Muscle.SHOULDERS, Muscle.TRICEPS),
            List.of(Equipment.DUMBBELL), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("shoulders", "triceps"));
        var declineDb = profile(UUID.randomUUID(), "下斜哑铃卧推", "Decline Dumbbell Bench Press",
            List.of(Muscle.CHEST), List.of(Muscle.SHOULDERS, Muscle.TRICEPS),
            List.of(Equipment.DUMBBELL), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("shoulders", "triceps"));

        var result = ExerciseSubstituteMatcher.match(
            inclineBb, List.of(declineDb, inclineDb), Set.of(), Set.of(), Map.of(), 10, false);

        assertEquals(inclineDb.id(), result.getFirst().exerciseId());
    }

    @Test
    void appliesHistorySafelyPenalizesInWorkoutAndStratifiesPoolAt24() {
        var bench = profile(UUID.randomUUID(), "杠铃卧推", "Barbell Bench Press",
            List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.BARBELL), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("triceps"));

        var inWorkout = profile(UUID.randomUUID(), "哑铃卧推", "Dumbbell Bench Press",
            List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.DUMBBELL), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("triceps"));
        var recentHistoryDb = profile(UUID.randomUUID(), "史密斯卧推", "Smith Machine Bench Press",
            List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.SMITH), RecordType.WEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("triceps"));
        var bodyweightPushup = profile(UUID.randomUUID(), "俯卧撑", "Pushups",
            List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.BODYWEIGHT), RecordType.BODYWEIGHT_REPS,
            "push", "compound", "strength", Set.of("chest"), Set.of("triceps"));

        var candidates = new ArrayList<SubstituteProfile>();
        candidates.add(inWorkout);
        candidates.add(recentHistoryDb);
        candidates.add(bodyweightPushup);
        for (int i = 0; i < 30; i++) {
            Equipment gear = i % 3 == 0 ? Equipment.MACHINE : i % 3 == 1 ? Equipment.CABLE : Equipment.DUMBBELL;
            candidates.add(profile(UUID.randomUUID(), "器械推胸" + i, "Machine Chest Press " + i,
                List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
                List.of(gear), RecordType.WEIGHT_REPS,
                "push", "compound", "strength", Set.of("chest"), Set.of("triceps")));
        }

        var recentMap = Map.of(
            recentHistoryDb.id(), new RecentExerciseRow(recentHistoryDb.id(), RecordType.WEIGHT_REPS,
                9, new BigDecimal("62.5"), null, null, Instant.parse("2026-12-10T10:00:00Z")),
            // Mismatched RecordType history should NOT be applied as weight on BODYWEIGHT_REPS.
            bodyweightPushup.id(), new RecentExerciseRow(bodyweightPushup.id(), RecordType.WEIGHT_REPS,
                12, new BigDecimal("20"), null, null, Instant.parse("2026-12-10T10:00:00Z"))
        );

        var result = ExerciseSubstituteMatcher.match(
            bench, candidates, Set.of(), Set.of(inWorkout.id()), recentMap, 12, false);

        assertEquals(ExerciseSubstituteMatcher.MAX_POOL_SIZE, result.size());
        var smith = result.stream().filter(o -> o.exerciseId().equals(recentHistoryDb.id())).findFirst().orElseThrow();
        assertTrue(smith.hasHistory());
        assertEquals(new BigDecimal("62.5"), smith.suggestedWeight());
        assertEquals(9, smith.suggestedReps());

        var pushupOpt = result.stream().filter(o -> o.exerciseId().equals(bodyweightPushup.id())).findFirst();
        pushupOpt.ifPresent(opt -> {
            assertFalse(opt.hasHistory());
            assertNull(opt.suggestedWeight());
            assertEquals(12, opt.suggestedReps());
        });

        assertTrue(result.stream().noneMatch(o -> o.exerciseId().equals(inWorkout.id()))
            || result.indexOf(result.stream().filter(o -> o.exerciseId().equals(inWorkout.id())).findFirst().orElseThrow()) > 5);
    }
}
