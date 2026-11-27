package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.TrainingPlanning;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.PlanningModels.Assessment;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.Fact;
import static io.github.dayz316.ji.ai.internal.service.PrescriptionRules.*;
import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static org.junit.jupiter.api.Assertions.*;

class PrescriptionRulesTests {
    final UUID exercise = UUID.randomUUID();
    final AgentModels.Context ctx = new AgentModels.Context(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), List.of("今天练背，辅助引体向上50kg辅助4*12勉强，健身房训练", "60；无；这个随便你", "A，重量你先按照你的推断来"));

    PlanItemInput item(BigDecimal weight) {
        return new PlanItemInput(exercise, RecordType.ASSISTED_REPS, 120, "", List.of(new Target(new Values(12, weight, null, null), null)));
    }

    Assessment facts(Map<String, Fact> facts) {
        return new Assessment(facts, List.of(), List.of(), List.of(), List.of());
    }

    @Test
    void exactMixedLoadRegressionKeepsFiftyAndAddsCalibrationWithoutAnotherQuestion() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        var items = List.of(item(new BigDecimal("50")), item(null), item(null), item(null));
        var policies = loads(ctx, items, List.of(new LoadPolicy(0, LoadMode.USER_PROVIDED, "辅助引体向上50kg辅助", null, null, null, null)), null, List.of(), issues);
        assertTrue(issues.isEmpty());
        assertEquals(4, policies.size());
        var annotated = annotate(new TrainingPlanning.Draft("练背", "", items), policies);
        assertEquals(new BigDecimal("50"), annotated.exercises().getFirst().sets().getFirst().values().weight());
        assertTrue(annotated.exercises().get(1).notes().contains("训练时试重"));
        assertNull(annotated.exercises().get(1).sets().getFirst().values().weight());
    }

    @Test
    void knownFactsAreReusedAndThreeMissingNoncriticalConditionsBecomeVisibleDefaults() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        var advice = conditions(facts(Map.of("goal", new Fact("背部", "今天练背"), "limitations", new Fact("无", "无"))), ctx, Map.of(), issues);
        assertTrue(issues.isEmpty());
        assertEquals(3, advice.stream().filter(c -> c.source().equals("DEFAULT")).count());
    }

    @Test
    void unknownLimitationsStillNeedOneUserFact() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        conditions(facts(Map.of("goal", new Fact("背部", "今天练背"))), ctx, Map.of(), issues);
        assertEquals(List.of("conditions.facts.limitations"), issues.stream().map(ToolFeedback.Issue::path).toList());
    }

    @Test
    void fabricatedConcatenationIsModelRepairableRatherThanAnotherUserQuestion() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        conditions(facts(Map.of("goal", new Fact("练背", "用户：今天练背"), "limitations", new Fact("无", "无"))), ctx, Map.of(), issues);
        var feedback = assertThrows(ToolFeedback.class, () -> ToolFeedback.check(issues));
        assertEquals(ToolFeedback.NextAction.FIX_ARGUMENTS, feedback.nextAction);
        assertEquals("conditions.facts.goal.evidence", issues.getFirst().path());
    }

    @Test
    void noHistoryCannotTurnDelegationIntoInventedKilograms() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        loads(ctx, List.of(item(new BigDecimal("20"))), null, null, List.of(), issues);
        assertEquals("LOAD_SOURCE", issues.getFirst().type());
        assertTrue(issues.getFirst().repair().contains("SELF_SELECT"));
    }

    @Test
    void selfSelectRejectsNumberAndMissingInstructionsTogether() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        loads(ctx, List.of(item(new BigDecimal("50"))), List.of(new LoadPolicy(0, LoadMode.SELF_SELECT, null, null, null, null, null)), null, List.of(), issues);
        assertEquals(2, issues.size());
    }

    @Test
    void historicalReferenceUsesExactExerciseAndTypeAndRealActualWeight() {
        var id = UUID.randomUUID();
        var history = List.of(new TrainingPlanning.HistoryEntry(id, "历史", WorkoutStatus.COMPLETED, Instant.now(), Instant.now(), List.of(new TrainingPlanning.HistoryExercise(exercise, "引体", RecordType.ASSISTED_REPS, 2, 2, new Values(12, new BigDecimal("50.000"), null, null), Instant.now()))));
        var issues = new ArrayList<ToolFeedback.Issue>();
        loads(ctx, List.of(item(new BigDecimal("50"))), List.of(new LoadPolicy(0, LoadMode.HISTORY_REFERENCE, null, id, null, null, null)), null, history, issues);
        assertTrue(issues.isEmpty());
        loads(ctx, List.of(item(new BigDecimal("55"))), List.of(new LoadPolicy(0, LoadMode.HISTORY_REFERENCE, null, id, null, null, null)), null, history, issues);
        assertEquals("HISTORY_MISMATCH", issues.getFirst().type());
    }

    @Test
    void anotherExerciseCannotSupplyAHistoryWeight() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        loads(ctx, List.of(item(new BigDecimal("50"))), List.of(new LoadPolicy(0, LoadMode.HISTORY_REFERENCE, null, UUID.randomUUID(), null, null, null)), null, List.of(), issues);
        assertEquals("loadPolicies[0].historyId", issues.getFirst().path());
    }

    @Test
    void legacyProvidedArgumentsRemainReadableWithUnknownExercisesLeftEmpty() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        var policies = loads(ctx, List.of(item(new BigDecimal("50")), item(null)), null, new Fact("PROVIDED", "辅助引体向上50kg辅助"), List.of(), issues);
        assertTrue(issues.isEmpty());
        assertEquals(LoadMode.SELF_SELECT, policies.get(1).mode());
    }

    @Test
    void bundledSkillsHaveLiveDecodableExamplesAndRequiredVersions() {
        var skills = new RuntimeSkills();
        assertTrue(skills.read("plan-operations").content().contains("50kg"));
        assertThrows(ToolFeedback.class, () -> RuntimeSkills.require(ctx, "plan_create"));
        assertThrows(ToolFeedback.class, () -> RuntimeSkills.require(ctx, "weekly_plan_apply"));
        RuntimeSkills.require(new AgentModels.Context(ctx.user(), ctx.task(), ctx.operation(), ctx.userMessages(), Map.of("plan-operations", RuntimeSkills.VERSION, "training-prescription", RuntimeSkills.VERSION)), "plan_create");
        RuntimeSkills.require(new AgentModels.Context(ctx.user(), ctx.task(), ctx.operation(), ctx.userMessages(), Map.of("plan-operations", RuntimeSkills.VERSION, "training-prescription", RuntimeSkills.VERSION)), "weekly_plan_apply");
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), JsonMapper.builder().build());
            var content = skills.read("plan-operations").content();
            int start = content.indexOf("```json\n") + 8;
            var example = content.substring(start, content.indexOf("\n```", start));
            var json = JsonMapper.builder().build();
            var arguments = new LinkedHashMap<String, Object>(json.readValue(example, Map.class));
            arguments.put("version", 0);
            arguments.put("draft", new TrainingPlanning.Draft("测试", "", List.of(item(new BigDecimal("50")), item(null))));
            arguments.put("conditions", facts(Map.of("goal", new Fact("背部", "今天练背"), "limitations", new Fact("无", "无"))));
            assertInstanceOf(AgentTools.PlanWrite.class, tools.decode("plan_create", json.writeValueAsString(arguments)));
        }
    }

    @Test
    void conflictAndOwnershipHaveDifferentRepairActionsWithoutLeakingResources() {
        var json = JsonMapper.builder().build();
        assertEquals(ToolFeedback.NextAction.REFRESH_RESOURCE, ToolFeedback.result(AiService.problem(409, "AI_PLANNING_CONFLICT")).get("nextAction"));
        var result = ToolFeedback.result(AiService.problem(404, "TRAINING_NOT_FOUND"));
        assertFalse(json.writeValueAsString(result).contains(ctx.user().toString()));
    }

    @Test
    void duplicateAndOutOfRangeLoadIndexesAreReportedTogether() {
        var issues = new ArrayList<ToolFeedback.Issue>();
        loads(ctx, List.of(item(null)), List.of(calibration(0), calibration(0), calibration(3)), null, List.of(), issues);
        assertEquals(2, issues.size());
    }

    @Test
    void omittedProfileFactsAreHydratedAndTranslatedProfileValuesAreCanonicalized() {
        var profile = Map.of(
            "goal", new Fact("减脂训练", "个人资料·主要目标：减脂训练"),
            "experience", new Fact("有一定训练经验", "个人资料·训练经验：有一定训练经验"),
            "equipment", new Fact("健身房", "个人资料·常用训练场景：健身房")
        );
        var englishCtx = new AgentModels.Context(ctx.user(), ctx.task(), ctx.operation(),
            List.of("Create a one-day abdominal workout plan", "No limitations"), Map.of(), true);

        // Case 1: Model omits profile-backed facts; server hydrates them automatically.
        var omittedIssues = new ArrayList<ToolFeedback.Issue>();
        var hydrated = conditions(facts(Map.of("limitations", new Fact("None", "No limitations"))), englishCtx, profile, omittedIssues);
        assertTrue(omittedIssues.isEmpty());
        assertEquals("减脂训练", hydrated.stream().filter(c -> c.key().equals("goal")).findFirst().orElseThrow().value());
        assertEquals("PROFILE", hydrated.stream().filter(c -> c.key().equals("equipment")).findFirst().orElseThrow().source());
        assertEquals("Assumed 30 minutes", hydrated.stream().filter(c -> c.key().equals("time")).findFirst().orElseThrow().value());

        // Case 2: Model supplies English-translated values with verbatim Chinese profile evidence; server canonicalizes to authoritative stored values.
        var translatedIssues = new ArrayList<ToolFeedback.Issue>();
        var canonicalized = conditions(facts(Map.of(
            "goal", new Fact("One-day abdominal workout within fat-loss goal", "个人资料·主要目标：减脂训练"),
            "experience", new Fact("Some training experience", "个人资料·训练经验：有一定训练经验"),
            "equipment", new Fact("Gym setting", "个人资料·常用训练场景：健身房"),
            "limitations", new Fact("None", "No limitations")
        )), englishCtx, profile, translatedIssues);
        assertTrue(translatedIssues.isEmpty());
        assertEquals("减脂训练", canonicalized.stream().filter(c -> c.key().equals("goal")).findFirst().orElseThrow().value());
        assertEquals("健身房", canonicalized.stream().filter(c -> c.key().equals("equipment")).findFirst().orElseThrow().value());
        assertEquals("PROFILE", canonicalized.stream().filter(c -> c.key().equals("experience")).findFirst().orElseThrow().source());

        // Case 3: Wrong evidence still fails with bilingual repair instructions.
        var badIssues = new ArrayList<ToolFeedback.Issue>();
        conditions(facts(Map.of(
            "goal", new Fact("Fat loss", "减脂训练"),
            "limitations", new Fact("None", "No limitations")
        )), englishCtx, profile, badIssues);
        assertEquals(1, badIssues.size());
        assertEquals("UNGROUNDED_EVIDENCE", badIssues.getFirst().type());
        assertTrue(badIssues.getFirst().repair().contains("Omit unchanged profile facts"));
    }

    @Test
    void englishContextProducesEnglishSelfSelectCalibrationNotes() {
        var englishCtx = new AgentModels.Context(ctx.user(), ctx.task(), ctx.operation(),
            List.of("Build an ab plan"), Map.of(), true);
        var issues = new ArrayList<ToolFeedback.Issue>();
        var items = List.of(item(null));
        var policies = loads(englishCtx, items, null, null, List.of(), issues);
        assertTrue(issues.isEmpty());
        var annotated = annotate(new TrainingPlanning.Draft("Ab Plan", "", items), policies, true);
        String notes = annotated.exercises().getFirst().notes();
        assertTrue(notes.contains("Self-select load during workout."));
        assertFalse(notes.codePoints().anyMatch(c -> Character.UnicodeScript.of(c) == Character.UnicodeScript.HAN));
    }
}
