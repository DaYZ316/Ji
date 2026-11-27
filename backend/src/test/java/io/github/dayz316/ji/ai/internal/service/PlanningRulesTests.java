package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.TrainingPlanning.Draft;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;
import static io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static org.junit.jupiter.api.Assertions.*;

class PlanningRulesTests {
    @Test
    void missingOrInventedEvidenceCannotUnlockPlanning() {
        var facts = new HashMap<String, Fact>();
        for (var key : PlanningRules.REQUIRED) facts.put(key, new Fact("已明确", "模型自己猜的"));
        var assessed = PlanningRules.grounded(assessment(facts), List.of("想锻炼，但时间没确定"));
        assertFalse(PlanningRules.ready(assessed));
        assertTrue(assessed.facts().isEmpty());
        assertEquals(3, PlanningRules.questions(assessed).size());
    }

    @Test
    void explicitDelegationIsGroundedAndOutstandingQuestionsStillBlockDrafts() {
        var facts = new HashMap<String, Fact>();
        for (var key : PlanningRules.REQUIRED) facts.put(key, new Fact("交给你拟定", "这些条件交给你决定"));
        var grounded = PlanningRules.grounded(assessment(facts), List.of("这些条件交给你决定"));
        assertTrue(PlanningRules.ready(grounded));
        var uncertain = new Assessment(grounded.facts(), List.of(new Question("clarify", "还需确认一个条件", List.of())), List.of(), List.of(), List.of());
        assertFalse(PlanningRules.ready(uncertain));
    }

    @Test
    void unknownWeightRequiresExplicitPermissionAndKnownWeightCannotBeInvented() {
        var unknown = assessment(Map.of());
        assertFalse(PlanningRules.loadConfirmed(unknown, draft(null, RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(assessment(Map.of("load", new Fact("LEAVE_EMPTY", "不知道重量"))), draft(null, RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(assessment(Map.of("load", new Fact("LEAVE_EMPTY", "重量不要留空"))), draft(null, RecordType.WEIGHT_REPS)));
        var empty = assessment(Map.of("load", new Fact("LEAVE_EMPTY", "重量先留空")));
        assertTrue(PlanningRules.loadConfirmed(empty, draft(null, RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(empty, draft(new BigDecimal("20"), RecordType.WEIGHT_REPS)));
        var known = assessment(Map.of("load", new Fact("PROVIDED", "用20公斤")));
        assertTrue(PlanningRules.loadConfirmed(known, draft(new BigDecimal("20.000"), RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(known, draft(new BigDecimal("30"), RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(known, draft(null, RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(assessment(Map.of("load", new Fact("PROVIDED", "用120公斤"))), draft(new BigDecimal("20"), RecordType.WEIGHT_REPS)));
        assertTrue(PlanningRules.loadConfirmed(unknown, draft(null, RecordType.BODYWEIGHT_REPS)));
    }

    @Test
    void emptyEquipmentFilterCannotSilentlyExpandAnExplicitDumbbellConstraint() {
        var facts = new HashMap<String, Fact>();
        for (var key : PlanningRules.REQUIRED) facts.put(key, new Fact("已确认", "仅哑铃"));
        var missingFilter = PlanningRules.grounded(assessment(facts), List.of("仅哑铃"));
        assertFalse(PlanningRules.ready(missingFilter));
        assertEquals("equipment", PlanningRules.questions(missingFilter).getFirst().id());
    }

    @Test
    void storedConditionsAreGroundedOnlyForTheirOwnFieldAndCannotAuthorizeLoads() {
        var profile = new io.github.dayz316.ji.identity.api.TrainingProfileQueries.Body(null, null, null, null, null,
            "增肌", "SOME", "家里", null);
        var stored = PlanningRules.profileFacts(profile);
        assertFalse(stored.containsKey("limitations"));
        var facts = new HashMap<>(stored);
        facts.put("time", new Fact("30分钟", "30分钟"));
        facts.put("limitations", new Fact("无", "没有限制"));
        facts.put("load", stored.get("goal"));
        var result = PlanningRules.grounded(assessment(facts), List.of("30分钟，没有限制"), stored);
        assertTrue(PlanningRules.ready(result));
        assertEquals(List.of(Equipment.BODYWEIGHT), result.equipment());
        assertFalse(result.facts().containsKey("load"));
        assertFalse(PlanningRules.loadConfirmed(result, draft(null, RecordType.WEIGHT_REPS)));
        facts.put("goal", new Fact("提升力量", stored.get("goal").evidence()));
        assertFalse(PlanningRules.grounded(assessment(facts), List.of(), stored).facts().containsKey("goal"));
        facts.put("goal", new Fact("体能", "今天练体能"));
        facts.put("equipment", new Fact("健身房", "今天去健身房"));
        result = PlanningRules.grounded(assessment(facts), List.of("今天练体能，今天去健身房，30分钟，没有限制"), stored);
        assertEquals("体能", result.facts().get("goal").value());
        assertTrue(PlanningRules.ready(result));
        assertTrue(result.equipment().isEmpty());
    }

    @Test
    void englishEquipmentAndLoadNegationRulesMatchExpectedSemantics() {
        var homeFacts = new HashMap<String, Fact>();
        homeFacts.put("goal", new Fact("Core", "Build core strength"));
        homeFacts.put("experience", new Fact("Beginner", "Beginner"));
        homeFacts.put("time", new Fact("30 min", "30 min"));
        homeFacts.put("equipment", new Fact("At home", "Workout at home"));
        homeFacts.put("limitations", new Fact("None", "No limitations"));
        var home = PlanningRules.grounded(assessment(homeFacts), List.of("Build core strength, Beginner, 30 min, Workout at home, No limitations"));
        assertTrue(PlanningRules.ready(home));
        assertEquals(List.of(Equipment.BODYWEIGHT), home.equipment());

        var homeGymFacts = new HashMap<>(homeFacts);
        homeGymFacts.put("equipment", new Fact("Home gym", "Have a home gym"));
        var homeGym = PlanningRules.grounded(assessment(homeGymFacts), List.of("Build core strength, Beginner, 30 min, Have a home gym, No limitations"));
        assertFalse(PlanningRules.ready(homeGym));
        assertTrue(homeGym.equipment().isEmpty());

        var gymFacts = new HashMap<>(homeFacts);
        gymFacts.put("equipment", new Fact("Commercial gym", "Training in a commercial gym"));
        var gym = PlanningRules.grounded(assessment(gymFacts), List.of("Build core strength, Beginner, 30 min, Training in a commercial gym, No limitations"));
        assertTrue(PlanningRules.ready(gym));

        var upToYouFacts = new HashMap<>(homeFacts);
        upToYouFacts.put("equipment", new Fact("Up to you", "Equipment is up to you"));
        assertTrue(PlanningRules.ready(PlanningRules.grounded(assessment(upToYouFacts), List.of("Build core strength, Beginner, 30 min, Equipment is up to you, No limitations"))));

        assertFalse(PlanningRules.loadConfirmed(assessment(Map.of("load", new Fact("LEAVE_EMPTY", "Please don't leave empty"))), draft(null, RecordType.WEIGHT_REPS)));
    }

    private Assessment assessment(Map<String, Fact> facts) {
        return new Assessment(facts, List.of(), List.of(), List.of(), List.of());
    }

    private Draft draft(BigDecimal weight, RecordType type) {
        return new Draft("计划", "", List.of(new PlanItemInput(UUID.randomUUID(), type, 90, "",
            List.of(new Target(new Values(8, weight, null, null), null)))));
    }
}
