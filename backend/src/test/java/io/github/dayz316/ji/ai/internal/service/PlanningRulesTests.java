package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.*;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static io.github.dayz316.ji.training.api.ExerciseModels.*;
import io.github.dayz316.ji.training.api.TrainingPlanning.Draft;
import static org.junit.jupiter.api.Assertions.*;

class PlanningRulesTests {
    @Test void missingOrInventedEvidenceCannotUnlockPlanning() {
        var facts=new HashMap<String,Fact>();
        for(var key:PlanningRules.REQUIRED) facts.put(key,new Fact("已明确","模型自己猜的"));
        var assessed=PlanningRules.grounded(assessment(facts),List.of("想锻炼，但时间没确定"));
        assertFalse(PlanningRules.ready(assessed));
        assertTrue(assessed.facts().isEmpty());
        assertEquals(3,PlanningRules.questions(assessed).size());
    }
    @Test void explicitDelegationIsGroundedAndOutstandingQuestionsStillBlockDrafts() {
        var facts=new HashMap<String,Fact>();
        for(var key:PlanningRules.REQUIRED) facts.put(key,new Fact("交给你拟定","这些条件交给你决定"));
        var grounded=PlanningRules.grounded(assessment(facts),List.of("这些条件交给你决定"));
        assertTrue(PlanningRules.ready(grounded));
        var uncertain=new Assessment(grounded.facts(),List.of(new Question("clarify","还需确认一个条件",List.of())),List.of(),List.of(),List.of());
        assertFalse(PlanningRules.ready(uncertain));
    }
    @Test void unknownWeightRequiresExplicitPermissionAndKnownWeightCannotBeInvented() {
        var unknown=assessment(Map.of());
        assertFalse(PlanningRules.loadConfirmed(unknown,draft(null,RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(assessment(Map.of("load",new Fact("LEAVE_EMPTY","不知道重量"))),draft(null,RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(assessment(Map.of("load",new Fact("LEAVE_EMPTY","重量不要留空"))),draft(null,RecordType.WEIGHT_REPS)));
        var empty=assessment(Map.of("load",new Fact("LEAVE_EMPTY","重量先留空")));
        assertTrue(PlanningRules.loadConfirmed(empty,draft(null,RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(empty,draft(new BigDecimal("20"),RecordType.WEIGHT_REPS)));
        var known=assessment(Map.of("load",new Fact("PROVIDED","用20公斤")));
        assertTrue(PlanningRules.loadConfirmed(known,draft(new BigDecimal("20.000"),RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(known,draft(new BigDecimal("30"),RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(known,draft(null,RecordType.WEIGHT_REPS)));
        assertFalse(PlanningRules.loadConfirmed(assessment(Map.of("load",new Fact("PROVIDED","用120公斤"))),draft(new BigDecimal("20"),RecordType.WEIGHT_REPS)));
        assertTrue(PlanningRules.loadConfirmed(unknown,draft(null,RecordType.BODYWEIGHT_REPS)));
    }
    @Test void emptyEquipmentFilterCannotSilentlyExpandAnExplicitDumbbellConstraint() {
        var facts=new HashMap<String,Fact>();
        for(var key:PlanningRules.REQUIRED) facts.put(key,new Fact("已确认","仅哑铃"));
        var missingFilter=PlanningRules.grounded(assessment(facts),List.of("仅哑铃"));
        assertFalse(PlanningRules.ready(missingFilter));
        assertEquals("equipment",PlanningRules.questions(missingFilter).getFirst().id());
    }
    private Assessment assessment(Map<String,Fact> facts) { return new Assessment(facts,List.of(),List.of(),List.of(),List.of()); }
    private Draft draft(BigDecimal weight,RecordType type) {
        return new Draft("计划","",List.of(new PlanItemInput(UUID.randomUUID(),type,90,"",
            List.of(new Target(new Values(8,weight,null,null),null)))));
    }
}
