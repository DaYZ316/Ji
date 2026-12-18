package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.SubstituteOption;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper.RecentExerciseRow;
import io.github.dayz316.ji.training.internal.service.ExerciseCatalogCache.SubstituteProfile;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Pure deterministic biomechanical substitute matcher and pool selector.
 */
public final class ExerciseSubstituteMatcher {
    static final int MAX_POOL_SIZE = 24;
    private static final int TOP_DIVERSE_TARGET = 4;
    private static final int TOP_OTHER_GEAR_LIMIT = 6;
    private static final int PER_EQUIPMENT_QUOTA = 4;

    private static final List<Equipment> PRIORITY_EQUIPMENT = List.of(
        Equipment.DUMBBELL,
        Equipment.CABLE,
        Equipment.MACHINE,
        Equipment.BARBELL,
        Equipment.SMITH,
        Equipment.BODYWEIGHT,
        Equipment.KETTLEBELL,
        Equipment.BAND,
        Equipment.EZ_BAR
    );

    private static final Set<String> SPECIALTY_CATEGORIES = Set.of(
        "strongman", "plyometrics", "olympic weightlifting"
    );

    private ExerciseSubstituteMatcher() {
    }

    public enum MovementPattern {
        HORIZONTAL_PRESS,
        CHEST_FLY,
        DIP,
        VERTICAL_PULL,
        HORIZONTAL_ROW,
        PULLOVER,
        HIP_HINGE,
        SHRUG,
        VERTICAL_PRESS,
        LATERAL_RAISE,
        FRONT_RAISE,
        REAR_DELT,
        SQUAT,
        LUNGE,
        KNEE_EXTENSION,
        KNEE_FLEXION,
        BICEPS_CURL,
        TRICEPS_EXTENSION,
        CALF_RAISE,
        CORE_FLEXION,
        CORE_STABILITY,
        CORE_ROTATION,
        CARRY,
        GENERAL
    }

    public enum MovementAngle {
        FLAT, INCLINE, DECLINE, NEUTRAL
    }

    public static MovementAngle classifyAngle(String enName, String zhName) {
        String combined = combineNames(enName, zhName);
        if (containsAny(combined, "incline", "上斜")) {
            return MovementAngle.INCLINE;
        }
        if (containsAny(combined, "decline", "下斜")) {
            return MovementAngle.DECLINE;
        }
        if (containsAny(combined, "flat", "平板")) {
            return MovementAngle.FLAT;
        }
        return MovementAngle.NEUTRAL;
    }

    public static MovementPattern classifyPattern(List<Muscle> primary, Set<String> finePrimary,
                                                  String force, String mechanic, String enName, String zhName) {
        String combined = combineNames(enName, zhName);
        Set<String> fine = finePrimary == null ? Set.of() : finePrimary;
        List<Muscle> prim = primary == null ? List.of() : primary;

        if (fine.contains("traps") || containsAny(combined, "shrug", "耸肩")) {
            return MovementPattern.SHRUG;
        }
        if (containsAny(combined, "farmer", "农夫行走", "suitcase carry", "waiter carry")) {
            return MovementPattern.CARRY;
        }
        if (containsAny(combined, "pull-up", "pullup", "chin-up", "chinup", "pulldown", "pull down", "引体", "高位下拉", "下拉")) {
            return MovementPattern.VERTICAL_PULL;
        }
        if (containsAny(combined, "pullover", "直臂下压", "直臂上拉", "仰卧上拉")) {
            return MovementPattern.PULLOVER;
        }
        if (containsAny(combined, "row", "划船")) {
            return MovementPattern.HORIZONTAL_ROW;
        }
        if (containsAny(combined, "deadlift", "rdl", "good morning", "hip thrust", "glute bridge",
            "hyperextension", "back extension", "kettlebell swing", "硬拉", "臀推", "早安", "山羊挺身", "臀桥")) {
            return MovementPattern.HIP_HINGE;
        }
        if (containsAny(combined, "leg extension", "腿屈伸")) {
            return MovementPattern.KNEE_EXTENSION;
        }
        if (containsAny(combined, "leg curl", "hamstring curl", "腿弯举")) {
            return MovementPattern.KNEE_FLEXION;
        }
        if (containsAny(combined, "lunge", "split squat", "step-up", "step up", "bulgarian", "弓箭步", "分腿蹲", "登阶", "箭步蹲")) {
            return MovementPattern.LUNGE;
        }
        if (containsAny(combined, "squat", "leg press", "hack", "深蹲", "倒蹬", "腿举", "哈克")) {
            return MovementPattern.SQUAT;
        }
        if (containsAny(combined, "face pull", "rear delt", "reverse fly", "面拉", "后束", "反向飞鸟")) {
            return MovementPattern.REAR_DELT;
        }
        if (containsAny(combined, "dip", "双杠臂屈伸")) {
            return MovementPattern.DIP;
        }
        if (containsAny(combined, "fly", "flye", "pec deck", "crossover", "飞鸟", "夹胸")) {
            return MovementPattern.CHEST_FLY;
        }
        if (containsAny(combined, "lateral raise", "side raise", "侧平举")) {
            return MovementPattern.LATERAL_RAISE;
        }
        if (containsAny(combined, "front raise", "前平举")) {
            return MovementPattern.FRONT_RAISE;
        }
        if (containsAny(combined, "bench press", "chest press", "floor press", "push-up", "pushup", "push up", "卧推", "推胸", "俯卧撑")) {
            return MovementPattern.HORIZONTAL_PRESS;
        }
        if (containsAny(combined, "military press", "overhead press", "shoulder press", "arnold press", "push press", "推举", "肩推")) {
            return MovementPattern.VERTICAL_PRESS;
        }
        if (containsAny(combined, "curl", "弯举")) {
            return MovementPattern.BICEPS_CURL;
        }
        if (containsAny(combined, "triceps", "pushdown", "skullcrusher", "kickback", "臂屈伸", "三头", "下压")) {
            return MovementPattern.TRICEPS_EXTENSION;
        }
        if (containsAny(combined, "calf", "提踵")) {
            return MovementPattern.CALF_RAISE;
        }
        if (containsAny(combined, "plank", "ab roller", "ab wheel", "dead bug", "pallof", "hollow", "平板支撑", "健腹轮", "死虫")) {
            return MovementPattern.CORE_STABILITY;
        }
        if (containsAny(combined, "twist", "woodchop", "chop", "side bend", "rotation", "转体", "伐木", "侧屈")) {
            return MovementPattern.CORE_ROTATION;
        }
        if (containsAny(combined, "crunch", "sit-up", "situp", "leg raise", "knee raise", "卷腹", "仰卧起坐", "举腿")) {
            return MovementPattern.CORE_FLEXION;
        }
        if (prim.contains(Muscle.CHEST) && "push".equals(force) && "compound".equals(mechanic)) {
            return MovementPattern.HORIZONTAL_PRESS;
        }
        if (prim.contains(Muscle.SHOULDERS) && "push".equals(force) && "compound".equals(mechanic)) {
            return MovementPattern.VERTICAL_PRESS;
        }
        if (prim.contains(Muscle.BICEPS) && "pull".equals(force)) {
            return MovementPattern.BICEPS_CURL;
        }
        if (prim.contains(Muscle.TRICEPS) && "push".equals(force) && "isolation".equals(mechanic)) {
            return MovementPattern.TRICEPS_EXTENSION;
        }
        if (prim.contains(Muscle.CALVES)) {
            return MovementPattern.CALF_RAISE;
        }
        return MovementPattern.GENERAL;
    }

    public static List<SubstituteOption> match(SubstituteProfile source,
                                               List<SubstituteProfile> candidates,
                                               Set<UUID> favoriteIds,
                                               Set<UUID> inWorkoutIds,
                                               Map<UUID, RecentExerciseRow> recentByExercise,
                                               int fallbackReps,
                                               boolean english) {
        if (source == null || candidates == null || candidates.isEmpty()) {
            return List.of();
        }
        Set<UUID> favorites = favoriteIds == null ? Set.of() : favoriteIds;
        Set<UUID> workoutIds = inWorkoutIds == null ? Set.of() : inWorkoutIds;
        Map<UUID, RecentExerciseRow> recentMap = recentByExercise == null ? Map.of() : recentByExercise;
        Set<Equipment> currentGear = nonBodyweightEquipment(source.equipment());

        var scored = new ArrayList<ScoredCandidate>(candidates.size());
        var seenIds = new HashSet<UUID>();
        for (var cand : candidates) {
            if (cand == null || cand.id().equals(source.id()) || !seenIds.add(cand.id())) {
                continue;
            }
            int score = scoreCandidate(source, cand, recentMap.keySet(), favorites, workoutIds);
            boolean otherGear = !currentGear.isEmpty() && hasDifferentEquipment(cand, currentGear);
            scored.add(new ScoredCandidate(cand, score, otherGear));
        }
        if (scored.isEmpty()) {
            return List.of();
        }

        scored.sort(Comparator.comparingInt(ScoredCandidate::score).reversed()
            .thenComparing(ScoredCandidate::otherGear, Comparator.reverseOrder())
            .thenComparing(item -> item.profile().id()));

        List<ScoredCandidate> picked = stratify(scored, currentGear);
        var options = new ArrayList<SubstituteOption>(picked.size());
        for (var item : picked) {
            options.add(toOption(source, item, recentMap.get(item.profile().id()), fallbackReps, favorites, english));
        }
        return List.copyOf(options);
    }

    static int scoreCandidate(SubstituteProfile src, SubstituteProfile cand,
                              Set<UUID> recentIds, Set<UUID> favoriteIds, Set<UUID> inWorkoutIds) {
        int score = 0;

        if (!src.finePrimaryMuscles().isEmpty() && !cand.finePrimaryMuscles().isEmpty()) {
            boolean sharesFine = false;
            for (var m : src.finePrimaryMuscles()) {
                if (cand.finePrimaryMuscles().contains(m)) {
                    sharesFine = true;
                    break;
                }
            }
            score += sharesFine ? 250 : -180;
        }

        int sharedPrimary = countOverlap(src.primaryMuscles(), cand.primaryMuscles());
        score += Math.min(150, sharedPrimary * 100);

        if (src.pattern() != MovementPattern.GENERAL && src.pattern() == cand.pattern()) {
            score += 220;
        }

        if (src.angle() == MovementAngle.INCLINE || src.angle() == MovementAngle.DECLINE) {
            if (cand.angle() == src.angle()) {
                score += 60;
            } else if ((src.angle() == MovementAngle.INCLINE && cand.angle() == MovementAngle.DECLINE)
                || (src.angle() == MovementAngle.DECLINE && cand.angle() == MovementAngle.INCLINE)) {
                score -= 40;
            }
        }

        if (!src.force().isBlank() && !cand.force().isBlank()) {
            if (src.force().equals(cand.force())) {
                score += 90;
            } else if (("push".equals(src.force()) && "pull".equals(cand.force()))
                || ("pull".equals(src.force()) && "push".equals(cand.force()))) {
                score -= 120;
            }
        }

        if (!src.mechanic().isBlank() && !cand.mechanic().isBlank() && src.mechanic().equals(cand.mechanic())) {
            score += 70;
        }

        score += secondarySimilarityScore(src, cand);

        if (src.category() == cand.category()) {
            score += 50;
        } else {
            score -= 150;
        }

        if (src.recordType() == cand.recordType()) {
            score += 40;
        } else if (isRepsFamily(src.recordType()) && isRepsFamily(cand.recordType())) {
            score += 20;
        }

        if (!SPECIALTY_CATEGORIES.contains(src.sourceCategory()) && SPECIALTY_CATEGORIES.contains(cand.sourceCategory())) {
            score -= 320;
        }

        if (recentIds.contains(cand.id())) {
            score += 85;
        }
        if (favoriteIds.contains(cand.id())) {
            score += 30;
        }
        if (cand.origin() == Origin.CUSTOM) {
            score += 20;
        }
        if (inWorkoutIds.contains(cand.id())) {
            score -= 250;
        }
        return score;
    }

    private static List<ScoredCandidate> stratify(List<ScoredCandidate> scored, Set<Equipment> currentGear) {
        var topPicks = new ArrayList<ScoredCandidate>(TOP_OTHER_GEAR_LIMIT);
        var pickedIds = new HashSet<UUID>();

        if (!currentGear.isEmpty()) {
            var usedPrimaryGear = EnumSet.noneOf(Equipment.class);
            for (var item : scored) {
                if (topPicks.size() >= TOP_DIVERSE_TARGET) {
                    break;
                }
                if (!item.otherGear()) {
                    continue;
                }
                Equipment primary = primaryEquipment(item.profile());
                if (usedPrimaryGear.add(primary)) {
                    topPicks.add(item);
                    pickedIds.add(item.profile().id());
                }
            }
            for (var item : scored) {
                if (topPicks.size() >= TOP_OTHER_GEAR_LIMIT) {
                    break;
                }
                if (item.otherGear() && pickedIds.add(item.profile().id())) {
                    topPicks.add(item);
                }
            }
        }

        var restPicks = new ArrayList<ScoredCandidate>();
        var equipmentCounts = new HashMap<Equipment, Integer>();
        for (var item : topPicks) {
            for (var eq : item.profile().equipment()) {
                equipmentCounts.merge(eq, 1, Integer::sum);
            }
        }

        var orderedEquipment = new LinkedHashSet<>(PRIORITY_EQUIPMENT);
        for (var item : scored) {
            orderedEquipment.addAll(item.profile().equipment());
        }

        for (var eq : orderedEquipment) {
            if (topPicks.size() + restPicks.size() >= MAX_POOL_SIZE) {
                break;
            }
            int count = equipmentCounts.getOrDefault(eq, 0);
            if (count >= PER_EQUIPMENT_QUOTA) {
                continue;
            }
            for (var item : scored) {
                if (topPicks.size() + restPicks.size() >= MAX_POOL_SIZE || count >= PER_EQUIPMENT_QUOTA) {
                    break;
                }
                if (!item.profile().equipment().contains(eq)) {
                    continue;
                }
                if (pickedIds.add(item.profile().id())) {
                    restPicks.add(item);
                    count++;
                    for (var itemEq : item.profile().equipment()) {
                        equipmentCounts.merge(itemEq, 1, Integer::sum);
                    }
                }
            }
        }

        for (var item : scored) {
            if (topPicks.size() + restPicks.size() >= MAX_POOL_SIZE) {
                break;
            }
            if (pickedIds.add(item.profile().id())) {
                restPicks.add(item);
            }
        }

        restPicks.sort(Comparator.comparingInt(ScoredCandidate::score).reversed()
            .thenComparing(ScoredCandidate::otherGear, Comparator.reverseOrder())
            .thenComparing(item -> item.profile().id()));

        var result = new ArrayList<ScoredCandidate>(topPicks.size() + restPicks.size());
        result.addAll(topPicks);
        result.addAll(restPicks);
        return result;
    }

    private static SubstituteOption toOption(SubstituteProfile source,
                                             ScoredCandidate scored,
                                             RecentExerciseRow hist,
                                             int fallbackReps,
                                             Set<UUID> favorites,
                                             boolean english) {
        var cand = scored.profile();
        boolean hasHistory = hist != null && hist.recordType() == cand.recordType()
            && (hist.weight() != null || hist.reps() != null);

        BigDecimal suggestedWeight = null;
        Integer suggestedReps = null;
        int safeReps = Math.max(1, fallbackReps);

        switch (cand.recordType()) {
            case WEIGHT_REPS, ASSISTED_REPS -> {
                if (hasHistory && hist.weight() != null && hist.weight().signum() >= 0) {
                    suggestedWeight = hist.weight();
                }
                suggestedReps = hasHistory && hist.reps() != null && hist.reps() >= 1 ? hist.reps() : safeReps;
            }
            case BODYWEIGHT_REPS -> {
                suggestedReps = hasHistory && hist.reps() != null && hist.reps() >= 1 ? hist.reps() : safeReps;
            }
            case WEIGHT_DURATION -> {
                if (hasHistory && hist.weight() != null && hist.weight().signum() >= 0) {
                    suggestedWeight = hist.weight();
                }
            }
            case DURATION, DISTANCE_DURATION -> {
                // Duration and distance exercises do not fill weight or reps suggestions.
            }
        }

        String reason = buildReason(source, cand, hasHistory, favorites.contains(cand.id()),
            scored.otherGear(), english);
        return new SubstituteOption(
            cand.id(),
            cand.displayName(english),
            cand.origin(),
            cand.recordType(),
            cand.primaryMuscles(),
            cand.equipment(),
            cand.category(),
            suggestedWeight,
            suggestedReps,
            hasHistory,
            reason
        );
    }

    private static String buildReason(SubstituteProfile source, SubstituteProfile cand,
                                      boolean hasHistory, boolean isFavorite,
                                      boolean otherGear, boolean english) {
        String signal;
        if (hasHistory) {
            signal = english ? "Recent" : "近期练过";
        } else if (source.pattern() != MovementPattern.GENERAL && source.pattern() == cand.pattern()) {
            signal = english ? "Same pattern" : "同模式";
        } else if (isFavorite) {
            signal = english ? "Saved" : "已收藏";
        } else if ("compound".equals(source.mechanic()) && "compound".equals(cand.mechanic())) {
            signal = english ? "Compound" : "同肌群复合";
        } else {
            signal = english ? "Same muscle" : "同肌群";
        }

        Equipment primaryEq = primaryEquipment(cand);
        String gearLabel = equipmentLabel(primaryEq, english);
        if (otherGear && !gearLabel.isBlank()) {
            return english ? signal + " · " + gearLabel : signal + " · " + gearLabel + "平替";
        }
        if (!gearLabel.isBlank()) {
            return english ? signal + " · " + gearLabel : signal + " · " + gearLabel;
        }
        return english ? signal + " swap" : signal + "平替";
    }

    private static String equipmentLabel(Equipment equipment, boolean english) {
        if (equipment == null) {
            return "";
        }
        return switch (equipment) {
            case BARBELL -> english ? "Barbell" : "杠铃";
            case DUMBBELL -> english ? "Dumbbell" : "哑铃";
            case CABLE -> english ? "Cable" : "绳索";
            case SMITH -> english ? "Smith" : "史密斯";
            case MACHINE -> english ? "Machine" : "器械";
            case BODYWEIGHT -> english ? "Bodyweight" : "自重";
            case KETTLEBELL -> english ? "Kettlebell" : "壶铃";
            case BAND -> english ? "Band" : "弹力带";
            case EZ_BAR -> english ? "EZ Bar" : "曲杆";
            case PULL_UP_BAR -> english ? "Pull-up Bar" : "单杠";
            case PARALLETTES -> english ? "Parallettes" : "双杠";
            case RINGS -> english ? "Rings" : "吊环";
            case SUSPENSION -> english ? "TRX" : "悬挂带";
            case TRAP_BAR -> english ? "Trap Bar" : "六角杠";
            case LANDMINE -> english ? "Landmine" : "地雷管";
            case PLATE -> english ? "Plate" : "杠铃片";
            case BENCH -> english ? "Bench" : "训练凳";
            case MEDICINE_BALL -> english ? "Med Ball" : "药球";
            case STABILITY_BALL -> english ? "Swiss Ball" : "瑜伽球";
            case BOX -> english ? "Box" : "跳箱";
            case ROPE -> english ? "Rope" : "战绳";
            case CARDIO_MACHINE -> english ? "Cardio" : "有氧";
            case AB_WHEEL -> english ? "Ab Wheel" : "健腹轮";
            case FOAM_ROLLER -> english ? "Roller" : "泡沫轴";
            case OTHER, UNKNOWN -> "";
        };
    }

    private static int secondarySimilarityScore(SubstituteProfile src, SubstituteProfile cand) {
        if (!src.fineSecondaryMuscles().isEmpty() && !cand.fineSecondaryMuscles().isEmpty()) {
            return Math.round(jaccard(src.fineSecondaryMuscles(), cand.fineSecondaryMuscles()) * 60f);
        }
        if (!src.secondaryMuscles().isEmpty() && !cand.secondaryMuscles().isEmpty()) {
            return Math.round(jaccard(Set.copyOf(src.secondaryMuscles()), Set.copyOf(cand.secondaryMuscles())) * 60f);
        }
        return 0;
    }

    private static <T> float jaccard(Set<T> a, Set<T> b) {
        int intersection = 0;
        for (var item : a) {
            if (b.contains(item)) {
                intersection++;
            }
        }
        int union = a.size() + b.size() - intersection;
        return union == 0 ? 0f : (float) intersection / union;
    }

    private static int countOverlap(List<Muscle> a, List<Muscle> b) {
        if (a.isEmpty() || b.isEmpty()) {
            return 0;
        }
        int count = 0;
        for (var m : a) {
            if (b.contains(m)) {
                count++;
            }
        }
        return count;
    }

    private static boolean isRepsFamily(RecordType type) {
        return type == RecordType.WEIGHT_REPS
            || type == RecordType.BODYWEIGHT_REPS
            || type == RecordType.ASSISTED_REPS;
    }

    private static Set<Equipment> nonBodyweightEquipment(List<Equipment> equipment) {
        if (equipment == null || equipment.isEmpty()) {
            return Set.of();
        }
        var set = EnumSet.noneOf(Equipment.class);
        for (var item : equipment) {
            if (item != null && item != Equipment.BODYWEIGHT && item != Equipment.UNKNOWN) {
                set.add(item);
            }
        }
        return set;
    }

    private static boolean hasDifferentEquipment(SubstituteProfile candidate, Set<Equipment> currentGear) {
        if (currentGear.isEmpty()) {
            return false;
        }
        var gear = candidate.equipment();
        if (gear.isEmpty()) {
            return true;
        }
        for (var item : gear) {
            if (item != Equipment.BODYWEIGHT && item != Equipment.UNKNOWN && currentGear.contains(item)) {
                return false;
            }
        }
        return true;
    }

    private static Equipment primaryEquipment(SubstituteProfile candidate) {
        var gear = candidate.equipment();
        if (gear.isEmpty()) {
            return Equipment.BODYWEIGHT;
        }
        for (var item : gear) {
            if (item != Equipment.BODYWEIGHT && item != Equipment.UNKNOWN) {
                return item;
            }
        }
        return gear.getFirst();
    }

    private static String combineNames(String enName, String zhName) {
        String en = enName == null ? "" : enName.toLowerCase(Locale.ROOT);
        String zh = zhName == null ? "" : zhName.toLowerCase(Locale.ROOT);
        return en + " " + zh;
    }

    private static boolean containsAny(String haystack, String... needles) {
        for (var needle : needles) {
            if (haystack.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private record ScoredCandidate(SubstituteProfile profile, int score, boolean otherGear) {
    }
}
