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
    BufferedChatText textBuffers;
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
            java.time.Instant.now(), null, "测试会员");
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
        var scripted = new ArrayList<AiUpstream.AgentCompletion>();
        if (Arrays.stream(replies).flatMap(r -> r.toolCalls().stream()).anyMatch(c -> Set.of("plan_create", "plan_update", "weekly_plan_apply", "workout_adjust").contains(c.function().name()))) {
            scripted.add(call("skill_read", Map.of("id", "plan-operations")));
            scripted.add(call("skill_read", Map.of("id", "training-prescription")));
        }
        scripted.addAll(Arrays.asList(replies));
        doReturn(scripted.getFirst(), scripted.subList(1, scripted.size()).toArray()).when(upstream)
            .agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
    }

    private Task permission(UUID user, Task task, Trust trust) {
        agent.permission(user, task.id(), new PermissionInput(UUID.randomUUID(), task.version(), trust));
        return tasks.get(user, task.id());
    }

    private Task decide(UUID user, Task task, ToolView tool, boolean accept) {
        agent.decision(user, task.id(), tool.id(), new Decision(UUID.randomUUID(), task.version(), tool.revision(), accept));
        var queued = tasks.get(user, task.id());
        runner.run(user, task.id(), queued.operationId(), "");
        return tasks.get(user, task.id());
    }

    private ToolView latest(UUID user, Task task) {
        return agent.list(user, task.id()).getFirst();
    }

    private String entryText(TaskModels.Entry entry) {
        return jsonMapper.valueToTree(entry.content()).asString();
    }

    private String storedResult(UUID call) throws Exception {
        try (var connection = dataSource.getConnection(); var select = connection.prepareStatement("select result from ai_tool_call where id=?")) {
            select.setObject(1, call);
            try (var rows = select.executeQuery()) {
                assertTrue(rows.next());
                return rows.getString(1);
            }
        }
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

    private boolean titleAttempted(UUID task) throws Exception {
        try (var connection = dataSource.getConnection(); var select = connection.prepareStatement("select title_attempted from ai_task where id=?")) {
            select.setObject(1, task);
            try (var rows = select.executeQuery()) {
                assertTrue(rows.next());
                return rows.getBoolean(1);
            }
        }
    }

    @Test
    void replyFeedbackPersistsSwitchesAndClearsWithoutChangingTheConversation() {
        var owner = user();
        var task = create(owner);
        var reply = feedbackEntry(owner, task.id(), "ASSISTANT");
        var stale = entryRows.selectById(reply.id);
        assertEquals(Feedback.NONE, tasks.entries(owner, task.id(), 0).items().getFirst().feedback());

        tasks.feedback(owner, task.id(), reply.id, new FeedbackUpdate(Feedback.LIKE));
        tasks.feedback(owner, task.id(), reply.id, new FeedbackUpdate(Feedback.LIKE));
        // A previously read streaming row must not overwrite a newer user rating.
        stale.content = "{\"rationale\":\"回复完成\",\"streamState\":\"COMPLETE\"}";
        entryRows.updateById(stale);
        assertEquals(Feedback.LIKE, tasks.entries(owner, task.id(), 0).items().getFirst().feedback());

        tasks.feedback(owner, task.id(), reply.id, new FeedbackUpdate(Feedback.DISLIKE));
        assertEquals(Feedback.DISLIKE, tasks.entries(owner, task.id(), 0).items().getFirst().feedback());
        tasks.feedback(owner, task.id(), reply.id, new FeedbackUpdate(Feedback.NONE));
        var saved = tasks.entries(owner, task.id(), 0).items().getFirst();
        assertEquals(Feedback.NONE, saved.feedback());
        assertEquals("回复完成", jsonMapper.valueToTree(saved.content()).path("rationale").asString());
        assertEquals(reply.createdAt, saved.createdAt());
        assertEquals(task.version(), tasks.get(owner, task.id()).version());
    }

    @Test
    void replyFeedbackRejectsOtherUsersOtherTasksAndNonAssistantEntries() {
        var owner = user();
        var task = create(owner);
        var reply = feedbackEntry(owner, task.id(), "ASSISTANT");
        var request = feedbackEntry(owner, task.id(), "USER");
        var like = new FeedbackUpdate(Feedback.LIKE);
        assertEquals(404, assertThrows(ApiProblem.class, () -> tasks.feedback(user(), task.id(), reply.id, like)).status);
        var other = create(owner);
        assertEquals(404, assertThrows(ApiProblem.class, () -> tasks.feedback(owner, other.id(), reply.id, like)).status);
        assertEquals(400, assertThrows(ApiProblem.class, () -> tasks.feedback(owner, task.id(), request.id, like)).status);
        assertFalse(validator.validate(new FeedbackUpdate(null)).isEmpty());
        assertEquals(0, entryRows.selectById(reply.id).feedback);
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
    void agentLanguagePolicyUsesTheSavedInterfaceLanguageOnlyAsAReference() {
        var owner = user();
        identity.language(owner, "en-US");
        var task = create(owner);
        respond(answer());
        turn(owner, task, "帮我安排深蹲，辅助动作加 RDL");
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream).agentStream(anyString(), anyString(), anyString(), captor.capture(), anyList(), anyLong(), any());
        var prompt = jsonMapper.writeValueAsString(captor.getValue());
        assertTrue(prompt.contains("使用用户当前消息的语言"));
        assertTrue(prompt.contains("此前持续语言优先"));
        assertTrue(prompt.contains("单个英文术语"));
        assertTrue(prompt.contains("当前系统界面语言：en-US"));
        assertTrue(prompt.contains("LANGUAGE LOCK:"));
        assertTrue(prompt.contains("OUTPUT LANGUAGE LOCK:"));
    }

    @Test
    void visibleReasoningLanguageIsReinforcedAfterToolsAndAcrossTurns() {
        var owner = user();
        identity.language(owner, "zh-CN");
        var task = create(owner);
        var read = call("profile_get", Map.of());
        String oldReasoning = "Read the profile before answering.";
        respond(new AiUpstream.AgentCompletion("", read.toolCalls(), 10L, 5L,
            new AiUpstream.Reasoning(oldReasoning, "THINKING", "COMPLETE"), Map.of("reasoning_content", oldReasoning)), answer(), answer());
        task = turn(owner, task, "查看我的训练资料");
        turn(owner, task, "再说说 RDL");
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(3)).agentStream(anyString(), anyString(), anyString(), captor.capture(), anyList(), anyLong(), any());
        for (var request : captor.getAllValues()) {
            var last = jsonMapper.valueToTree(request.getLast());
            assertEquals("system", last.path("role").asString());
            assertTrue(last.path("content").asString().contains("可见思考"));
            assertTrue(last.path("content").asString().contains("参数修复"));
            assertTrue(last.path("content").asString().contains("历史英文思考"));
            long reminders = request.stream().filter(m -> jsonMapper.valueToTree(m).path("content").asString("").contains("本次输出的语言要求")).count();
            assertEquals(1L, reminders);
        }
        assertTrue(jsonMapper.writeValueAsString(captor.getAllValues().get(1)).contains(oldReasoning));
        assertTrue(jsonMapper.writeValueAsString(captor.getAllValues().get(2)).contains("再说说 RDL"));
    }

    @Test
    void firstAgentTurnGeneratesOneTitleWithoutChangingActivityTime() throws Exception {
        var owner = user();
        var task = create(owner);
        assertFalse(titleAttempted(task.id()));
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
        assertEquals(afterTurn.version() + 1, titled.version());
        assertTrue(titleAttempted(task.id()));
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream).complete(anyString(), anyString(), anyString(), captor.capture(), anyLong());
        var prompt = jsonMapper.writeValueAsString(captor.getValue());
        assertTrue(prompt.contains("帮我安排深蹲训练"));
        assertFalse(prompt.contains("已根据真实工具结果处理"));
        respond(answer());
        turn(owner, titled, "继续说说恢复");
        Thread.sleep(300);
        assertEquals("深蹲训练安排", tasks.get(owner, task.id()).title());
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
    }

    @Test
    void firstTurnWaitingForUserGeneratesTheTitleFromTheQuestion() throws Exception {
        var owner = user();
        var task = create(owner);
        var question = call("ask_user", Map.of("questions", List.of(Map.of("id", "time", "text", "训练多久？", "options", List.of("20分钟", "40分钟")))));
        respond(new AiUpstream.AgentCompletion("我先确认一下训练时间", question.toolCalls(), 10L, 5L));
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("训练时间确认", 3L, 1L));
        var waiting = turn(owner, task, "帮我安排训练");
        assertEquals("WAITING", waiting.displayState());
        assertEquals("训练时间确认", awaitTitle(owner, task.id(), "训练时间确认").title());
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream).complete(anyString(), anyString(), anyString(), captor.capture(), anyLong());
        var prompt = jsonMapper.writeValueAsString(captor.getValue());
        assertTrue(prompt.contains("帮我安排训练"));
        assertFalse(prompt.contains("我先确认一下训练时间"));
    }

    @Test
    void firstEnglishTurnGeneratesAndSavesEnglishTitle() throws Exception {
        var owner = user();
        identity.language(owner, "en-US");
        var task = create(owner);
        respond(answer());
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("Ab Workout Plan", 4L, 2L));
        turn(owner, task, "Build a one-day ab workout plan");
        var titled = awaitTitle(owner, task.id(), "Ab Workout Plan");
        assertEquals("Ab Workout Plan", titled.title());
        assertFalse(titled.titlePending());
        assertTrue(titleAttempted(task.id()));
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), captor.capture(), anyLong());
        var prompt = jsonMapper.writeValueAsString(captor.getValue());
        assertTrue(prompt.contains("Build a one-day ab workout plan"));
        assertTrue(prompt.contains("en-US"));
    }

    @Test
    void invalidTitleKeepsTheOriginalTitleWithoutRetry() throws Exception {
        var owner = user();
        var task = create(owner);
        respond(new AiUpstream.AgentCompletion("", List.of(), 10L, 5L));
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("第一行\n第二行", 3L, 1L));
        turn(owner, task, "帮我安排训练");
        var settled = awaitTitleSettled(owner, task.id());
        assertEquals("帮我安排训练", settled.title());
        assertTrue(titleAttempted(task.id()));
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
    }

    @Test
    void firstMessageSchedulesTheTitleBeforeTheAgentTurnRuns() throws Exception {
        var owner = user();
        var task = create(owner);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("深蹲训练标题", 3L, 1L));
        var input = new TurnInput(UUID.randomUUID(), task.version(), "帮我安排深蹲训练");
        tasks.submit(owner, task.id(), input);
        var titled = awaitTitle(owner, task.id(), "深蹲训练标题");
        assertEquals("深蹲训练标题", titled.title());
        assertFalse(titled.titlePending());
        assertTrue(titleAttempted(task.id()));
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
    }

    @Test
    void onlyAgentConversationsStartWithAnUnprocessedTitleMarker() throws Exception {
        var owner = user();
        var agentTask = create(owner);
        var planning = tasks.create(owner, new Create(UUID.randomUUID(), 0, TaskType.TRAINING_PLAN, null, null, null));
        assertFalse(titleAttempted(agentTask.id()));
        assertTrue(titleAttempted(planning.id()));
    }

    @Test
    void structuredQuestionsPauseRestoreAndAcceptFreeTextWithoutAssumingTheRecommendation() {
        var user = user();
        var task = create(user);
        var question = Map.of("id", "time", "text", "本次训练多久？", "options", List.of("20分钟", "40分钟"), "recommendedOption", "20分钟");
        respond(call("ask_user", Map.of("questions", List.of(question))), answer());
        var waiting = turn(user, task, "帮我规划训练");
        assertFalse(waiting.processing());
        assertEquals("WAITING", waiting.displayState());
        assertEquals(List.of("20分钟", "40分钟"), waiting.questions().getFirst().options());
        assertEquals("20分钟", jsonMapper.valueToTree(latest(user, waiting).arguments()).path("questions").get(0).path("recommendedOption").asString());
        assertEquals(waiting.questions(), tasks.get(user, task.id()).questions());
        assertEquals(0, training.plans(user).size());
        assertThrows(ApiProblem.class, () -> agent.resume(user, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), waiting.version())));
        verify(upstream, times(1)).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        var answered = turn(user, waiting, "本次训练多久？\n35分钟");
        assertFalse(answered.processing());
        assertTrue(answered.questions().isEmpty());
        assertEquals("ANSWERED", answered.displayState());
        verify(upstream, times(2)).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
    }

    @Test
    void questionFieldIsRepairedInternallyButOnlyTextQuestionsReachTheUser() throws Exception {
        var owner = user();
        var task = create(owner);
        var invalid = call("ask_user", Map.of("questions", List.of(Map.of(
            "id", "time", "question", "训练多久？", "options", List.of("20分钟", "40分钟")))));
        var valid = call("ask_user", Map.of("questions", List.of(Map.of(
            "id", "time", "text", "训练多久？", "options", List.of("20分钟", "40分钟")))));
        respond(invalid, valid);
        var waiting = turn(owner, task, "帮我安排训练");
        assertEquals("WAITING", waiting.displayState());
        assertEquals("训练多久？", waiting.questions().getFirst().text());
        var prompts = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(2)).agentStream(anyString(), anyString(), anyString(), prompts.capture(), anyList(), anyLong(), any());
        var repairContext = jsonMapper.writeValueAsString(prompts.getAllValues().get(1));
        assertTrue(repairContext.contains("questions"));
        assertTrue(repairContext.contains("issues"));
        assertTrue(repairContext.contains("repair"));
        var views = agent.list(owner, task.id());
        var failed = views.stream().filter(tool -> tool.state().equals("FAILED")).findFirst().orElseThrow();
        var accepted = views.stream().filter(tool -> tool.state().equals("SUCCEEDED")).findFirst().orElseThrow();
        assertNull(failed.arguments());
        assertEquals("QUESTION_UNAVAILABLE", jsonMapper.valueToTree(failed.result()).path("outcome").asString());
        assertTrue(storedResult(failed.id()).contains("issues"));
        var questions = jsonMapper.valueToTree(accepted.arguments()).path("questions");
        assertEquals("训练多久？", questions.get(0).path("text").asString());
        assertFalse(questions.get(0).has("recommendedOption"));
        var displayed = jsonMapper.writeValueAsString(views);
        assertFalse(displayed.contains("AI_TOOL"));
        assertFalse(displayed.contains("\"issues\""));
        assertFalse(displayed.contains("\"repair\""));
        assertFalse(displayed.contains("questions[0]"));
        assertFalse(displayed.contains("字段名称"));
        assertFalse(displayed.contains("\"question\""));
    }

    @Test
    void successfulEmptyQueryStaysCompletedWithoutAFailureOutcome() {
        var owner = user();
        respond(call("plan_list", Map.of("page", 0, "size", 3)), answer());
        var done = turn(owner, create(owner), "看看我的计划");
        var tool = latest(owner, done);
        assertEquals("SUCCEEDED", tool.state());
        var result = jsonMapper.valueToTree(tool.result());
        assertEquals("SUCCEEDED", result.path("status").asString());
        assertTrue(result.path("outcome").isMissingNode());
        assertFalse(result.has("data"));
        assertNull(tool.arguments());
    }

    @Test
    void questionsBlockParallelWritesAndCanBeStoppedWithoutAnAnswer() {
        var user = user();
        var task = permission(user, create(user), Trust.TRUSTED);
        var question = call("ask_user", Map.of("questions", List.of(Map.of("id", "intent", "text", "怎么安排？", "options", List.of("先讨论", "先查看记录"), "recommendedOption", "先讨论"))));
        var write = call("memory_create", Map.of("version", 0, "content", "长期偏好轻量训练", "evidence", "以后记住我偏好轻量训练"));
        respond(new AiUpstream.AgentCompletion("", List.of(write.toolCalls().getFirst(), question.toolCalls().getFirst()), 10L, 5L));
        var waiting = turn(user, task, "以后记住我偏好轻量训练，但先讨论怎么安排");
        assertEquals("WAITING", waiting.displayState());
        assertTrue(memories.list(user).isEmpty());
        assertTrue(agent.list(user, task.id()).stream().anyMatch(t -> t.name().equals("memory_create") && t.state().equals("INVALIDATED")));
        agent.stop(user, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), waiting.version()));
        var stopped = tasks.get(user, task.id());
        assertEquals("STOPPED", stopped.displayState());
        assertTrue(stopped.questions().isEmpty());
        respond(answer());
        agent.resume(user, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), stopped.version()));
        var queued = tasks.get(user, task.id());
        runner.run(user, task.id(), queued.operationId(), "");
        assertEquals("ANSWERED", tasks.get(user, task.id()).displayState());
    }

    private void spentBudget(UUID operation, int requests, long activeMillis) throws Exception {
        try (var connection = dataSource.getConnection(); var select = connection.prepareStatement("select agent_state from ai_task_operation where id=?")) {
            select.setObject(1, operation);
            try (var rows = select.executeQuery()) {
                assertTrue(rows.next());
                var state = jsonMapper.readValue(rows.getString(1), RunState.class);
                try (var update = connection.prepareStatement("update ai_task_operation set agent_state=? where id=?")) {
                    update.setString(1, jsonMapper.writeValueAsString(new RunState(state.messages(), requests, state.calls(), activeMillis)));
                    update.setObject(2, operation);
                    assertEquals(1, update.executeUpdate());
                }
            }
        }
    }

    @Test
    void authenticatedIdentitySurvivesOnlyTheSameRequestsAsyncRedispatch() throws Exception {
        UUID owner = user();
        String token = identity.issueSession(owner, false).accessToken();
        var request = new org.springframework.mock.web.MockHttpServletRequest("GET", "/api/v1/ai/events");
        request.addHeader("Authorization", "Bearer " + token);
        var response = new org.springframework.mock.web.MockHttpServletResponse();
        var filter = new io.github.dayz316.ji.identity.internal.security.AccessTokenFilter(tokens, sessions, userRows, Clock.systemUTC());
        var holder = org.springframework.security.core.context.SecurityContextHolder.getContext();
        try {
            org.springframework.security.core.context.SecurityContextHolder.clearContext();
            filter.doFilter(request, response, (req, res) -> assertEquals(owner, org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal()));
            org.springframework.security.core.context.SecurityContextHolder.clearContext();
            request.setDispatcherType(jakarta.servlet.DispatcherType.ASYNC);
            var repository = new org.springframework.security.web.context.RequestAttributeSecurityContextRepository();
            assertEquals(owner, repository.loadDeferredContext(request).get().getAuthentication().getPrincipal());
            assertNull(repository.loadDeferredContext(new org.springframework.mock.web.MockHttpServletRequest()).get().getAuthentication());
        } finally {
            org.springframework.security.core.context.SecurityContextHolder.setContext(holder);
        }
    }

    private Task chatDecision(UUID owner, Task waiting, String message, Consent decision) {
        var tool = latest(owner, waiting);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion(jsonMapper.writeValueAsString(new ConsentReply(decision, message, "请确认是否按当前方案执行")), 7L, 2L));
        var input = new TurnInput(UUID.randomUUID(), waiting.version(), message, new PendingConfirmation(tool.id(), tool.revision()));
        var queued = tasks.submit(owner, waiting.id(), input);
        runner.run(owner, waiting.id(), queued.operationId(), message);
        return tasks.get(owner, waiting.id());
    }

    @Test
    void conversationConsentUsesTheDisplayedPreviewAndOneSharedDecisionPath() {
        UUID owner = user();
        var task = create(owner);
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")), answer());
        var waiting = turn(owner, task, "体重70，请保存");
        var done = chatDecision(owner, waiting, "就这样改", Consent.ACCEPT);
        assertFalse(done.processing());
        assertEquals("SUCCEEDED", latest(owner, done).state());
        assertEquals(0, profiles.trainingProfile(owner).weightKg().compareTo(new java.math.BigDecimal("70")));
        assertEquals(1, chat.notices(owner, 0).totalElements());
        assertEquals(1, chat.unread(owner));
        runner.run(owner, done.id(), waiting.lastTurnOperationId(), "");
        assertEquals(1, chat.notices(owner, 0).totalElements());
        var notice = chat.notices(owner, 0).items().getFirst();
        chat.read(owner, notice.id());
        chat.read(owner, notice.id());
        assertEquals(0, chat.unread(owner));
        assertThrows(ApiProblem.class, () -> chat.read(user(), notice.id()));
        tasks.delete(owner, done.id(), new Delete(UUID.randomUUID(), done.version(), false));
        assertNull(chat.notices(owner, 0).items().getFirst().taskId());
    }

    @Test
    void questionsAndAmbiguousConsentKeepTheExactPendingPreview() {
        UUID owner = user();
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")), answer());
        var waiting = turn(owner, create(owner), "体重70，请保存");
        var original = latest(owner, waiting);
        var unclear = chatDecision(owner, waiting, "这是长期修改吗？", Consent.UNCLEAR);
        assertEquals("WAITING", unclear.displayState());
        assertNull(profiles.trainingProfile(owner).weightKg());
        assertEquals(original.revision(), latest(owner, unclear).revision());
        assertEquals(0, chat.unread(owner));
        var accepted = chatDecision(owner, unclear, "同意当前方案", Consent.ACCEPT);
        assertEquals("SUCCEEDED", latest(owner, accepted).state());
    }

    @Test
    void rejectionDoesNotWriteAndRevisionCreatesANewConfirmation() {
        UUID owner = user();
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")), answer());
        var waiting = turn(owner, create(owner), "体重70，请保存");
        var rejected = chatDecision(owner, waiting, "不用改了", Consent.REJECT);
        assertEquals("DENIED", latest(owner, rejected).state());
        assertNull(profiles.trainingProfile(owner).weightKg());
        assertEquals(0, chat.unread(owner));
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")));
        waiting = turn(owner, create(owner), "体重70，请保存");
        var original = latest(owner, waiting);
        respond(call("profile_update", Map.of("field", "weightKg", "value", "69", "evidence", "改成69")));
        var revised = chatDecision(owner, waiting, "改成69", Consent.REVISE);
        assertEquals("WAITING", revised.displayState());
        assertNull(profiles.trainingProfile(owner).weightKg());
        assertTrue(agent.list(owner, revised.id()).stream().anyMatch(t -> t.id().equals(original.id()) && t.state().equals("INVALIDATED")));
        assertTrue(agent.list(owner, revised.id()).stream().anyMatch(t -> t.state().equals("WAITING") && !t.id().equals(original.id())));
    }

    @Test
    void staleOrForeignPreviewReferencesAndReadOnlyConsentCannotAuthorizeWrites() {
        UUID owner = user();
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")), answer());
        var waiting = turn(owner, create(owner), "体重70，请保存");
        var tool = latest(owner, waiting);
        assertThrows(ApiProblem.class, () -> tasks.submit(owner, waiting.id(), new TurnInput(UUID.randomUUID(), waiting.version(), "同意", new PendingConfirmation(tool.id(), tool.revision() + 1))));
        var other = create(owner);
        assertThrows(ApiProblem.class, () -> tasks.submit(owner, other.id(), new TurnInput(UUID.randomUUID(), other.version(), "同意", new PendingConfirmation(tool.id(), tool.revision()))));
        var lowered = permission(owner, waiting, Trust.READ_ONLY);
        var refused = chatDecision(owner, lowered, "同意", Consent.ACCEPT);
        assertEquals("FAILED", refused.displayState());
        assertEquals("WAITING", latest(owner, refused).state());
        assertNull(profiles.trainingProfile(owner).weightKg());
    }

    @Test
    void reasoningArrivesBeforeUpstreamCompletionAndSurvivesStopAndHistoryRecovery() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        doAnswer(invocation -> {
            BufferedChatText.Reply sink = invocation.getArgument(6);
            sink.reasoning("先核对今天的训练资料", "SUMMARY");
            entered.countDown();
            try {
                if (!release.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("upstream gate timed out");
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new ApiProblem(502, "AI_UPSTREAM_FAILED", "problem.ai.AI_UPSTREAM_FAILED");
            }
            throw new ApiProblem(502, "AI_UPSTREAM_FAILED", "problem.ai.AI_UPSTREAM_FAILED");
        }).when(upstream).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        var input = new TurnInput(UUID.randomUUID(), task.version(), "看看今天适合怎么练");
        tasks.submit(owner, task.id(), input);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var job = executor.submit(() -> runner.run(owner, task.id(), input.operationId(), input.message()));
            try {
                assertTrue(entered.await(5, TimeUnit.SECONDS));
                textBuffers.flush(owner, task.id());
                var saved = tasks.entries(owner, task.id(), 0).items().stream().filter(e -> e.kind().equals("ASSISTANT")).findFirst().orElseThrow();
                var payload = jsonMapper.valueToTree(saved.content());
                assertEquals("先核对今天的训练资料", payload.path("reasoning").path("text").asString());
                assertEquals("", payload.path("rationale").asString());
                assertTrue(payload.path("revision").asLong() > 0);
                assertTrue(chat.after(user(), 0).isEmpty());
                assertFalse(job.isDone());
                var current = tasks.get(owner, task.id());
                agent.stop(owner, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), current.version()));
            } finally {
                release.countDown();
            }
            job.get(5, TimeUnit.SECONDS);
        }
        var entry = tasks.entries(owner, task.id(), 0).items().stream().filter(e -> e.kind().equals("ASSISTANT")).findFirst().orElseThrow();
        var content = jsonMapper.valueToTree(entry.content());
        assertEquals("先核对今天的训练资料", content.path("reasoning").path("text").asString());
        assertEquals("INTERRUPTED", content.path("reasoning").path("state").asString());
        assertEquals("INTERRUPTED", content.path("streamState").asString());
        assertTrue(chat.after(owner, 0).stream().noneMatch(e -> e.kind().equals("TEXT")));
    }

    @Test
    void stoppingPersistsPartialTextAndRejectsLateChunksWithoutClosingTheConversation() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        doAnswer(invocation -> {
            java.util.function.Consumer<String> sink = invocation.getArgument(6);
            sink.accept("正在分析今天的训练");
            entered.countDown();
            try {
                release.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new ApiProblem(502, "AI_UPSTREAM_FAILED", "problem.ai.AI_UPSTREAM_FAILED");
            }
            sink.accept("迟到内容");
            return answer();
        }).when(upstream).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        var input = new TurnInput(UUID.randomUUID(), task.version(), "今天有点累，背少做一点");
        tasks.submit(owner, task.id(), input);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var job = executor.submit(() -> runner.run(owner, task.id(), input.operationId(), input.message()));
            assertTrue(entered.await(5, TimeUnit.SECONDS));
            var current = tasks.get(owner, task.id());
            var stop = new PlanningModels.Mutation(UUID.randomUUID(), current.version());
            agent.stop(owner, task.id(), stop);
            agent.stop(owner, task.id(), stop);
            release.countDown();
            job.get(5, TimeUnit.SECONDS);
        }
        var stopped = tasks.get(owner, task.id());
        assertEquals("OPEN", stopped.status());
        assertEquals("STOPPED", stopped.displayState());
        assertTrue(tasks.entries(owner, task.id(), 0).items().stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("INTERRUPTED")));
        assertTrue(tasks.entries(owner, task.id(), 0).items().stream().noneMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("迟到内容")));
        assertEquals(0, chat.unread(owner));
        respond(answer());
        assertEquals("ANSWERED", turn(owner, stopped, "继续聊聊").displayState());
    }

    @Test
    void resubmitHistoricalRequestRemovesLaterTurnsAndKeepsThePrefix() throws Exception {
        UUID owner = user();
        var task = create(owner);
        when(upstream.agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any()))
            .thenReturn(new AiUpstream.AgentCompletion("第一轮回答", List.of(), 10L, 5L))
            .thenReturn(new AiUpstream.AgentCompletion("原始第二轮回答", List.of(), 10L, 5L))
            .thenReturn(new AiUpstream.AgentCompletion("第三轮回答", List.of(), 10L, 5L))
            .thenReturn(new AiUpstream.AgentCompletion("修改后回答", List.of(), 10L, 5L));
        var first = turn(owner, task, "第一轮问题");
        var second = awaitTitleSettled(owner, first.id());
        var third = turn(owner, second, "原始第二轮问题");
        var waiting = turn(owner, third, "第三轮问题");
        var taskId = waiting.id();
        var before = tasks.entries(owner, taskId, 0).items();
        var lastUser = before.stream()
            .filter(e -> e.kind().equals("USER") && "原始第二轮问题".equals(entryText(e))).findFirst().orElseThrow();
        var firstAnswer = before.stream().filter(e -> e.kind().equals("ASSISTANT"))
            .filter(e -> jsonMapper.writeValueAsString(e.content()).contains("第一轮回答")).findFirst().orElseThrow();

        var input = new Resubmit(UUID.randomUUID(), waiting.version(), "修改后的请求");
        var accepted = tasks.resubmit(owner, taskId, lastUser.id(), input);
        assertTrue(accepted.processing());
        var replay = tasks.resubmit(owner, taskId, lastUser.id(), input);
        assertEquals(accepted.version(), replay.version());
        runner.run(owner, taskId, accepted.operationId(), "修改后的请求");
        var done = tasks.get(owner, taskId);
        assertEquals("ANSWERED", done.displayState());

        var after = tasks.entries(owner, taskId, 0).items();
        assertEquals(2, after.stream().filter(e -> e.kind().equals("USER")).count());
        var edited = after.stream().filter(e -> e.id().equals(lastUser.id())).findFirst().orElseThrow();
        assertEquals("修改后的请求", entryText(edited));
        assertEquals(lastUser.createdAt(), edited.createdAt());
        assertTrue(after.stream().anyMatch(e -> e.id().equals(firstAnswer.id())));
        assertFalse(after.stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("原始第二轮回答")));
        assertFalse(after.stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("第三轮")));
        assertTrue(after.stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("修改后回答")));

        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(4)).agentStream(anyString(), anyString(), anyString(), captor.capture(), anyList(), anyLong(), any());
        var prompt = jsonMapper.writeValueAsString(captor.getAllValues().get(3));
        assertTrue(prompt.contains("第一轮问题"));
        assertTrue(prompt.contains("第一轮回答"));
        assertTrue(prompt.contains("修改后的请求"));
        assertFalse(prompt.contains("原始第二轮问题"));
        assertFalse(prompt.contains("原始第二轮回答"));
        assertFalse(prompt.contains("第三轮"));

        assertThrows(ApiProblem.class, () -> tasks.resubmit(owner, taskId, lastUser.id(),
            new Resubmit(UUID.randomUUID(), done.version() - 1, "过期版本")));
        assertThrows(ApiProblem.class, () -> tasks.resubmit(user(), taskId, lastUser.id(),
            new Resubmit(UUID.randomUUID(), done.version(), "越权修改")));
    }

    @Test
    void resubmitFirstRequestFromAnOlderPageCanBeEditedAgain() throws Exception {
        UUID owner = user();
        respond(answer());
        var current = awaitTitleSettled(owner, turn(owner, create(owner), "第一条历史请求").id());
        var first = tasks.entries(owner, current.id(), 0).items().stream()
            .filter(e -> e.kind().equals("USER")).findFirst().orElseThrow();
        var beforeId = UUID.fromString("00000000-0000-0000-0000-000000000001");
        var afterId = UUID.fromString("ffffffff-ffff-ffff-ffff-ffffffffffff");
        for (var id : List.of(beforeId, afterId)) {
            var entry = new io.github.dayz316.ji.ai.internal.entity.AiTaskEntry();
            entry.id = id;
            entry.userId = owner;
            entry.taskId = current.id();
            entry.kind = "ERROR";
            entry.content = "{}";
            entry.createdAt = first.createdAt();
            entryRows.insert(entry);
        }
        for (int i = 0; i < 16; i++) {
            current = turn(owner, current, "后续请求" + i);
        }
        assertTrue(tasks.entries(owner, current.id(), 0).totalPages() > 1);
        assertTrue(tasks.entries(owner, current.id(), 1).items().stream().anyMatch(e -> e.id().equals(first.id())));
        var accepted = tasks.resubmit(owner, current.id(), first.id(), new Resubmit(UUID.randomUUID(), current.version(), "第一遍修改"));
        runner.run(owner, current.id(), accepted.operationId(), "第一遍修改");
        current = tasks.get(owner, current.id());
        assertEquals(1, tasks.entries(owner, current.id(), 0).totalPages());
        current = turn(owner, current, "修改后的后续请求");
        accepted = tasks.resubmit(owner, current.id(), first.id(), new Resubmit(UUID.randomUUID(), current.version(), "再次修改"));
        runner.run(owner, current.id(), accepted.operationId(), "再次修改");
        var entries = tasks.entries(owner, current.id(), 0).items();
        assertEquals(1, entries.stream().filter(e -> e.kind().equals("USER")).count());
        var edited = entries.stream().filter(e -> e.id().equals(first.id())).findFirst().orElseThrow();
        assertEquals(first.createdAt(), edited.createdAt());
        assertEquals("再次修改", entryText(edited));
        assertTrue(entries.stream().anyMatch(e -> e.id().equals(beforeId)));
        assertFalse(entries.stream().anyMatch(e -> e.id().equals(afterId)));
        assertFalse(entries.stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("后续请求")));
    }

    @Test
    void resubmitKeepsCompletedBusinessWritesButHidesTheirDeletedConversation() throws Exception {
        UUID owner = user();
        var task = permission(owner, create(owner), Trust.TRUSTED);
        respond(answer());
        var first = awaitTitleSettled(owner, turn(owner, task, "先聊聊训练").id());
        var request = tasks.entries(owner, first.id(), 0).items().stream()
            .filter(e -> e.kind().equals("USER")).findFirst().orElseThrow();
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")), answer());
        var changed = turn(owner, first, "体重70，请保存");
        var completed = latest(owner, changed);
        assertEquals("SUCCEEDED", completed.state());
        respond(answer());
        var accepted = tasks.resubmit(owner, changed.id(), request.id(), new Resubmit(UUID.randomUUID(), changed.version(), "改聊休息"));
        runner.run(owner, changed.id(), accepted.operationId(), "改聊休息");
        assertEquals(0, profiles.trainingProfile(owner).weightKg().compareTo(new java.math.BigDecimal("70")));
        assertTrue(agent.list(owner, changed.id()).isEmpty());
        assertTrue(tasks.entries(owner, changed.id(), 0).items().stream()
            .anyMatch(e -> e.kind().equals("APPLY") && jsonMapper.writeValueAsString(e.content()).contains(completed.id().toString())));
    }

    @Test
    void resubmitHistoricalConsentDoesNotReuseLaterConsentOrExecutedResults() throws Exception {
        UUID owner = user();
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")), answer());
        var initial = awaitTitleSettled(owner, turn(owner, create(owner), "体重70，请保存").id());
        var unclear = chatDecision(owner, initial, "这是长期修改吗？", Consent.UNCLEAR);
        var request = tasks.entries(owner, unclear.id(), 0).items().stream()
            .filter(e -> e.kind().equals("USER") && "这是长期修改吗？".equals(entryText(e))).findFirst().orElseThrow();
        var confirmed = chatDecision(owner, unclear, "同意当前方案", Consent.ACCEPT);
        respond(new AiUpstream.AgentCompletion("改为说明修改范围", List.of(), 10L, 5L));
        var accepted = tasks.resubmit(owner, confirmed.id(), request.id(), new Resubmit(UUID.randomUUID(), confirmed.version(), "只说明，不要执行"));
        runner.run(owner, confirmed.id(), accepted.operationId(), "只说明，不要执行");
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(3)).agentStream(anyString(), anyString(), anyString(), captor.capture(), anyList(), anyLong(), any());
        var prompt = jsonMapper.writeValueAsString(captor.getAllValues().getLast());
        assertTrue(prompt.contains("只说明，不要执行"));
        assertFalse(prompt.contains("同意当前方案"));
        assertFalse(prompt.contains("这是长期修改吗？"));
        assertTrue(prompt.contains("INVALIDATED"));
        assertEquals(0, profiles.trainingProfile(owner).weightKg().compareTo(new java.math.BigDecimal("70")));
        assertEquals(2, tasks.entries(owner, confirmed.id(), 0).items().stream().filter(e -> e.kind().equals("USER")).count());
    }

    @Test
    void resubmitInvalidatesPendingToolsAndDoesNotReuseTheConfirmation() throws Exception {
        UUID owner = user();
        var task = create(owner);
        when(upstream.agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any()))
            .thenReturn(call("memory_create", Map.of("version", 0, "content", "先练俯卧撑", "evidence", "以后先练俯卧撑")))
            .thenReturn(answer());
        var initial = turn(owner, task, "以后先练俯卧撑");
        var waiting = awaitTitleSettled(owner, initial.id());
        var pending = latest(owner, waiting);
        assertEquals("WAITING", pending.state());
        var entry = tasks.entries(owner, waiting.id(), 0).items().stream()
            .filter(e -> e.kind().equals("USER")).findFirst().orElseThrow();
        var accepted = tasks.resubmit(owner, waiting.id(), entry.id(),
            new Resubmit(UUID.randomUUID(), waiting.version(), "改成先练深蹲"));
        assertTrue(accepted.processing());
        assertTrue(agent.list(owner, waiting.id()).isEmpty());
        assertThrows(ApiProblem.class, () -> agent.decision(owner, waiting.id(), pending.id(),
            new Decision(UUID.randomUUID(), accepted.version(), pending.revision(), true)));
        runner.run(owner, waiting.id(), accepted.operationId(), "改成先练深蹲");
        assertTrue(memories.list(owner).isEmpty());
        var entries = tasks.entries(owner, waiting.id(), 0).items();
        assertEquals(1, entries.stream().filter(e -> e.kind().equals("USER")).count());
        assertEquals("改成先练深蹲", entryText(entries.stream().filter(e -> e.kind().equals("USER")).findFirst().orElseThrow()));
    }

    @Test
    void resubmitAcceptsAnExpiredGenerationLease() throws Exception {
        UUID owner = user();
        var task = create(owner);
        respond(answer());
        tasks.submit(owner, task.id(), new TurnInput(UUID.randomUUID(), task.version(), "租约到期的请求"));
        awaitTitleSettled(owner, task.id());
        try (var connection = dataSource.getConnection();
             var update = connection.prepareStatement("update ai_task set processing_until = now() - interval '1 minute' where id = ?")) {
            update.setObject(1, task.id());
            assertEquals(1, update.executeUpdate());
        }
        var expired = tasks.get(owner, task.id());
        assertFalse(expired.processing());
        var request = tasks.entries(owner, task.id(), 0).items().stream()
            .filter(e -> e.kind().equals("USER")).findFirst().orElseThrow();
        var accepted = tasks.resubmit(owner, task.id(), request.id(), new Resubmit(UUID.randomUUID(), expired.version(), "过期后修改"));
        assertTrue(accepted.processing());
        runner.run(owner, task.id(), accepted.operationId(), "过期后修改");
        assertEquals("ANSWERED", tasks.get(owner, task.id()).displayState());
    }

    @Test
    void resubmitRequiresStoppingAndKeepsInterruptedTextUntilItIsSaved() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        when(upstream.agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any()))
            .thenAnswer(invocation -> {
                java.util.function.Consumer<String> sink = invocation.getArgument(6);
                sink.accept("旧回答");
                entered.countDown();
                try {
                    release.await(5, TimeUnit.SECONDS);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    throw new ApiProblem(502, "AI_UPSTREAM_FAILED", "problem.ai.AI_UPSTREAM_FAILED");
                }
                return new AiUpstream.AgentCompletion("旧回答最终", List.of(), 10L, 5L);
            })
            .thenReturn(new AiUpstream.AgentCompletion("新回答", List.of(), 10L, 5L));
        var input = new TurnInput(UUID.randomUUID(), task.version(), "原始问题");
        tasks.submit(owner, task.id(), input);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var job = executor.submit(() -> runner.run(owner, task.id(), input.operationId(), input.message()));
            assertTrue(entered.await(5, TimeUnit.SECONDS));
            var current = awaitTitleSettled(owner, task.id());
            var entry = tasks.entries(owner, task.id(), 0).items().stream()
                .filter(e -> e.kind().equals("USER")).findFirst().orElseThrow();
            assertThrows(ApiProblem.class, () -> tasks.resubmit(owner, task.id(), entry.id(),
                new Resubmit(UUID.randomUUID(), current.version(), "修改后的问题")));
            agent.stop(owner, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), current.version()));
            var stopped = tasks.get(owner, task.id());
            assertFalse(stopped.processing());
            assertEquals("STOPPED", stopped.displayState());
            var partial = tasks.entries(owner, task.id(), 0).items().stream()
                .filter(e -> e.kind().equals("ASSISTANT")).findFirst().orElseThrow();
            assertTrue(jsonMapper.writeValueAsString(partial.content()).contains("旧回答"));
            assertTrue(jsonMapper.writeValueAsString(partial.content()).contains("INTERRUPTED"));
            assertTrue(tasks.entries(owner, task.id(), 0).items().stream().anyMatch(e -> e.id().equals(partial.id())));
            var accepted = tasks.resubmit(owner, task.id(), entry.id(),
                new Resubmit(UUID.randomUUID(), stopped.version(), "修改后的问题"));
            assertTrue(accepted.processing());
            release.countDown();
            job.get(5, TimeUnit.SECONDS);
            runner.run(owner, task.id(), accepted.operationId(), "修改后的问题");
        }
        var entries = tasks.entries(owner, task.id(), 0).items();
        assertEquals(1, entries.stream().filter(e -> e.kind().equals("USER")).count());
        assertTrue(entries.stream().noneMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("旧回答")));
        assertTrue(entries.stream().anyMatch(e -> jsonMapper.writeValueAsString(e.content()).contains("新回答")));
    }

    @Test
    void terminalFailureReportsCompletedWritesAndReplayKeepsOneNotice() {
        UUID owner = user();
        var task = permission(owner, create(owner), Trust.TRUSTED);
        when(upstream.agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any()))
            .thenReturn(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")))
            .thenThrow(new ApiProblem(504, "AI_UPSTREAM_TIMEOUT", "problem.ai.AI_UPSTREAM_TIMEOUT"));
        var failed = turn(owner, task, "体重70，请保存");
        assertEquals("FAILED", failed.displayState());
        assertNotNull(profiles.trainingProfile(owner).weightKg());
        assertEquals("PARTIAL", chat.notices(owner, 0).items().getFirst().outcome());
        respond(answer());
        agent.resume(owner, task.id(), new PlanningModels.Mutation(UUID.randomUUID(), failed.version()));
        var queued = tasks.get(owner, task.id());
        runner.run(owner, task.id(), queued.operationId(), "");
        assertEquals(1, chat.notices(owner, 0).totalElements());
        assertEquals("COMPLETED", chat.notices(owner, 0).items().getFirst().outcome());
        var events = chat.after(owner, 0);
        assertTrue(events.stream().anyMatch(e -> e.kind().equals("NOTIFICATION")));
        assertTrue(chat.after(user(), 0).isEmpty());
        assertTrue(chat.after(owner, Long.parseLong(events.getLast().cursor())).isEmpty());
    }

    @Test
    void fatigueAdjustmentOnlyTouchesThisWorkoutAfterTheUserAgrees() {
        UUID owner = user();
        var e = exercise(owner);
        var w = workout(owner, e.id());
        respond(call("workout_current", Map.of()), call("workout_get", Map.of("id", w.id(), "page", 0, "size", 3)),
            call("workout_adjust", Map.of("id", w.id(), "adjustment", adjustment(w))), answer());
        var waiting = turn(owner, create(owner), "今天有点累，背想做少一点");
        assertEquals("WAITING", waiting.displayState());
        assertEquals(3, training.session(owner, w.id()).exercises().getFirst().sets().size());
        chatDecision(owner, waiting, "按这个方案调整今天的训练", Consent.ACCEPT);
        assertEquals(2, training.session(owner, w.id()).exercises().getFirst().sets().size());
        assertEquals(3, training.plan(owner, w.planId()).exercises().getFirst().sets().size());
        assertTrue(memories.list(owner).isEmpty());
        assertEquals("COMPLETED", chat.notices(owner, 0).items().getFirst().outcome());
    }

    @Test
    void noSuitablePlanMayLeadToAQuestionWithoutCreatingOneFromAnIntentAlone() {
        UUID owner = user();
        respond(call("plan_list", Map.of("page", 0, "size", 3)),
            new AiUpstream.AgentCompletion("目前没有计划，要创建一个今天轻松一些的计划吗？", List.of(), 4L, 3L));
        var asked = turn(owner, create(owner), "今天累，想轻松练一下");
        respond(new AiUpstream.AgentCompletion("可以。今天准备练多久、在哪里练？", List.of(), 4L, 3L));
        var answered = turn(owner, asked, "同意创建一个计划");
        assertEquals("ANSWERED", answered.displayState());
        assertTrue(training.plans(owner).isEmpty());
        assertTrue(memories.list(owner).isEmpty());
        assertEquals(0, chat.unread(owner));
    }

    @Test
    void eventSubscriptionAndNotificationHttpPreserveAuthCsrfAndUserIsolation() throws Exception {
        assertEquals(401, get("/api/v1/ai/events").statusCode());
        UUID owner = user();
        var task = permission(owner, create(owner), Trust.TRUSTED);
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重70")), answer());
        var done = turn(owner, task, "体重70，请保存");
        String token = identity.issueSession(owner, false).accessToken();
        String origin = "http://127.0.0.1:" + port + "/api/v1";
        var cookies = new java.net.CookieManager(null, java.net.CookiePolicy.ACCEPT_ALL);
        var http = java.net.http.HttpClient.newBuilder().cookieHandler(cookies).build();
        String after = chat.after(owner, 0).getFirst().cursor();
        var response = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/events?after=" + after))
            .header("Authorization", "Bearer " + token).header("Accept", "text/event-stream").GET().build(), java.net.http.HttpResponse.BodyHandlers.ofInputStream());
        assertEquals(200, response.statusCode());
        assertTrue(response.headers().firstValue("Content-Type").orElse("").startsWith("text/event-stream"));
        try (var reader = new java.io.BufferedReader(new java.io.InputStreamReader(response.body(), java.nio.charset.StandardCharsets.UTF_8))) {
            String line;
            boolean found = false;
            while ((line = reader.readLine()) != null) if (line.startsWith("data:")) {
                var event = jsonMapper.readTree(line.substring(5));
                assertEquals(done.id().toString(), event.path("taskId").asString());
                found = true;
                break;
            }
            assertTrue(found);
        }
        var notice = chat.notices(owner, 0).items().getFirst();
        var denied = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/notifications/" + notice.id() + "/read"))
            .header("Authorization", "Bearer " + token).PUT(java.net.http.HttpRequest.BodyPublishers.noBody()).build(), java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(403, denied.statusCode());
        var csrfResponse = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/auth/csrf")).header("Authorization", "Bearer " + token).GET().build(), java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(200, csrfResponse.statusCode());
        var csrf = json(csrfResponse);
        assertTrue(cookies.getCookieStore().getCookies().stream().anyMatch(c -> c.getName().equals("ji_csrf") && !c.getSecure() && "/api/v1".equals(c.getPath())));
        for (int i = 0; i < 2; i++) {
            csrf = json(http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/auth/csrf")).GET().build(), java.net.http.HttpResponse.BodyHandlers.ofString()));
            var marked = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/notifications/" + notice.id() + "/read"))
                .header("Authorization", "Bearer " + token).header(csrf.path("headerName").asString(), csrf.path("token").asString())
                .PUT(java.net.http.HttpRequest.BodyPublishers.noBody()).build(), java.net.http.HttpResponse.BodyHandlers.ofString());
            assertEquals(204, marked.statusCode(), "attempt=" + i + " " + marked.body());
        }
        assertEquals(0, chat.unread(owner));
    }

    @Test
    void modelChoosesQueriesAndReceivesToolOnlyResultsWithoutPrefetch() {
        UUID owner = user();
        var task = create(owner);
        respond(call("plan_list", Map.of("page", 0, "size", 10)), call("profile_get", Map.of()), answer());
        var done = turn(owner, task, "看看我的计划和训练资料");
        assertFalse(done.processing());
        assertTrue(done.agent());
        assertEquals(2, agent.list(owner, task.id()).size());
        assertEquals("ANSWERED", tasks.list(owner, "ALL", 0).items().getFirst().displayState());
        verify(upstream, times(3)).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        var captor = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(3)).agentStream(anyString(), anyString(), anyString(), captor.capture(), anyList(), anyLong(), any());
        String first = jsonMapper.writeValueAsString(captor.getAllValues().getFirst());
        assertFalse(first.contains("\"profileConditions\""));
        assertFalse(first.contains("\"confirmedMemories\""));
        String last = jsonMapper.writeValueAsString(captor.getAllValues().getLast());
        assertTrue(last.contains("\"tool_call_id\""));
        assertTrue(last.contains("\"role\":\"tool\""));
    }

    @Test
    void accountDefaultsOnlyAffectNewConversationsAndOverridesAreIsolated() {
        UUID owner = user();
        var existing = create(owner);
        var input = new PermissionInput(UUID.randomUUID(), 0, Trust.TRUSTED);
        assertEquals(Trust.TRUSTED, agent.defaults(owner, input).trustLevel());
        assertEquals(1, agent.defaults(owner, input).version());
        assertEquals(Trust.CONFIRM, tasks.get(owner, existing.id()).trustLevel());
        assertEquals(Trust.TRUSTED, create(owner).trustLevel());
        assertEquals(Trust.CONFIRM, create(user()).trustLevel());
        var changed = permission(owner, existing, Trust.READ_ONLY);
        assertEquals(Trust.READ_ONLY, changed.trustLevel());
        assertEquals(Trust.TRUSTED, agent.defaults(owner).trustLevel());
        assertThrows(ApiProblem.class, () -> agent.permission(user(), existing.id(), new PermissionInput(UUID.randomUUID(), changed.version(), Trust.TRUSTED)));
    }

    @Test
    void outputPreferencesAreAccountScopedVersionedAndDoNotChangeTrust() {
        UUID owner = user(), other = user();
        assertEquals(OutputPreferences.defaults(), agent.defaults(owner).output());
        var output = new OutputPreferences(true, true, false);
        var input = new DefaultsInput(UUID.randomUUID(), 0, null, output);
        var saved = agent.defaults(owner, input);
        assertEquals(output, saved.output());
        assertEquals(Trust.CONFIRM, saved.trustLevel());
        assertEquals(saved, agent.defaults(owner, input));
        assertEquals(OutputPreferences.defaults(), agent.defaults(other).output());
        assertThrows(ApiProblem.class, () -> agent.defaults(owner, new DefaultsInput(UUID.randomUUID(), 0, null, OutputPreferences.defaults())));
        var changed = agent.defaults(owner, new PermissionInput(UUID.randomUUID(), saved.version(), Trust.READ_ONLY));
        assertEquals(output, changed.output());
        assertEquals(Trust.READ_ONLY, changed.trustLevel());
        var reset = agent.defaults(owner, new DefaultsInput(UUID.randomUUID(), changed.version(), null, OutputPreferences.defaults()));
        assertEquals(Trust.READ_ONLY, reset.trustLevel());
        assertEquals(OutputPreferences.defaults(), reset.output());
    }

    @Test
    void confirmationIsExactIdempotentAndSurvivesRecovery() {
        UUID owner = user();
        var task = create(owner);
        respond(call("profile_update", Map.of("field", "weightKg", "value", "70", "evidence", "体重是70")), answer());
        var waiting = turn(owner, task, "体重是70，请保存");
        assertNull(profiles.trainingProfile(owner).weightKg());
        assertFalse(waiting.processing());
        var tool = latest(owner, waiting);
        assertEquals("WAITING", tool.state());
        assertEquals(1, tasks.list(owner, "WAITING", 0).totalElements());
        runner.recover();
        assertEquals("WAITING", latest(owner, waiting).state());
        var decision = new Decision(UUID.randomUUID(), waiting.version(), tool.revision(), true);
        agent.decision(owner, task.id(), tool.id(), decision);
        agent.decision(owner, task.id(), tool.id(), decision);
        var queued = tasks.get(owner, task.id());
        runner.run(owner, task.id(), queued.operationId(), "");
        assertEquals(0, new java.math.BigDecimal("70").compareTo(profiles.trainingProfile(owner).weightKg()));
        assertEquals("SUCCEEDED", latest(owner, waiting).state());
        agent.decision(owner, task.id(), tool.id(), decision);
        assertEquals(1, agent.list(owner, task.id()).size());
        assertThrows(ApiProblem.class, () -> agent.decision(owner, task.id(), tool.id(), new Decision(UUID.randomUUID(), tasks.get(owner, task.id()).version(), tool.revision(), true)));
    }

    @Test
    void readonlyDoesNotWriteAndTrustedRunsWithoutAConfirmation() {
        UUID owner = user();
        var readonly = permission(owner, create(owner), Trust.READ_ONLY);
        respond(call("profile_update", Map.of("field", "weightKg", "value", "71", "evidence", "体重71")), answer());
        var done = turn(owner, readonly, "体重71，请保存");
        assertEquals("SUGGESTED", latest(owner, done).state());
        assertNull(profiles.trainingProfile(owner).weightKg());
        var trusted = permission(owner, create(owner), Trust.TRUSTED);
        respond(call("profile_update", Map.of("field", "weightKg", "value", "71", "evidence", "体重71")), answer());
        done = turn(owner, trusted, "体重71，请保存");
        assertEquals("SUCCEEDED", latest(owner, done).state());
        assertNotNull(profiles.trainingProfile(owner).weightKg());
    }

    @Test
    void changingTrustNeverApprovesAnExistingPendingCall() {
        UUID owner = user();
        respond(call("profile_update", Map.of("field", "weightKg", "value", "72", "evidence", "体重72")), answer());
        var waiting = turn(owner, create(owner), "体重72，请保存");
        var tool = latest(owner, waiting);
        waiting = permission(owner, waiting, Trust.TRUSTED);
        runner.recover();
        assertEquals("WAITING", latest(owner, waiting).state());
        assertNull(profiles.trainingProfile(owner).weightKg());
        waiting = permission(owner, waiting, Trust.READ_ONLY);
        var current = waiting;
        assertThrows(ApiProblem.class, () -> agent.decision(owner, current.id(), tool.id(), new Decision(UUID.randomUUID(), current.version(), tool.revision(), true)));
        decide(owner, waiting, tool, false);
        assertNull(profiles.trainingProfile(owner).weightKg());
    }

    @Test
    void concurrentManualChangesMakeTheApprovedPreviewFailWithoutOverwrite() throws Exception {
        UUID owner = user();
        respond(call("profile_update", Map.of("field", "weightKg", "value", "73", "evidence", "体重73")), answer());
        var waiting = turn(owner, create(owner), "体重73，请保存");
        var tool = latest(owner, waiting);
        profiles.patch(owner, Map.of("weightKg", 75), validator, jsonMapper);
        var done = decide(owner, waiting, tool, true);
        var failed = latest(owner, done);
        assertEquals("FAILED", failed.state());
        assertEquals(0, new java.math.BigDecimal("75").compareTo(profiles.trainingProfile(owner).weightKg()));
        assertEquals("WRITE_INCOMPLETE", jsonMapper.valueToTree(failed.result()).path("outcome").asString());
        assertFalse(jsonMapper.writeValueAsString(failed).contains("AI_PLANNING_CONFLICT"));
        assertTrue(storedResult(failed.id()).contains("AI_PLANNING_CONFLICT"));
    }

    @Test
    void newMessageInvalidatesOldPendingCallsAndCompletesTheirProtocolGroup() {
        UUID owner = user();
        respond(call("memory_create", Map.of("version", 0, "content", "先练俯卧撑", "evidence", "以后先练俯卧撑")), answer());
        var waiting = turn(owner, create(owner), "以后先练俯卧撑，请记住");
        var pending = latest(owner, waiting);
        respond(answer());
        var done = turn(owner, waiting, "不用保存了");
        assertTrue(memories.list(owner).isEmpty());
        assertEquals("INVALIDATED", agent.list(owner, done.id()).stream().filter(t -> t.id().equals(pending.id())).findFirst().orElseThrow().state());
    }

    @Test
    void unknownToolsAndCrossUserIdsReturnErrorsWithoutLeakingOrWriting() {
        UUID owner = user(), other = user();
        var otherExercise = exercise(other);
        respond(call("permission_update", Map.of("trustLevel", "TRUSTED")), call("exercise_get", Map.of("id", otherExercise.id())), answer());
        var task = turn(owner, create(owner), "读取动作");
        assertEquals(Trust.CONFIRM, task.trustLevel());
        assertEquals(2, agent.list(owner, task.id()).size());
        assertTrue(agent.list(owner, task.id()).stream().allMatch(t -> t.state().equals("FAILED")));
        assertThrows(ApiProblem.class, () -> agent.list(other, task.id()));
        var displayed = jsonMapper.writeValueAsString(agent.list(owner, task.id()));
        assertFalse(displayed.contains("自重教学"));
        assertFalse(displayed.contains("issues"));
        assertFalse(displayed.contains("repair"));
    }

    @Test
    void navigationWaitsForClientAndHasNoArbitraryUrlOrCrossUserAccess() {
        UUID owner = user();
        respond(call("navigate", Map.of("page", "PROFILE")), answer());
        var waiting = turn(owner, create(owner), "打开资料");
        var tool = latest(owner, waiting);
        assertEquals("CLIENT", tool.state());
        assertFalse(waiting.processing());
        agent.clientResult(owner, waiting.id(), tool.id(), new ClientResult(UUID.randomUUID(), waiting.version(), tool.revision(), tool.operationId(), ClientStatus.CANCELLED));
        var queued = tasks.get(owner, waiting.id());
        runner.run(owner, queued.id(), queued.operationId(), "");
        assertEquals("DENIED", latest(owner, queued).state());
        assertThrows(ApiProblem.class, () -> tools.decode("navigate", "{\"page\":\"PROFILE\",\"url\":\"https://example.com\"}"));
    }

    @Test
    void interruptedModelDoesNotReplaySuccessfulWritesWhenResumed() throws Exception {
        UUID owner = user();
        var task = permission(owner, create(owner), Trust.TRUSTED);
        var call = call("memory_create", Map.of("version", 0, "content", "先练俯卧撑", "evidence", "以后先练俯卧撑"));
        when(upstream.agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any())).thenReturn(call).thenThrow(new ApiProblem(504, "AI_UPSTREAM_TIMEOUT", "problem.ai.AI_UPSTREAM_TIMEOUT"));
        var failed = turn(owner, task, "以后先练俯卧撑，请记住");
        assertEquals("FAILED", failed.displayState());
        assertEquals(1, memories.list(owner).size());
        spentBudget(failed.lastTurnOperationId(), 8, 180000);
        respond(answer());
        agent.resume(owner, failed.id(), new PlanningModels.Mutation(UUID.randomUUID(), failed.version()));
        var queued = tasks.get(owner, failed.id());
        assertTrue(planning.get(owner, queued.id()).processingUntil().isAfter(Instant.now().plusSeconds(600)));
        runner.run(owner, failed.id(), queued.operationId(), "");
        assertEquals(1, memories.list(owner).size());
        assertEquals("SUCCEEDED", latest(owner, failed).state());
    }

    @Test
    void invalidPlanningFactsAreReturnedToTheModelAndCorrectedBeforeConfirmation() throws Exception {
        UUID owner = user();
        var d = draft(exercise(owner).id(), 3);
        var facts = new LinkedHashMap<String, Fact>(Map.of("goal", new Fact("增肌", "增肌"), "experience", new Fact("初学者", "初学者"), "time", new Fact("30分钟", "30分钟"), "equipment", new Fact("家里", "家里"), "limitations", new Fact("无", "没有限制"), "load", new Fact("LEAVE_EMPTY", "重量先留空")));
        var valid = new Assessment(new LinkedHashMap<>(facts), List.of(), List.of(Muscle.CHEST), List.of(Equipment.BODYWEIGHT), List.of());
        facts.put("focus", new Fact("胸", "练胸"));
        respond(call("plan_create", new AgentTools.PlanWrite(null, 0, d, new Assessment(facts, List.of(), List.of(), List.of(), List.of()))),
            call("plan_create", new AgentTools.PlanWrite(null, 0, d, valid)));
        var waiting = turn(owner, create(owner), "增肌，初学者，30分钟，家里自重，没有限制，重量先留空，练胸");
        assertEquals("WAITING", waiting.displayState());
        assertTrue(training.plans(owner).isEmpty());
        var failed = agent.list(owner, waiting.id()).stream().filter(t -> t.state().equals("FAILED")).findFirst().orElseThrow();
        var result = jsonMapper.valueToTree(failed.result());
        assertEquals("WRITE_INCOMPLETE", result.path("outcome").asString());
        assertFalse(result.has("errors"));
        assertFalse(jsonMapper.writeValueAsString(failed).contains("conditions.facts"));
        assertTrue(storedResult(failed.id()).contains("conditions.facts"));
        verify(upstream, atLeastOnce()).agentStream(anyString(), anyString(), anyString(), argThat(messages -> messages.stream().anyMatch(m -> "tool".equals(m.get("role")) && Objects.toString(m.get("content")).contains("conditions.facts"))), anyList(), anyLong(), any());
    }

    @Test
    void planningToolsValidateConditionsAndManualEditsAreVersionedBeforeConfirmation() {
        UUID owner = user();
        var e = exercise(owner);
        var d = draft(e.id(), 3);
        var facts = Map.of("goal", new Fact("增肌", "增肌"), "experience", new Fact("初学者", "初学者"), "time", new Fact("30分钟", "30分钟"), "equipment", new Fact("家里", "家里"), "limitations", new Fact("无", "没有限制"));
        var conditions = new Assessment(facts, List.of(), List.of(Muscle.CHEST), List.of(Equipment.BODYWEIGHT), List.of());
        respond(call("plan_create", new AgentTools.PlanWrite(null, 0, d, conditions)), answer());
        var waiting = turn(owner, create(owner), "增肌，初学者，30分钟，家里自重，没有限制");
        assertTrue(training.plans(owner).isEmpty());
        var tool = latest(owner, waiting);
        assertEquals("WAITING", tool.state());
        agent.draft(owner, waiting.id(), tool.id(), new ToolDraft(UUID.randomUUID(), waiting.version(), tool.revision(), draft(e.id(), 2)));
        var edited = tasks.get(owner, waiting.id());
        var revised = latest(owner, edited);
        assertTrue(revised.revision() > tool.revision());
        assertEquals(1, tasks.artifacts(owner, edited.id(), 0).totalElements());
        var done = decide(owner, edited, revised, true);
        assertEquals(1, training.plans(owner).size());
        assertEquals(2, training.plan(owner, done.savedPlanId()).exercises().getFirst().sets().size());
    }

    @Test
    void mixedKnownAndUnknownLoadsCreateARealPreviewAndPersistAdvice() {
        UUID owner = user();
        var e = exercises.save(owner, null, new Input("辅助引体", null, List.of(), List.of(Muscle.BACK), List.of(), List.of(Equipment.MACHINE), Category.STRENGTH, RecordType.ASSISTED_REPS, "教学", "", "", null));
        var items = List.of(
            new PlanItemInput(e.id(), RecordType.ASSISTED_REPS, 120, "", List.of(new Target(new Values(12, new java.math.BigDecimal("50"), null, null), null))),
            new PlanItemInput(e.id(), RecordType.ASSISTED_REPS, 120, "", List.of(new Target(new Values(10, null, null, null), null))));
        var conditions = new Assessment(Map.of("goal", new Fact("背部", "今天练背"), "limitations", new Fact("无", "没有限制"), "equipment", new Fact("健身房", "健身房训练")), List.of(), List.of(Muscle.BACK), List.of(Equipment.MACHINE), List.of());
        var args = Map.of("version", 0, "draft", new TrainingPlanning.Draft("背部训练", "", items), "conditions", conditions, "loadPolicies", List.of(Map.of("exerciseIndex", 0, "mode", "USER_PROVIDED", "evidence", "辅助引体50kg辅助")));
        respond(call("plan_create", args), answer());
        var waiting = turn(owner, create(owner), "今天练背，辅助引体50kg辅助，健身房训练，没有限制，其他你来安排");
        var tool = latest(owner, waiting);
        assertEquals("WAITING", tool.state());
        var preview = jsonMapper.valueToTree(tool.preview());
        assertTrue(preview.path("guard").isMissingNode());
        assertEquals(50, preview.path("after").path("exercises").get(0).path("sets").get(0).path("values").path("weight").asInt());
        assertTrue(preview.path("after").path("exercises").get(1).path("notes").asString().contains("训练时试重"));
        assertEquals(2, preview.path("advice").path("conditions").valueStream().filter(c -> c.path("source").asString().equals("DEFAULT")).count());
        var done = decide(owner, waiting, tool, true);
        assertNotNull(done.savedPlanId());
        assertEquals(done.savedPlanId().toString(), jsonMapper.valueToTree(latest(owner, done).result()).path("data").path("id").asString());
        assertTrue(training.plan(owner, done.savedPlanId()).exercises().get(1).notes().contains("训练时试重"));
        assertTrue(jsonMapper.valueToTree(tasks.artifacts(owner, done.id(), 0).items().getFirst().payload()).has("advice"));
    }

    @Test
    void sameInvalidFieldStopsAfterTwoAttemptsAndDoesNotConsumeTheWholeBudget() throws Exception {
        UUID owner = user();
        var invalid = call("navigate", Map.of("page", "INVALID"));
        respond(invalid, call("navigate", Map.of("page", "INVALID")), answer());
        var done = turn(owner, create(owner), "打开页面");
        assertFalse(done.processing());
        assertEquals(2, agent.list(owner, done.id()).size());
        var failed = latest(owner, done);
        assertEquals("REPAIR_STOPPED", jsonMapper.valueToTree(failed.result()).path("outcome").asString());
        assertFalse(jsonMapper.writeValueAsString(failed).contains("AI_TOOL_REPAIR_LIMIT"));
        assertTrue(storedResult(failed.id()).contains("AI_TOOL_REPAIR_LIMIT"));
        verify(upstream, times(2)).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
    }

    @Test
    void versionedWritesAndDecimalGuardsExecuteWithoutFalseConflicts() {
        UUID owner = user();
        var e = exercise(owner);
        var d = draft(e.id(), 2);
        var plan = training.createPlan(owner, new PlanInput(UUID.randomUUID(), Instant.now(), 0, d.name(), d.notes(), d.exercises()));
        var task = permission(owner, create(owner), Trust.TRUSTED);
        respond(call("plan_copy", new AgentTools.VersionedId(plan.id(), plan.version())), answer());
        task = turn(owner, task, "复制我的计划");
        assertEquals("SUCCEEDED", latest(owner, task).state());
        assertEquals(2, training.plans(owner).size());
        respond(call("workout_start", new AgentTools.VersionedId(plan.id(), plan.version())), answer());
        task = turn(owner, task, "开始训练");
        assertEquals("SUCCEEDED", latest(owner, task).state());
        var w = training.current(owner);
        var set = w.exercises().getFirst().sets().getFirst().id();
        respond(call("workout_command", new AgentTools.WorkoutWrite(w.id(), w.version(), Action.START_SET, set, null, null, null, null, null, null, null)), answer());
        task = turn(owner, task, "开始第一组");
        assertEquals("SUCCEEDED", latest(owner, task).state());
        w = training.current(owner);
        respond(call("workout_command", new AgentTools.WorkoutWrite(w.id(), w.version(), Action.COMPLETE_SET, set, null, new Values(8, null, null, null), null, null, null, Map.of("reps", new Fact("8", "做了8次")), null)), answer());
        task = turn(owner, task, "这组做了8次");
        assertEquals("SUCCEEDED", latest(owner, task).state());
        assertEquals(8, training.current(owner).exercises().getFirst().sets().getFirst().actual().reps());
        profiles.patch(owner, Map.of("weightKg", new java.math.BigDecimal("75.00")), validator, jsonMapper);
        respond(call("profile_update", new AgentTools.ProfileChange(AgentTools.ProfileField.weightKg, "74", "体重74")), answer());
        task = turn(owner, task, "体重74，请保存");
        assertEquals("SUCCEEDED", latest(owner, task).state());
    }

    @Test
    void multipleCallsStayOrderedAndRoundLimitsPreventUnboundedModelLoops() {
        UUID owner = user();
        var read = call("profile_get", Map.of()).toolCalls().getFirst();
        var write = call("profile_update", new AgentTools.ProfileChange(AgentTools.ProfileField.weightKg, "76", "体重76")).toolCalls().getFirst();
        respond(new AiUpstream.AgentCompletion("", List.of(read, write), 2L, 2L), answer());
        var waiting = turn(owner, create(owner), "体重76，请保存");
        assertEquals(2, agent.list(owner, waiting.id()).size());
        assertNull(profiles.trainingProfile(owner).weightKg());
        var pending = agent.list(owner, waiting.id()).stream().filter(t -> t.state().equals("WAITING")).findFirst().orElseThrow();
        decide(owner, waiting, pending, true);
        assertNotNull(profiles.trainingProfile(owner).weightKg());
        doAnswer(invocation -> call("profile_get", Map.of())).when(upstream).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        var loop = turn(owner, create(owner), "查询资料");
        assertEquals("AI_AGENT_LIMIT", loop.errorCode());
        assertEquals(32, agent.list(owner, loop.id()).size());
    }

    @Test
    void longerBusinessFlowCanReadThirtyToolsThenConfirmAfterThreeMinutesOfActiveWork() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var count = new java.util.concurrent.atomic.AtomicInteger();
        doAnswer(invocation -> {
            if (count.incrementAndGet() > 10)
                return call("profile_update", new AgentTools.ProfileChange(AgentTools.ProfileField.weightKg, "76", "体重76"));
            return new AiUpstream.AgentCompletion("", java.util.stream.IntStream.range(0, 3).mapToObj(i -> call("profile_get", Map.of()).toolCalls().getFirst()).toList(), 2L, 2L);
        }).when(upstream).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        var input = new TurnInput(UUID.randomUUID(), task.version(), "体重76，请保存");
        var queued = tasks.submit(owner, task.id(), input);
        assertTrue(planning.get(owner, queued.id()).processingUntil().isAfter(Instant.now().plusSeconds(600)));
        runner.run(owner, task.id(), input.operationId(), input.message());
        var waiting = tasks.get(owner, task.id());
        assertEquals("WAITING", waiting.displayState());
        assertEquals(31, agent.list(owner, task.id()).size());
        spentBudget(input.operationId(), 11, 180000);
        respond(answer());
        var done = chatDecision(owner, waiting, "同意当前方案", Consent.ACCEPT);
        assertEquals("ANSWERED", done.displayState());
        assertEquals("SUCCEEDED", latest(owner, done).state());
        assertEquals(0, profiles.trainingProfile(owner).weightKg().compareTo(new java.math.BigDecimal("76")));
    }

    @Test
    void toolBudgetKeepsTheWholeRoundVisibleAndStillStopsAnUnboundedBatch() {
        UUID owner = user();
        respond(new AiUpstream.AgentCompletion("", java.util.stream.IntStream.range(0, 128).mapToObj(i -> call("profile_get", Map.of()).toolCalls().getFirst()).toList(), 2L, 2L));
        var limited = turn(owner, create(owner), "读取资料");
        assertEquals("AI_AGENT_LIMIT", limited.errorCode());
        assertEquals(128, agent.list(owner, limited.id()).size());
        assertTrue(agent.list(owner, limited.id()).stream().allMatch(t -> t.state().equals("SUCCEEDED")));
        verify(upstream).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
    }

    @Test
    void cumulativeActiveBudgetStillStopsAtTenMinutesBeforeAnotherModelRequest() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var input = new TurnInput(UUID.randomUUID(), task.version(), "读取资料");
        tasks.submit(owner, task.id(), input);
        spentBudget(input.operationId(), 0, 600000);
        runner.run(owner, task.id(), input.operationId(), input.message());
        assertEquals("AI_AGENT_LIMIT", tasks.get(owner, task.id()).errorCode());
        verify(upstream, never()).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
    }

    @Test
    void actualValuesCannotBeInventedEvenInTrustedMode() {
        UUID owner = user();
        var w = workout(owner, exercise(owner).id());
        var set = w.exercises().getFirst().sets().getFirst().id();
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.START_SET, set, null, null, null, null, null));
        var input = new AgentTools.WorkoutWrite(w.id(), w.version(), Action.COMPLETE_SET, set, null, new Values(8, null, null, null), null, null, null, Map.of(), null);
        respond(call("workout_command", input), answer());
        var task = turn(owner, permission(owner, create(owner), Trust.TRUSTED), "完成这一组");
        assertEquals("FAILED", latest(owner, task).state());
        assertEquals(SetStatus.RUNNING, training.session(owner, w.id()).exercises().getFirst().sets().getFirst().status());
    }

    @Test
    void cancellationAndDeletionPreventLateModelResultsFromRecreatingTasks() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        when(upstream.agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any())).thenAnswer(call -> {
            entered.countDown();
            assertTrue(release.await(10, TimeUnit.SECONDS));
            return answer();
        });
        var turn = new TurnInput(UUID.randomUUID(), task.version(), "帮我查询");
        var queued = tasks.submit(owner, task.id(), turn);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var running = executor.submit(() -> runner.run(owner, task.id(), turn.operationId(), turn.message()));
            assertTrue(entered.await(10, TimeUnit.SECONDS));
            tasks.delete(owner, task.id(), new TaskModels.Delete(UUID.randomUUID(), queued.version(), false));
            release.countDown();
            running.get(10, TimeUnit.SECONDS);
        } finally {
            release.countDown();
        }
        assertThrows(ApiProblem.class, () -> tasks.get(owner, task.id()));
    }

    @Test
    void expiredExecutionRequiresExplicitRetryWithoutAutomaticModelCalls() throws Exception {
        UUID owner = user();
        var task = create(owner);
        var turn = new TurnInput(UUID.randomUUID(), task.version(), "查询计划");
        tasks.submit(owner, task.id(), turn);
        try (var c = dataSource.getConnection(); var update = c.prepareStatement("update ai_task set processing_until=? where id=?")) {
            update.setObject(1, java.sql.Timestamp.from(Instant.now().minusSeconds(1)));
            update.setObject(2, task.id());
            update.executeUpdate();
        }
        runner.recover();
        var failed = tasks.get(owner, task.id());
        assertEquals("FAILED", failed.displayState());
        verify(upstream, never()).agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        respond(answer());
        agent.resume(owner, failed.id(), new PlanningModels.Mutation(UUID.randomUUID(), failed.version()));
        var queued = tasks.get(owner, failed.id());
        runner.run(owner, task.id(), queued.operationId(), "");
        assertFalse(tasks.get(owner, task.id()).processing());
    }

    @Test
    void multipleTasksAreIndependentAndHistoryIsOwnerScopedAndKeptLongTerm() throws Exception {
        UUID owner = user(), other = user();
        var a = create(owner);
        var b = create(owner);
        assertNotEquals(a.id(), b.id());
        assertEquals(2, tasks.list(owner, "OPEN", 0).totalElements());
        assertEquals(404, assertThrows(ApiProblem.class, () -> tasks.get(other, a.id())).status);
        assertThrows(ApiProblem.class, () -> tasks.entries(other, a.id(), 0));
        try (var c = dataSource.getConnection(); var update = c.prepareStatement("update ai_task set updated_at=? where id=?")) {
            update.setObject(1, java.sql.Timestamp.from(Instant.now().minus(Duration.ofDays(120))));
            update.setObject(2, a.id());
            update.executeUpdate();
        }
        planning.cleanup();
        assertEquals(a.id(), tasks.get(owner, a.id()).id());
        verifyNoInteractions(upstream);
    }


    @Test
    void workoutAdjustmentPreservesCompletedSetsAndTemplateAndAppliesOnce() {
        UUID owner = user();
        var e = exercise(owner);
        var w = workout(owner, e.id());
        UUID first = w.exercises().getFirst().sets().getFirst().id();
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.START_SET, first, null, null, null, null, null));
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.COMPLETE_SET, first, null, new Values(7, null, null, null), null, null, null));
        var proposal = adjustment(w);
        var preview = training.previewAdjustment(owner, w.id(), proposal);
        assertEquals(3, preview.before().exercises().getFirst().sets().size());
        assertEquals(2, preview.after().exercises().getFirst().sets().size());
        UUID operation = UUID.randomUUID();
        var applied = training.applyAdjustment(owner, w.id(), operation, Instant.now(), proposal);
        assertEquals(applied.version(), training.applyAdjustment(owner, w.id(), operation, Instant.now(), proposal).version());
        assertEquals(7, applied.exercises().getFirst().sets().getFirst().actual().reps());
        assertEquals(6, applied.exercises().getFirst().sets().get(1).target().reps());
        assertEquals(3, training.plan(owner, w.planId()).exercises().getFirst().sets().size());
        assertEquals(409, assertThrows(ApiProblem.class, () -> training.applyAdjustment(owner, applied.id(), UUID.randomUUID(), Instant.now(), proposal)).status);
    }


    @Test
    void invalidAdjustmentRollsBackAndFinishedWorkoutCannotBeModified() {
        UUID owner = user();
        var e = exercise(owner);
        var w = workout(owner, e.id());
        UUID first = w.exercises().getFirst().sets().getFirst().id();
        w = training.command(owner, w.id(), new Command(UUID.randomUUID(), Instant.now(), w.version(), Action.START_SET, first, null, null, null, null, null));
        var item = w.exercises().getFirst();
        var remaining = item.sets().subList(1, 3).stream().map(s -> new AdjustedSet(s.id(), new Target(s.target(), s.restSeconds()))).toList();
        var bad = new Adjustment(w.version(), List.of(new AdjustedItem(item.id(), e.id(), item.recordType(), 60, "", remaining)));
        UUID id = w.id();
        long version = w.version();
        assertThrows(ApiProblem.class, () -> training.applyAdjustment(owner, id, UUID.randomUUID(), Instant.now(), bad));
        assertEquals(version, training.session(owner, id).version());
        assertEquals(3, training.session(owner, id).exercises().getFirst().sets().size());
        var finished = training.command(owner, id, new Command(UUID.randomUUID(), Instant.now(), version, Action.END_EARLY, null, null, null, null, null, null));
        assertThrows(ApiProblem.class, () -> tasks.create(owner, new Create(UUID.randomUUID(), 0, TaskType.WORKOUT_ADJUSTMENT, finished.id(), null, null)));
    }


    @Test
    void v23UpgradePreservesTaskAndOperationIdsAndOnlyImportsExistingSnapshots() throws Exception {
        String schema = "jio_migration_" + UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("23").load().migrate();
        UUID user = UUID.randomUUID(), task = UUID.randomUUID(), operation = UUID.randomUUID();
        try (var c = dataSource.getConnection(); var sql = c.createStatement()) {
            String original = c.getSchema();
            try {
                c.setSchema(schema);
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values('" + user + "','owner','owner','hash',now())");
                sql.executeUpdate("insert into ai_plan_session(id,user_id,preview,created_at,updated_at) values('" + task + "','" + user + "','{\"name\":\"保留原方案\",\"exercises\":[]}',now(),now())");
                sql.executeUpdate("insert into ai_plan_operation(id,user_id,session_id,kind,request_hash,status,message,response,created_at,completed_at) values('" + operation + "','" + user + "','" + task + "','TURN',repeat('a',64),1,'原始需求','{\"questions\":[],\"draft\":null,\"rationale\":\"原始答复\"}',now(),now())");
                var flyway = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load();
                flyway.migrate();
                flyway.migrate();
                flyway.validate();
                try (var rows = sql.executeQuery("select id,current_artifact_id,last_turn_operation_id from ai_task")) {
                    assertTrue(rows.next());
                    assertEquals(task, rows.getObject(1));
                    assertEquals(task, rows.getObject(2));
                    assertEquals(operation, rows.getObject(3));
                }
                try (var rows = sql.executeQuery("select count(*) from ai_artifact_revision")) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from ai_task_entry")) {
                    assertTrue(rows.next());
                    assertEquals(2, rows.getInt(1));
                }
                sql.executeUpdate("insert into ai_task(id,user_id,created_at,updated_at) values(gen_random_uuid(),'" + user + "',now(),now())");
                sql.executeUpdate("delete from ai_task where id='" + task + "'");
            } finally {
                c.setSchema(original);
                sql.execute("drop schema " + schema + " cascade");
            }
        }
    }

    @Test
    void weeklyPlanApplyRequiresSkillAndCreatesTemplatesAndScheduleAtomically() throws Exception {
        UUID owner = user();
        var ex = exercise(owner);
        var weightedEx = exercises.save(owner, null, new Input("杠铃卧推", null, List.of(), List.of(Muscle.CHEST),
            List.of(), List.of(Equipment.BARBELL), Category.STRENGTH, RecordType.WEIGHT_REPS, "胸推教学", "", "", null));
        var existingDraft = draft(ex.id(), 2);
        var existingPlan = training.createPlan(owner, new PlanInput(UUID.randomUUID(), Instant.now(), 0,
            "已有下肢", "", existingDraft.exercises()));

        var newPlanItem = new PlanItemInput(weightedEx.id(), RecordType.WEIGHT_REPS, 90, "",
            List.of(new Target(new Values(8, new java.math.BigDecimal("60"), null, null), null)));
        var conditions = new Assessment(
            Map.of("goal", new Fact("增肌", "每周4练增肌"), "limitations", new Fact("无", "没有限制"), "equipment", new Fact("健身房", "健身房训练")),
            List.of(), List.of(Muscle.CHEST), List.of(Equipment.BARBELL), List.of());
        var loadPolicies = List.of(Map.of("exerciseIndex", 0, "mode", "USER_PROVIDED", "evidence", "上肢推60kg"));
        var newPlans = List.of(Map.of(
            "key", "upper",
            "draft", new TrainingPlanning.Draft("上肢推", "胸肩三头", List.of(newPlanItem)),
            "loadPolicies", loadPolicies));
        var days = List.of(
            Map.of("dayOfWeek", 1, "dayType", "TRAINING", "planKey", "upper", "label", "推日"),
            Map.of("dayOfWeek", 2, "dayType", "TRAINING", "existingPlanId", existingPlan.id(), "label", "腿日"),
            Map.of("dayOfWeek", 3, "dayType", "REST", "label", "恢复"),
            Map.of("dayOfWeek", 4, "dayType", "TRAINING", "planKey", "upper", "label", "推日2"),
            Map.of("dayOfWeek", 5, "dayType", "TRAINING", "existingPlanId", existingPlan.id(), "label", "腿日2"),
            Map.of("dayOfWeek", 6, "dayType", "REST", "label", "散步"),
            Map.of("dayOfWeek", 7, "dayType", "REST", "label", "休息"));
        var args = new LinkedHashMap<String, Object>();
        args.put("scheduleVersion", 0);
        args.put("name", "上下肢四练周计划");
        args.put("notes", "练二休一");
        args.put("newPlans", newPlans);
        args.put("days", days);
        args.put("conditions", conditions);

        // Without loading skills first, weekly_plan_apply fails with AI_SKILL_REQUIRED.
        doReturn(call("weekly_plan_apply", args), answer()).when(upstream)
            .agentStream(anyString(), anyString(), anyString(), anyList(), anyList(), anyLong(), any());
        var rejectedTask = turn(owner, create(owner), "每周4练增肌，上肢推60kg，健身房训练，没有限制");
        assertTrue(storedResult(latest(owner, rejectedTask).id()).contains("AI_SKILL_REQUIRED"));

        // With skills loaded, enters WAITING with structured WeeklyPlanPreview.
        respond(call("weekly_plan_apply", args), answer());
        var waiting = turn(owner, create(owner), "每周4练增肌，上肢推60kg，健身房训练，没有限制");
        var tool = latest(owner, waiting);
        assertEquals("WAITING", tool.state());
        var preview = jsonMapper.valueToTree(tool.preview()).path("after");
        assertEquals(4, preview.path("plannedTrainingDays").asInt());
        assertEquals(1, preview.path("newPlanCount").asInt());
        assertEquals(1, preview.path("reusedPlanCount").asInt());
        assertTrue(preview.path("weeklyMuscleSets").size() > 0);
        assertEquals(1, training.plans(owner).size());

        // Approving executes atomically: creates 1 new plan and saves 7-day schedule.
        var done = decide(owner, waiting, tool, true);
        assertEquals("SUCCEEDED", latest(owner, done).state());
        assertEquals(2, training.plans(owner).size());
        var schedule = training.weeklySchedule(owner, "UTC");
        assertTrue(schedule.exists());
        assertEquals(1L, schedule.version());
        assertEquals(4, schedule.plannedTrainingDays());
        assertEquals(existingPlan.id(), schedule.days().get(1).planId());
        assertEquals(schedule.days().get(0).planId(), schedule.days().get(3).planId());
    }

    @Test
    void weeklyPlanApplyRespectsCapacityLimitAndScheduleGuardConflicts() throws Exception {
        UUID owner = user();
        var ex = exercise(owner);
        var d = draft(ex.id(), 1);
        List<Plan> seeded = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            seeded.add(training.createPlan(owner, new PlanInput(UUID.randomUUID(), Instant.now(), 0, "计划" + i, "", d.exercises())));
        }
        var conditions = new Assessment(
            Map.of("goal", new Fact("增肌", "增肌"), "limitations", new Fact("无", "无")),
            List.of(), List.of(), List.of(), List.of());
        var newPlanItem = new PlanItemInput(ex.id(), RecordType.WEIGHT_REPS, 90, "",
            List.of(new Target(new Values(8, null, null, null), null)));
        var args = new LinkedHashMap<String, Object>();
        args.put("scheduleVersion", 0);
        args.put("name", "超限周计划");
        args.put("notes", "");
        args.put("newPlans", List.of(Map.of("key", "p1", "draft", new TrainingPlanning.Draft("第11份", "", List.of(newPlanItem)))));
        args.put("days", List.of(
            Map.of("dayOfWeek", 1, "dayType", "TRAINING", "planKey", "p1"),
            Map.of("dayOfWeek", 2, "dayType", "REST"),
            Map.of("dayOfWeek", 3, "dayType", "REST"),
            Map.of("dayOfWeek", 4, "dayType", "REST"),
            Map.of("dayOfWeek", 5, "dayType", "REST"),
            Map.of("dayOfWeek", 6, "dayType", "REST"),
            Map.of("dayOfWeek", 7, "dayType", "REST")));
        args.put("conditions", conditions);

        respond(call("weekly_plan_apply", args), answer());
        var capTask = turn(owner, create(owner), "增肌，没有限制");
        assertEquals("FAILED", latest(owner, capTask).state());
        assertTrue(storedResult(latest(owner, capTask).id()).contains("AI_PLAN_LIMIT"));
        assertEquals(10, training.plans(owner).size());

        // Lightweight weekly_schedule_update & navigate(WEEKLY_SCHEDULE)
        var scheduleDays = new ArrayList<Map<String, Object>>();
        for (int dow = 1; dow <= 7; dow++) {
            var m = new LinkedHashMap<String, Object>();
            m.put("dayOfWeek", dow);
            if (dow == 1 || dow == 4) {
                m.put("dayType", "TRAINING");
                m.put("planId", seeded.getFirst().id());
                m.put("label", "复用日");
                m.put("notes", "");
            } else {
                m.put("dayType", "REST");
                m.put("planId", null);
                m.put("label", "");
                m.put("notes", "");
            }
            scheduleDays.add(m);
        }
        respond(call("weekly_schedule_update", Map.of("version", 0, "name", "复用双练", "notes", "", "days", scheduleDays)), answer());
        var waiting = turn(owner, create(owner), "把第一份计划排到周一和周四");
        var pending = latest(owner, waiting);
        assertEquals("WAITING", pending.state());

        // External schedule write before user confirms triggers guard conflict without overwriting.
        training.saveWeeklySchedule(owner, new WeeklyScheduleInput(UUID.randomUUID(), Instant.now(), 0, "手动抢先", "",
            scheduleDays.stream().map(m -> new ScheduleDayInput((Integer) m.get("dayOfWeek"),
                ScheduleDayType.valueOf((String) m.get("dayType")), (UUID) m.get("planId"), "", "")).toList()));
        var conflicted = decide(owner, waiting, pending, true);
        var failed = latest(owner, conflicted);
        assertEquals("FAILED", failed.state());
        assertTrue(storedResult(failed.id()).contains("AI_PLANNING_CONFLICT"));
        assertEquals("手动抢先", training.weeklySchedule(owner, "UTC").name());

        // Navigating to WEEKLY_SCHEDULE produces CLIENT destination /training#schedule.
        respond(call("navigate", Map.of("page", "WEEKLY_SCHEDULE")));
        var navTask = turn(owner, create(owner), "打开周课表");
        assertEquals("CLIENT", latest(owner, navTask).state());
        assertEquals("/training#schedule", jsonMapper.valueToTree(latest(owner, navTask).preview()).path("destination").asString());
    }

    @Test
    void englishWorkoutPlanWithChineseProfileCanonicalizesAndHydratesWithoutRepairLoop() {
        UUID owner = user();
        identity.language(owner, "en-US");
        profiles.patch(owner, Map.of("trainingGoal", "减脂训练", "trainingExperience", "SOME", "trainingLocation", "健身房"), validator, jsonMapper);
        var cableCrunch = exercises.save(owner, null, new Input("Cable Crunch", "Cable Crunch", List.of(), List.of(Muscle.CORE), List.of(), List.of(Equipment.CABLE),
            Category.STRENGTH, RecordType.WEIGHT_REPS, "Instruction", "", "", null));
        var items = List.of(new PlanItemInput(cableCrunch.id(), RecordType.WEIGHT_REPS, 90, "",
            List.of(new Target(new Values(12, null, null, null), null))));
        var conditions = new Assessment(Map.of(
            "goal", new Fact("One-day abdominal workout within fat-loss goal", "个人资料·主要目标：减脂训练"),
            "experience", new Fact("Some training experience", "个人资料·训练经验：有一定训练经验"),
            "equipment", new Fact("Gym setting", "个人资料·常用训练场景：健身房"),
            "limitations", new Fact("None reported", "No limitations")
        ), List.of(), List.of(Muscle.CORE), List.of(Equipment.CABLE), List.of("Cable Crunch"));
        var ask = call("ask_user", Map.of("questions", List.of(Map.of("id", "limitations", "text", "Any limitations?", "options", List.of("No limitations", "Lower back pain")))));
        respond(ask);
        var task = turn(owner, create(owner), "Create a one-day abdominal workout plan based on my fitness level and available equipment");
        assertEquals("WAITING", task.displayState());

        respond(call("plan_create", new AgentTools.PlanWrite(null, 0, new TrainingPlanning.Draft("Abdominal Plan", "", items), conditions)), answer());
        var waiting = turn(owner, task, "No limitations");
        var tool = latest(owner, waiting);
        assertEquals("WAITING", tool.state());
        var preview = jsonMapper.valueToTree(tool.preview());
        assertTrue(preview.path("after").path("exercises").get(0).path("notes").asString().contains("Self-select load during workout."));
        var done = decide(owner, waiting, tool, true);
        assertNotNull(done.savedPlanId());
        assertTrue(training.plan(owner, done.savedPlanId()).exercises().getFirst().notes().contains("Self-select load during workout."));
    }

    @Test
    void englishMemoryPreferenceCreatesPreviewWithoutChineseKeywordFailure() {
        UUID owner = user();
        identity.language(owner, "en-US");
        respond(call("memory_create", Map.of("version", 0, "content", "Always prefers morning workouts", "evidence", "Please remember that I always prefer morning workouts")), answer());
        var waiting = turn(owner, create(owner), "Please remember that I always prefer morning workouts");
        var tool = latest(owner, waiting);
        assertEquals("WAITING", tool.state());
        var done = decide(owner, waiting, tool, true);
        assertEquals("SUCCEEDED", latest(owner, done).state());
        assertEquals(1, memories.list(owner).size());
    }
}
