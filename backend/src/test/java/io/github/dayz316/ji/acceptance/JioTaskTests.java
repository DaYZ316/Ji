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
}
