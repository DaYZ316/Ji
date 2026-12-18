package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.*;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.identity.internal.service.UserProfileService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.training.api.TrainingModels;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import io.github.dayz316.ji.training.internal.service.ExerciseService;
import io.github.dayz316.ji.training.internal.service.TrainingService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.*;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;
import static io.github.dayz316.ji.ai.internal.service.TaskModels.*;
import static io.github.dayz316.ji.training.api.ExerciseModels.*;
import static io.github.dayz316.ji.training.api.TrainingAdjustments.*;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ActiveProfiles("dev")
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=planning-test-secret", "AI_BUILTIN_MODEL=planning-model",
    "AI_LIMIT_MEMBER_BUILTIN=100"
})
class JioTaskTests extends InfrastructureTestSupport {
    @Autowired
    TaskService tasks;
    @Autowired
    io.github.dayz316.ji.ai.internal.mapper.AiTaskEntryMapper entryRows;
    @Autowired
    TaskRunner runner;
    @Autowired
    AgentRuntime agent;
    @Autowired
    AgentTools tools;
    @Autowired
    ChatUpdates chat;
    @Autowired
    ChatRunHub runHub;
    @Autowired
    ChatTitles titles;
    @Autowired
    io.github.dayz316.ji.identity.internal.security.TokenService tokens;
    @Autowired
    io.github.dayz316.ji.identity.internal.mapper.SessionMapper sessions;
    @Autowired
    io.github.dayz316.ji.identity.internal.mapper.UserMapper userRows;
    @Autowired
    AiMemoryService memories;
    @Autowired
    PlanningService planning;
    @Autowired
    IdentityService identity;
    @Autowired
    io.github.dayz316.ji.membership.internal.service.MembershipService membership;
    @Autowired
    UserProfileService profiles;
    @Autowired
    ExerciseService exercises;
    @Autowired
    TrainingService training;
    @Autowired
    DataSource dataSource;
    @Autowired
    io.github.dayz316.ji.ai.internal.service.AiService ai;
    @Autowired
    io.github.dayz316.ji.ai.internal.mapper.AiTaskImageMapper imageRows;
    @Autowired
    jakarta.validation.Validator validator;
    @MockitoBean
    AiUpstream upstream;

    @BeforeEach
    void prepare() {
        reset(upstream);
    }

    @AfterEach
    void drainTitleTasks() throws InterruptedException {
        long end = System.nanoTime() + 5_000_000_000L;
        while (titles.pending() > 0 && System.nanoTime() < end) {
            Thread.sleep(20);
        }
    }

    private UUID user() {
        UUID id = identity.createAccount("jio_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12), "jio-test-password-123").id;
        membership.grant(id, io.github.dayz316.ji.membership.api.MembershipTier.MEMBER,
            Instant.now(), null, "测试会员");
        return id;
    }

    private Task create(UUID user) {
        return tasks.create(user, new Create(UUID.randomUUID(), 0, TaskType.AGENT, null, null, null));
    }

    private Detail exercise(UUID user) {
        return exercises.save(user, null, new Input("小迹自重动作", null, List.of(), List.of(Muscle.CHEST), List.of(), List.of(Equipment.BODYWEIGHT),
            Category.STRENGTH, RecordType.BODYWEIGHT_REPS, "自重教学", "", "", null));
    }

    private TrainingPlanning.Draft draft(UUID exercise, int sets) {
        return new TrainingPlanning.Draft("居家训练", "", List.of(new PlanItemInput(exercise, RecordType.BODYWEIGHT_REPS, 60, "",
            java.util.stream.IntStream.range(0, sets).mapToObj(i -> new Target(new Values(8, null, null, null), 60)).toList())));
    }

    private TrainingModels.Session workout(UUID user, UUID exercise) {
        var d = draft(exercise, 3);
        var plan = training.createPlan(user, new PlanInput(UUID.randomUUID(), Instant.now(), 0, d.name(), d.notes(), d.exercises()));
        return training.start(user, new StartInput(UUID.randomUUID(), Instant.now(), plan.id(), plan.version()));
    }

    private Adjustment adjustment(TrainingModels.Session w) {
        return new Adjustment(w.version(), w.exercises().stream().map(e -> new AdjustedItem(e.id(), e.exerciseId(), e.recordType(), e.restSeconds(), e.notes(),
            e.sets().stream().limit(2).map(s -> new AdjustedSet(s.id(), new Target(s.status() == SetStatus.PENDING ? new Values(6, null, null, null) : s.target(), s.status() == SetStatus.PENDING ? 45 : s.restSeconds()))).toList())).toList());
    }

    private AiUpstream.AgentCompletion call(String name, Object args) {
        return new AiUpstream.AgentCompletion("", List.of(new AiUpstream.ToolCall("call_" + UUID.randomUUID(), "function", new AiUpstream.FunctionCall(name, jsonMapper.writeValueAsString(args)))), 10L, 5L);
    }

    private AiUpstream.AgentCompletion answer() {
        return new AiUpstream.AgentCompletion("已根据真实工具结果处理", List.of(), 10L, 5L);
    }

    private Task turn(UUID user, Task task, String message) {
        var input = new TurnInput(UUID.randomUUID(), task.version(), message);
        var queued = tasks.submit(user, task.id(), input);
        assertTrue(queued.processing());
        runner.run(user, task.id(), input.operationId(), message);
        return tasks.get(user, task.id());
    }

    private void respond(AiUpstream.AgentCompletion... replies) {
        var scripted = Arrays.asList(replies);
        doReturn(scripted.getFirst(), scripted.subList(1, scripted.size()).toArray()).when(upstream)
            .agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
    }

    private ToolView latest(UUID user, Task task) {
        return agent.list(user, task.id()).getFirst();
    }

    private String entryText(TaskModels.Entry entry) {
        return jsonMapper.valueToTree(entry.content()).asString();
    }

    private Task awaitTitle(UUID user, UUID task, String expected) throws InterruptedException {
        long end = System.nanoTime() + 5_000_000_000L;
        while (System.nanoTime() < end) {
            var current = tasks.get(user, task);
            if (expected.equals(current.title())) {
                return current;
            }
            Thread.sleep(20);
        }
        return tasks.get(user, task);
    }

    private Task awaitTitleSettled(UUID user, UUID task) throws InterruptedException {
        long end = System.nanoTime() + 5_000_000_000L;
        while (System.nanoTime() < end) {
            var current = tasks.get(user, task);
            if (!current.titlePending()) {
                return current;
            }
            Thread.sleep(20);
        }
        return tasks.get(user, task);
    }

    private io.github.dayz316.ji.ai.internal.entity.AiTaskEntry feedbackEntry(UUID user, UUID task, String kind) {
        var row = new io.github.dayz316.ji.ai.internal.entity.AiTaskEntry();
        row.id = UUID.randomUUID();
        row.userId = user;
        row.taskId = task;
        row.kind = kind;
        row.content = "USER".equals(kind) ? "\"请求\"" : "{\"rationale\":\"回复\"}";
        row.createdAt = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        entryRows.insert(row);
        return row;
    }

    @Test
    void replyFeedbackPersistsSwitchesAndClearsWithoutChangingTheConversation() {
        var owner = user();
        var task = create(owner);
        var reply = feedbackEntry(owner, task.id(), "ASSISTANT");
        assertEquals(Feedback.NONE, tasks.entries(owner, task.id(), 0).items().getFirst().feedback());

        tasks.feedback(owner, task.id(), reply.id, new FeedbackUpdate(Feedback.LIKE));
        assertEquals(Feedback.LIKE, tasks.entries(owner, task.id(), 0).items().getFirst().feedback());

        tasks.feedback(owner, task.id(), reply.id, new FeedbackUpdate(Feedback.DISLIKE));
        assertEquals(Feedback.DISLIKE, tasks.entries(owner, task.id(), 0).items().getFirst().feedback());

        tasks.feedback(owner, task.id(), reply.id, new FeedbackUpdate(Feedback.NONE));
        assertEquals(Feedback.NONE, tasks.entries(owner, task.id(), 0).items().getFirst().feedback());
    }

    @Test
    void firstAgentTurnGeneratesOneTitleWithoutChangingActivityTime() throws Exception {
        var owner = user();
        var task = create(owner);
        respond(answer());
        var release = new CountDownLatch(1);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong())).thenAnswer(invocation -> {
            release.await(5, TimeUnit.SECONDS);
            return new AiUpstream.Completion("深蹲训练安排", 7L, 2L);
        });
        turn(owner, task, "帮我安排深蹲训练，每周三次");
        var afterTurn = tasks.get(owner, task.id());
        assertTrue(afterTurn.titlePending());
        release.countDown();
        var titled = awaitTitle(owner, task.id(), "深蹲训练安排");
        assertEquals("深蹲训练安排", titled.title());
        assertFalse(titled.titlePending());
        assertEquals(afterTurn.updatedAt(), titled.updatedAt());
    }

    @Test
    void reasoningArrivesBeforeUpstreamCompletionAndSurvivesStop() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        doAnswer(invocation -> {
            java.util.function.Consumer<String> sink = invocation.getArgument(6);
            var m = sink.getClass().getDeclaredMethod("reasoning", String.class, String.class);
            m.setAccessible(true);
            m.invoke(sink, "先核对今天的训练资料", "SUMMARY");
            sink.accept("正在生成建议");
            entered.countDown();
            try {
                release.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new ApiProblem(502, "AI_UPSTREAM_FAILED", "problem.ai.AI_UPSTREAM_FAILED");
            }
            return answer();
        }).when(upstream).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());

        var input = new TurnInput(UUID.randomUUID(), task.version(), "看看今天适合怎么练");
        tasks.submit(owner, task.id(), input);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var job = executor.submit(() -> runner.run(owner, task.id(), input.operationId(), input.message()));
            assertTrue(entered.await(5, TimeUnit.SECONDS));
            runHub.checkpointAll();
            var liveSnap = runHub.snapshot(task.id());
            assertTrue(liveSnap.active());
            assertEquals("正在生成建议", liveSnap.text());
            assertEquals("先核对今天的训练资料", liveSnap.reasoning().text());

            var current = tasks.get(owner, task.id());
            agent.stop(owner, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), current.version()));
            release.countDown();
            job.get(5, TimeUnit.SECONDS);
        }
        var stopped = tasks.get(owner, task.id());
        assertEquals("OPEN", stopped.status());
        assertEquals("STOPPED", stopped.displayState());
        var entry = tasks.entries(owner, task.id(), 0).items().stream().filter(e -> e.kind().equals("ASSISTANT")).findFirst().orElseThrow();
        var content = jsonMapper.valueToTree(entry.content());
        assertEquals("先核对今天的训练资料", content.path("reasoning").path("text").asString());
        assertEquals("INTERRUPTED", content.path("streamState").asString());
    }

    @Test
    void resubmitHistoricalRequestRemovesLaterTurnsAndKeepsThePrefix() throws Exception {
        UUID owner = user();
        var task = create(owner);
        when(upstream.agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any()))
            .thenReturn(new AiUpstream.AgentCompletion("第一轮回答", List.of(), 10L, 5L))
            .thenReturn(new AiUpstream.AgentCompletion("原始第二轮回答", List.of(), 10L, 5L))
            .thenReturn(new AiUpstream.AgentCompletion("修改后回答", List.of(), 10L, 5L));
        var first = awaitTitleSettled(owner, turn(owner, task, "第一轮问题").id());
        var second = turn(owner, first, "原始第二轮问题");
        var lastUser = tasks.entries(owner, second.id(), 0).items().stream()
            .filter(e -> e.kind().equals("USER") && "原始第二轮问题".equals(entryText(e))).findFirst().orElseThrow();

        var accepted = tasks.resubmit(owner, second.id(), lastUser.id(), new Resubmit(UUID.randomUUID(), second.version(), "修改后的请求"));
        runner.run(owner, second.id(), accepted.operationId(), "修改后的请求");
        var done = tasks.get(owner, second.id());
        assertEquals("ANSWERED", done.displayState());
        var after = tasks.entries(owner, second.id(), 0).items();
        assertFalse(after.stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("原始第二轮回答")));
        assertTrue(after.stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("修改后回答")));
    }

    @Test
    void writeToolsAndNavigateExecuteDirectlyWithoutConsentHarness() {
        UUID owner = user(), other = user();
        var otherExercise = exercise(other);
        respond(
            call("profile_update", Map.of("field", "weightKg", "value", "70")),
            call("navigate", Map.of("page", "PROFILE", "label", "查看我的资料")),
            answer());
        var done = turn(owner, create(owner), "体重70，帮我保存并打开资料页");
        assertFalse(done.processing());
        assertEquals("ANSWERED", done.displayState());
        assertEquals(0, profiles.trainingProfile(owner).weightKg().compareTo(new java.math.BigDecimal("70")));

        var allTools = agent.list(owner, done.id());
        var navTool = allTools.stream().filter(t -> t.name().equals("navigate")).findFirst().orElseThrow();
        assertEquals("SUCCEEDED", navTool.state());
        var navResult = jsonMapper.valueToTree(navTool.result()).path("data");
        assertEquals("/profile", navResult.path("destination").asString());
        assertEquals("查看我的资料", navResult.path("label").asString());

        respond(call("exercise_get", Map.of("id", otherExercise.id())), answer());
        var errorTurn = turn(owner, done, "读取其他用户动作");
        assertEquals("FAILED", latest(owner, errorTurn).state());
        assertThrows(ApiProblem.class, () -> tools.decode("navigate", "{\"page\":\"PROFILE\",\"url\":\"https://example.com\"}"));
    }

    @Test
    void outputPreferencesAreAccountScopedAndVersioned() {
        UUID owner = user(), other = user();
        assertEquals(OutputPreferences.defaults(), agent.defaults(owner).output());
        var output = new OutputPreferences(true, true, false);
        var input = new DefaultsInput(UUID.randomUUID(), 0, null, output);
        var saved = agent.defaults(owner, input);
        assertEquals(output, saved.output());
        assertEquals(saved, agent.defaults(owner, input));
        assertEquals(OutputPreferences.defaults(), agent.defaults(other).output());
        assertThrows(ApiProblem.class, () -> agent.defaults(owner, new DefaultsInput(UUID.randomUUID(), 0, null, OutputPreferences.defaults())));
    }

    @Test
    void workoutAdjustmentPreservesCompletedSetsAndTemplate() {
        UUID owner = user();
        var e = exercise(owner);
        var w = workout(owner, e.id());
        UUID first = w.exercises().getFirst().sets().getFirst().id();
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.START_SET, first, null, null, null, null, null));
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.COMPLETE_SET, first, null, new Values(7, null, null, null), null, null, null));
        var applied = training.applyAdjustment(owner, w.id(), UUID.randomUUID(), Instant.now(), adjustment(w));
        assertEquals(7, applied.exercises().getFirst().sets().getFirst().actual().reps());
        assertEquals(6, applied.exercises().getFirst().sets().get(1).target().reps());
        assertEquals(3, training.plan(owner, w.planId()).exercises().getFirst().sets().size());
    }

    @Test
    void stopAcceptsStaleVersionAfterBackgroundUpdatesAndNextTurnSucceeds() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        doAnswer(invocation -> {
            java.util.function.Consumer<String> sink = invocation.getArgument(6);
            sink.accept("中断前的部分回答");
            entered.countDown();
            try {
                release.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new ApiProblem(502, "AI_UPSTREAM_FAILED", "problem.ai.AI_UPSTREAM_FAILED");
            }
            return answer();
        }).doReturn(new AiUpstream.AgentCompletion("恢复后的完整回答", List.of(), 10L, 5L))
            .when(upstream).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());

        var input = new TurnInput(UUID.randomUUID(), task.version(), "帮我看看今天怎么练");
        var accepted = tasks.submit(owner, task.id(), input);
        long staleVersion = accepted.version();
        try (var executor = Executors.newSingleThreadExecutor()) {
            var job = executor.submit(() -> runner.run(owner, task.id(), input.operationId(), input.message()));
            assertTrue(entered.await(5, TimeUnit.SECONDS));
            awaitTitleSettled(owner, task.id());
            agent.stop(owner, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), staleVersion));
            release.countDown();
            job.get(5, TimeUnit.SECONDS);
        }
        var stopped = tasks.get(owner, task.id());
        assertEquals("STOPPED", stopped.displayState());
        assertFalse(stopped.processing());

        var next = turn(owner, stopped, "继续给我安排训练");
        assertEquals("ANSWERED", next.displayState());
        assertFalse(next.processing());
    }

    @Test
    void workoutPatchAllowsStartedExerciseNotesAndConcurrentPendingAdjustments() {
        UUID owner = user();
        var press = exercises.save(owner, null, new Input("哑铃肩上推举", null, List.of(), List.of(Muscle.SHOULDERS), List.of(), List.of(Equipment.DUMBBELL),
            Category.STRENGTH, RecordType.WEIGHT_REPS, "", "", "", null));
        var raise = exercises.save(owner, null, new Input("站姿侧平举", null, List.of(), List.of(Muscle.SHOULDERS), List.of(), List.of(Equipment.DUMBBELL),
            Category.STRENGTH, RecordType.WEIGHT_REPS, "", "", "", null));
        var shrug = exercises.save(owner, null, new Input("杠铃耸肩", null, List.of(), List.of(Muscle.SHOULDERS), List.of(), List.of(Equipment.BARBELL),
            Category.STRENGTH, RecordType.WEIGHT_REPS, "", "", "", null));
        var extra = exercises.save(owner, null, new Input("绳索面拉", null, List.of(), List.of(Muscle.SHOULDERS), List.of(), List.of(Equipment.CABLE),
            Category.STRENGTH, RecordType.WEIGHT_REPS, "", "", "", null));

        var d = new TrainingPlanning.Draft("肩部力量", "初始备注", List.of(
            new PlanItemInput(press.id(), RecordType.WEIGHT_REPS, 120, "旧推举说明：22.5kg", List.of(
                new Target(new Values(10, new java.math.BigDecimal("10"), null, null), 60, SetType.WARMUP, null),
                new Target(new Values(10, new java.math.BigDecimal("20"), null, null), 120, SetType.NORMAL, null),
                new Target(new Values(8, new java.math.BigDecimal("22.5"), null, null), 120, SetType.NORMAL, null),
                new Target(new Values(8, new java.math.BigDecimal("22.5"), null, null), 120, SetType.NORMAL, null),
                new Target(new Values(8, new java.math.BigDecimal("22.5"), null, null), 120, SetType.NORMAL, null))),
            new PlanItemInput(raise.id(), RecordType.WEIGHT_REPS, 60, "旧侧平举", List.of(
                new Target(new Values(12, new java.math.BigDecimal("5"), null, null), 60, SetType.NORMAL, null),
                new Target(new Values(12, new java.math.BigDecimal("5"), null, null), 60, SetType.NORMAL, null))),
            new PlanItemInput(shrug.id(), RecordType.WEIGHT_REPS, 60, "", List.of(
                new Target(new Values(15, new java.math.BigDecimal("40"), null, null), 60, SetType.NORMAL, null)))));
        var plan = training.createPlan(owner, new PlanInput(UUID.randomUUID(), Instant.now(), 0, d.name(), d.notes(), d.exercises()));
        var w = training.start(owner, new StartInput(UUID.randomUUID(), Instant.now(), plan.id(), plan.version()));

        var ex1 = w.exercises().get(0);
        var ex2 = w.exercises().get(1);
        var ex3 = w.exercises().get(2);
        UUID s0 = ex1.sets().get(0).id();
        UUID s1 = ex1.sets().get(1).id();
        UUID s2 = ex1.sets().get(2).id();
        UUID s3 = ex1.sets().get(3).id();
        UUID s4 = ex1.sets().get(4).id();

        // Warmup completed, set 1 running
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.START_SET, s0, null, null, null, null, null));
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.COMPLETE_SET, s0, null, new Values(10, new java.math.BigDecimal("15"), null, null), null, null, null));
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.START_SET, s1, null, null, null, null, null));

        // Scenario A: patch started exercise's notes + default restSeconds + remaining 3 pending sets
        var patch1 = new Patch(
            "只用 20kg 和 25kg 哑铃",
            List.of(new ExercisePatch(
                ex1.id(), 150, "无 22.5kg，改用 25×6、25×6、20×10", null, null,
                List.of(
                    new SetPatch(s2, new Values(6, new java.math.BigDecimal("25"), null, null), 150, null),
                    new SetPatch(s3, new Values(6, new java.math.BigDecimal("25"), null, null), 150, null),
                    new SetPatch(s4, new Values(10, new java.math.BigDecimal("20"), null, null), 150, null)),
                null, null)),
            null, null);
        var res1 = training.applyPatch(owner, w.id(), UUID.randomUUID(), Instant.now(), patch1);
        assertTrue(res1.skippedSets().isEmpty());
        var updatedEx1 = res1.session().exercises().get(0);
        assertEquals("只用 20kg 和 25kg 哑铃", res1.session().notes());
        assertEquals("无 22.5kg，改用 25×6、25×6、20×10", updatedEx1.notes());
        assertEquals(150, updatedEx1.restSeconds());
        assertEquals(SetStatus.COMPLETED, updatedEx1.sets().get(0).status());
        assertEquals(0, new java.math.BigDecimal("15").compareTo(updatedEx1.sets().get(0).actual().weight()));
        assertEquals(SetStatus.RUNNING, updatedEx1.sets().get(1).status());
        assertEquals(0, new java.math.BigDecimal("25").compareTo(updatedEx1.sets().get(2).target().weight()));
        assertEquals(6, updatedEx1.sets().get(2).target().reps());
        assertEquals(0, new java.math.BigDecimal("20").compareTo(updatedEx1.sets().get(4).target().weight()));
        assertEquals(10, updatedEx1.sets().get(4).target().reps());
        // Original plan template stays unchanged
        assertEquals("旧推举说明：22.5kg", training.plan(owner, w.planId()).exercises().get(0).notes());

        // Scenario B: user keeps logging on ex1 while AI patches ex2 + adds ex4 + removes unstarted ex3
        w = res1.session();
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.COMPLETE_SET, s1, null, new Values(10, new java.math.BigDecimal("20"), null, null), null, null, null));
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.START_SET, s2, null, null, null, null, null));

        var patch2 = new Patch(
            null,
            List.of(new ExercisePatch(
                ex2.id(), null, "改用 7.5–10kg", null,
                new Target(new Values(10, new java.math.BigDecimal("10"), null, null), 60, SetType.NORMAL, null),
                List.of(new SetPatch(ex2.sets().get(0).id(), new Values(12, new java.math.BigDecimal("7.5"), null, null), null, null)),
                List.of(new Target(new Values(10, new java.math.BigDecimal("10"), null, null), 60, SetType.NORMAL, null)),
                null)),
            List.of(new PlanItemInput(extra.id(), RecordType.WEIGHT_REPS, 60, "面拉收尾",
                List.of(new Target(new Values(15, new java.math.BigDecimal("30"), null, null), 60)))),
            List.of(ex3.id()));
        var res2 = training.applyPatch(owner, w.id(), UUID.randomUUID(), Instant.now(), patch2);
        assertEquals(3, res2.session().exercises().size());
        assertEquals(SetStatus.RUNNING, res2.session().exercises().get(0).sets().get(2).status());
        var updatedEx2 = res2.session().exercises().get(1);
        assertEquals(3, updatedEx2.sets().size());
        assertEquals(0, new java.math.BigDecimal("7.5").compareTo(updatedEx2.sets().get(0).target().weight()));
        assertEquals(0, new java.math.BigDecimal("10").compareTo(updatedEx2.sets().get(1).target().weight()));
        assertEquals(0, new java.math.BigDecimal("10").compareTo(updatedEx2.sets().get(2).target().weight()));
        assertEquals(extra.id(), res2.session().exercises().get(2).exerciseId());

        // Scenario C: partial overlap skips running set and returns skippedSets; all-started target rejects cleanly
        var partialPatch = new Patch(
            null,
            List.of(new ExercisePatch(
                ex1.id(), null, null, null, null,
                List.of(
                    new SetPatch(s2, new Values(8, new java.math.BigDecimal("30"), null, null), null, null),
                    new SetPatch(s3, new Values(8, new java.math.BigDecimal("22.5"), null, null), null, null)),
                null, null)),
            null, null);
        var res3 = training.applyPatch(owner, w.id(), UUID.randomUUID(), Instant.now(), partialPatch);
        assertEquals(1, res3.skippedSets().size());
        assertEquals(s2, res3.skippedSets().getFirst().setId());
        assertEquals(0, new java.math.BigDecimal("25").compareTo(res3.session().exercises().get(0).sets().get(2).target().weight()));
        assertEquals(0, new java.math.BigDecimal("22.5").compareTo(res3.session().exercises().get(0).sets().get(3).target().weight()));

        UUID workoutId = w.id();
        long versionBeforeNoop = res3.session().version();
        var noopPatch = new Patch(
            null,
            List.of(new ExercisePatch(
                ex1.id(), null, null, null, null,
                List.of(new SetPatch(s2, new Values(8, new java.math.BigDecimal("30"), null, null), null, null)),
                null, null)),
            null, null);
        var noopEx = assertThrows(ApiProblem.class,
            () -> training.applyPatch(owner, workoutId, UUID.randomUUID(), Instant.now(), noopPatch));
        assertEquals("TRAINING_INVALID", noopEx.code);
        assertNotNull(noopEx.detail);
        assertEquals(versionBeforeNoop, training.session(owner, workoutId).version());

        // Started exercise cannot be replaced directly via replaceWith or removed via removeExerciseIds
        var startedReplaceEx = assertThrows(ApiProblem.class, () -> training.applyPatch(owner, workoutId, UUID.randomUUID(), Instant.now(),
            new Patch(null, List.of(new ExercisePatch(ex1.id(), null, null,
                new PlanItemInput(extra.id(), RecordType.WEIGHT_REPS, 60, "", List.of(new Target(new Values(10, new java.math.BigDecimal("20"), null, null), 60))),
                null, null, null, null)), null, null)));
        assertNotNull(startedReplaceEx.detail);

        var startedRemoveEx = assertThrows(ApiProblem.class, () -> training.applyPatch(owner, workoutId, UUID.randomUUID(), Instant.now(),
            new Patch(null, null, null, List.of(ex1.id()))));
        assertNotNull(startedRemoveEx.detail);

        // Unstarted exercise CAN be replaced via replaceWith, and PAUSED workout remains patchable
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), versionBeforeNoop, Action.PAUSE, null, null, null, null, null, null));
        var pausedRes = training.applyPatch(owner, w.id(), UUID.randomUUID(), Instant.now().minusSeconds(2),
            new Patch(null, List.of(new ExercisePatch(updatedEx2.id(), null, null,
                new PlanItemInput(shrug.id(), RecordType.WEIGHT_REPS, 90, "替换未开始动作",
                    List.of(new Target(new Values(12, new java.math.BigDecimal("60"), null, null), 90))),
                null, null, null, null)), null, null));
        assertEquals(shrug.id(), pausedRes.session().exercises().get(1).exerciseId());

        // Finished workout rejects patch with TRAINING_FINISHED
        var ended = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), pausedRes.session().version(), Action.END_EARLY, null, null, null, null, null, null));
        var finishedEx = assertThrows(ApiProblem.class, () -> training.applyPatch(owner, ended.id(), UUID.randomUUID(), Instant.now(),
            new Patch("已结束", null, null, null)));
        assertEquals("TRAINING_FINISHED", finishedEx.code);
    }

    @Test
    void nonEmptyReplyWithNavigateShortCircuitsWithoutDuplicateModelTurn() {
        UUID owner = user();
        var task = create(owner);
        var e = exercise(owner);
        var w = workout(owner, e.id());

        respond(new AiUpstream.AgentCompletion(
            "已经为你调整好本场训练，点下方按钮直接返回训练页。",
            List.of(new AiUpstream.ToolCall(
                "call_nav_1",
                "function",
                new AiUpstream.FunctionCall("navigate", jsonMapper.writeValueAsString(Map.of(
                    "page", "WORKOUT",
                    "id", w.id(),
                    "label", "回到当前训练"))))),
            10L,
            5L));

        var done = turn(owner, task, "改好了给我一个返回训练页的按钮");
        assertFalse(done.processing());
        assertEquals("ANSWERED", done.displayState());
        verify(upstream, times(1)).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());

        var navTool = latest(owner, done);
        assertEquals("navigate", navTool.name());
        assertEquals("SUCCEEDED", navTool.state());
        assertEquals("/training/workouts/" + w.id(), jsonMapper.valueToTree(navTool.result()).path("data").path("destination").asString());

        long assistantCount = tasks.entries(owner, done.id(), 0).items().stream()
            .filter(entry -> "ASSISTANT".equals(entry.kind()))
            .count();
        assertEquals(1, assistantCount);

        // Next turn keeps valid tool_calls/tool pairing and completes normally
        reset(upstream);
        respond(answer());
        var followUp = turn(owner, done, "好的，继续");
        assertEquals("ANSWERED", followUp.displayState());
        assertFalse(followUp.processing());
    }

    @Test
    void failingNavigateStillContinuesToNextModelTurnToRecover() {
        UUID owner = user();
        var task = create(owner);
        UUID missingWorkoutId = UUID.randomUUID();

        respond(
            new AiUpstream.AgentCompletion(
                "点击按钮前往训练页。",
                List.of(new AiUpstream.ToolCall(
                    "call_nav_bad",
                    "function",
                    new AiUpstream.FunctionCall("navigate", jsonMapper.writeValueAsString(Map.of(
                        "page", "WORKOUT",
                        "id", missingWorkoutId))))),
                10L,
                5L),
            answer());

        var done = turn(owner, task, "打开训练");
        assertFalse(done.processing());
        assertEquals("ANSWERED", done.displayState());
        verify(upstream, times(2)).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        assertEquals("FAILED", latest(owner, done).state());
    }

    @Test
    void chatImagesRequireVisionPersistLoadServeDegradeAndCascade() throws Exception {
        UUID owner = user();
        membership.grant(owner, io.github.dayz316.ji.membership.api.MembershipTier.PREMIUM,
            Instant.now(), null, "Plus会员");
        UUID other = user();

        byte[] pngBytes = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x00};
        String pngDataUrl = "data:image/png;base64," + Base64.getEncoder().encodeToString(pngBytes);

        // Text-only BYOK channel blocks image turns with 403 AI_VISION_UNSUPPORTED while allowing text turns.
        when(upstream.probeVision(anyString(), anyString(), eq("text-only"), any(), anyLong(), any()))
            .thenReturn(false);
        var textChannel = ai.save(owner, null, new AiModels.Input(
            "纯文本", "https://example.com/v1", "text-only", "sk-text"));
        ai.select(owner, new AiModels.Selection(AiModels.Source.BYOK, textChannel.id()));

        var task = create(owner);
        var blocked = assertThrows(ApiProblem.class, () -> tasks.submit(owner, task.id(),
            new TurnInput(UUID.randomUUID(), task.version(), "帮我看这张图", "Asia/Shanghai", List.of(pngDataUrl))));
        assertEquals(403, blocked.status);
        assertEquals("AI_VISION_UNSUPPORTED", blocked.code);

        // Switch to vision-capable BYOK channel and send an image-only turn.
        when(upstream.probeVision(anyString(), anyString(), eq("vision-model"), any(), anyLong(), any()))
            .thenReturn(true);
        var visionChannel = ai.save(owner, null, new AiModels.Input(
            "识图模型", "https://example.com/v1", "vision-model", "sk-vision"));
        ai.select(owner, new AiModels.Selection(AiModels.Source.BYOK, visionChannel.id()));

        var messagesCaptor = org.mockito.ArgumentCaptor.forClass(List.class);
        when(upstream.agentStream(anyString(), anyString(), eq("vision-model"), any(), messagesCaptor.capture(), anyList(), anyLong(), any(), any()))
            .thenReturn(new AiUpstream.AgentCompletion("图片里是训练动作记录。", List.of(), 15L, 8L));
        when(upstream.agentStream(anyString(), anyString(), eq("vision-model"), messagesCaptor.capture(), anyList(), anyLong(), any()))
            .thenReturn(new AiUpstream.AgentCompletion("图片里是训练动作记录。", List.of(), 15L, 8L));

        var imageInput = new TurnInput(UUID.randomUUID(), task.version(), "", "Asia/Shanghai", List.of(pngDataUrl));
        assertTrue(validator.validate(imageInput).isEmpty());
        var queued = tasks.submit(owner, task.id(), imageInput);
        assertTrue(queued.processing());
        runner.run(owner, task.id(), imageInput.operationId(), "");

        var titled = awaitTitle(owner, task.id(), "图片对话");
        assertEquals("图片对话", titled.title());
        assertEquals("ANSWERED", titled.displayState());

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> sentFirst = (List<Map<String, Object>>) messagesCaptor.getValue();
        var userUpstreamMsg = sentFirst.stream()
            .filter(m -> "user".equals(m.get("role")))
            .reduce((a, b) -> b)
            .orElseThrow();
        assertNotNull(userUpstreamMsg.get("images"));

        var entries = tasks.entries(owner, task.id(), 0).items();
        var userEntry = entries.stream().filter(e -> "USER".equals(e.kind())).findFirst().orElseThrow();
        var contentNode = jsonMapper.valueToTree(userEntry.content());
        assertEquals("", contentNode.get("text").asString());
        assertEquals(1, contentNode.get("images").size());
        UUID imageId = UUID.fromString(contentNode.get("images").get(0).get("id").asString());
        assertEquals("image/png", contentNode.get("images").get(0).get("mediaType").asString());

        // Download image via authenticated endpoint as owner; non-owner receives 404.
        String ownerToken = identity.issueSession(owner, false).accessToken();
        var downloadResp = client.send(java.net.http.HttpRequest.newBuilder(
                java.net.URI.create("http://127.0.0.1:" + port + "/api/v1/ai/tasks/" + task.id() + "/images/" + imageId))
            .header("Authorization", "Bearer " + ownerToken)
            .GET()
            .build(), java.net.http.HttpResponse.BodyHandlers.ofByteArray());
        assertEquals(200, downloadResp.statusCode());
        assertEquals("image/png", downloadResp.headers().firstValue("Content-Type").orElse(""));
        assertArrayEquals(pngBytes, downloadResp.body());

        String otherToken = identity.issueSession(other, false).accessToken();
        var forbiddenResp = client.send(java.net.http.HttpRequest.newBuilder(
                java.net.URI.create("http://127.0.0.1:" + port + "/api/v1/ai/tasks/" + task.id() + "/images/" + imageId))
            .header("Authorization", "Bearer " + otherToken)
            .GET()
            .build(), java.net.http.HttpResponse.BodyHandlers.ofByteArray());
        assertEquals(404, forbiddenResp.statusCode());

        // Switch back to text-only channel and continue chat: historical image turns degrade without images.
        ai.select(owner, new AiModels.Selection(AiModels.Source.BYOK, textChannel.id()));
        reset(upstream);
        var degradedCaptor = org.mockito.ArgumentCaptor.forClass(List.class);
        when(upstream.agentStream(anyString(), anyString(), eq("text-only"), degradedCaptor.capture(), anyList(), anyLong(), any()))
            .thenReturn(new AiUpstream.AgentCompletion("已按纯文本上下文继续回复。", List.of(), 12L, 6L));
        when(upstream.agentStream(anyString(), anyString(), eq("text-only"), any(), degradedCaptor.capture(), anyList(), anyLong(), any(), any()))
            .thenReturn(new AiUpstream.AgentCompletion("已按纯文本上下文继续回复。", List.of(), 12L, 6L));
        var followUp = turn(owner, titled, "继续分析");
        assertEquals("ANSWERED", followUp.displayState());

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> sentSecond = (List<Map<String, Object>>) degradedCaptor.getValue();
        assertTrue(sentSecond.stream().noneMatch(m -> m.containsKey("images")));

        // Deleting ai_task cascades to ai_task_image.
        try (var conn = dataSource.getConnection();
             var stmt = conn.prepareStatement("delete from ai_task where id = ?")) {
            stmt.setObject(1, task.id());
            stmt.executeUpdate();
        }
        assertNull(imageRows.selectById(imageId));
    }
}
