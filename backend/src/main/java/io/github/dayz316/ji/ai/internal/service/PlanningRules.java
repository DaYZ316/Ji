package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.TrainingPlanning.Draft;

import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;
import static io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;

/**
 * Deterministic gates are applied to every proposal, including manually edited drafts.
 */
public final class PlanningRules {
    static final List<String> REQUIRED = List.of("goal", "experience", "time", "equipment", "limitations");
    static final Map<String, String> LABELS = Map.of(
        "goal", "这次训练的主要目标或想练的部位是什么？",
        "experience", "你的训练经验如何？有哪些熟悉的动作？",
        "time", "这次可以安排多长时间？",
        "equipment", "这次在哪里训练？",
        "limitations", "本次有哪些不适合的动作或需要避开的限制？没有也请说明。",
        "load", "负重动作需要怎样填写重量？你可以提供熟悉的重量，也可以确认先留空。"
    );
    static final Set<String> KEYS = Set.of("goal", "experience", "time", "equipment", "limitations", "load");

    private PlanningRules() {
    }

    public static Assessment grounded(Assessment assessment, List<String> userMessages) {
        return grounded(assessment, userMessages, Map.of());
    }

    public static Map<String, Fact> profileFacts(io.github.dayz316.ji.identity.api.TrainingProfileQueries.Body profile) {
        var facts = new LinkedHashMap<String, Fact>();
        if (profile == null) {
            return facts;
        }
        profileFact(facts, "goal", "主要目标", profile.trainingGoal());
        String experience = profile.trainingExperience() == null ? null : switch (profile.trainingExperience()) {
            case "BEGINNER" -> "刚开始训练";
            case "SOME" -> "有一定训练经验";
            case "REGULAR" -> "长期规律训练";
            default -> null;
        };
        profileFact(facts, "experience", "训练经验", experience);
        profileFact(facts, "equipment", "常用训练场景", profile.trainingLocation());
        profileFact(facts, "limitations", "长期训练限制", profile.trainingLimitations());
        return Map.copyOf(facts);
    }

    private static void profileFact(Map<String, Fact> facts, String key, String label, String value) {
        if (value != null && !value.isBlank()) {
            facts.put(key, new Fact(value, "个人资料·" + label + "：" + value));
        }
    }

    public static Assessment grounded(Assessment assessment, List<String> userMessages, Map<String, Fact> profileFacts) {
        var facts = new LinkedHashMap<String, Fact>();
        assessment.facts().forEach((key, fact) -> {
            if (KEYS.contains(key) && !fact.value().isBlank() && !fact.evidence().isBlank()
                && !fact.value().strip().matches("(?i)(unknown|unsure|uncertain|未知|不知道|不清楚|不确定|待确认|未提供|未明确)")
                && (userMessages.stream().anyMatch(message -> message.contains(fact.evidence()))
                || fact.equals(profileFacts.get(key)))) {
                facts.put(key, fact);
            }
        });
        var equipment = assessment.equipment();
        var location = facts.get("equipment");
        if (location != null && location.value().strip().matches("(?i)(家里|居家|户外|at\\s+home|home(\\s+only|\\s+workout)?|outdoors?|bodyweight\\s+only)")) {
            equipment = List.of(Equipment.BODYWEIGHT);
        }
        return new Assessment(facts, assessment.questions(), assessment.muscles(), equipment, assessment.exerciseNames());
    }

    public static List<Question> questions(Assessment assessment) {
        var result = new ArrayList<>(assessment.questions());
        for (var key : REQUIRED) {
            if (result.size() >= 3) {
                break;
            }
            if (!assessment.facts().containsKey(key) && result.stream().noneMatch(q -> q.id().equals(key))) {
                result.add(new Question(key, LABELS.get(key), "equipment".equals(key) ? List.of("家里", "健身房", "户外") : List.of()));
            }
        }
        if (result.size() < 3 && assessment.facts().containsKey("equipment") && !equipmentReady(assessment)
            && result.stream().noneMatch(q -> "equipment".equals(q.id()))) {
            result.add(new Question("equipment", LABELS.get("equipment"), List.of("家里", "健身房", "户外")));
        }
        return List.copyOf(result);
    }

    public static boolean ready(Assessment assessment) {
        return assessment.questions().isEmpty() && assessment.facts().keySet().containsAll(REQUIRED) && equipmentReady(assessment);
    }

    private static boolean equipmentReady(Assessment assessment) {
        var fact = assessment.facts().get("equipment");
        var flexibleEquipment = java.util.regex.Pattern.compile(
            "(?i)(不限器械|器械不限|不限制器械|器械齐全|全套器械|所有器械|所有设备|完整健身房|交给你|你来?决定|你来?安排|你来?定|commercial\\s+gym|full\\s+gym|gym\\s+setting|at\\s+(the\\s+)?gym|any\\s+equipment|all\\s+equipment|up\\s+to\\s+you|you\\s+decide|your\\s+choice)");
        return !assessment.equipment().isEmpty() || (fact != null && (fact.value().strip().matches("(?i)(健身房|gym)")
            || flexibleEquipment.matcher(fact.value()).find()
            || flexibleEquipment.matcher(fact.evidence()).find()));
    }

    public static boolean loadConfirmed(Assessment assessment, Draft draft) {
        boolean weighted = draft.exercises().stream().anyMatch(e -> Set.of(RecordType.WEIGHT_REPS, RecordType.WEIGHT_DURATION, RecordType.ASSISTED_REPS).contains(e.recordType()));
        if (!weighted) {
            return true;
        }
        var load = assessment.facts().get("load");
        if (load == null) {
            return false;
        }
        if ("LEAVE_EMPTY".equals(load.value())) {
            return !java.util.regex.Pattern.compile("(?i)不要留空|不能留空|不允许留空|不得留空|别留空|不想留空|不留空|don['’]?t\\s+leave|do\\s+not\\s+leave|not\\s+leave\\s+(it\\s+)?(empty|blank)").matcher(load.evidence()).find()
                && java.util.regex.Pattern.compile("(?i)留空|先不填|暂不填|暂时不填|自行填|自己填|我来填|自行选|自己选|我来选|训练时填|训练时选|到时填|leave.{0,12}(empty|blank)|fill.{0,12}(later|myself)").matcher(load.evidence()).find()
                && draft.exercises().stream()
                .flatMap(e -> e.sets().stream()).allMatch(s -> s.values() == null || s.values().weight() == null);
        }
        return "PROVIDED".equals(load.value()) && draft.exercises().stream()
            .filter(e -> Set.of(RecordType.WEIGHT_REPS, RecordType.WEIGHT_DURATION, RecordType.ASSISTED_REPS).contains(e.recordType()))
            .flatMap(e -> e.sets().stream()).allMatch(s -> s.values() != null && s.values().weight() != null
                && java.util.regex.Pattern.compile("(?<![0-9.])" + java.util.regex.Pattern.quote(s.values().weight().stripTrailingZeros().toPlainString()) + "(?:\\.0+)?(?![0-9.])")
                .matcher(load.evidence()).find());
    }

    public static Question loadQuestion() {
        return new Question("load", LABELS.get("load"), List.of("重量先留空，我训练时填写", "我会提供熟悉的重量"));
    }
}
