package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.*;
import io.github.dayz316.ji.ai.internal.service.PlanningModels.*;
import io.github.dayz316.ji.ai.internal.service.PlanningModels.Session;
import io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.identity.internal.service.UserProfileService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import io.github.dayz316.ji.training.internal.service.ExerciseService;
import io.github.dayz316.ji.training.internal.service.TrainingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static io.github.dayz316.ji.training.api.ExerciseModels.*;
import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ActiveProfiles("dev")
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=planning-test-secret", "AI_BUILTIN_MODEL=planning-model",
    "AI_LIMIT_PREMIUM_BUILTIN=20"
})
class AiPlanningTests extends InfrastructureTestSupport {
    private static final String REQUEST = "目标增肌，有训练经验，30分钟，只用哑铃，没有动作限制。重量先留空，我训练时填写。";
    @Autowired
    PlanningService planning;
    @Autowired
    AiService ai;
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
    @MockitoBean
    AiUpstream upstream;

    @BeforeEach
    void prepare() {
        reset(upstream);
    }

    private UUID user() {
        UUID id = identity.createAccount("pl_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12), "planning-password-123").id;
        membership.grant(id, io.github.dayz316.ji.membership.api.MembershipTier.PREMIUM,
            java.time.Instant.now(), null, "测试会员");
        return id;
    }

    private PlanningModels.Mutation mutation(long version) {
        return new PlanningModels.Mutation(UUID.randomUUID(), version);
    }

    private Detail exercise(UUID user, String name) {
        return exercises.save(user, null, new Input(name, null, List.of(), List.of(Muscle.BICEPS), List.of(), List.of(Equipment.DUMBBELL),
            Category.STRENGTH, RecordType.WEIGHT_REPS, "真实教学", "", "", null));
    }

    private Assessment assessment(boolean complete) {
        var facts = new HashMap<String, Fact>();
        if (complete) {
            facts.put("goal", new Fact("增肌", "目标增肌"));
            facts.put("experience", new Fact("有经验", "有训练经验"));
            facts.put("time", new Fact("30分钟", "30分钟"));
            facts.put("equipment", new Fact("哑铃", "只用哑铃"));
            facts.put("limitations", new Fact("无", "没有动作限制"));
            facts.put("load", new Fact("LEAVE_EMPTY", "重量先留空，我训练时填写"));
        }
        return new Assessment(facts, List.of(), List.of(Muscle.BICEPS), List.of(Equipment.DUMBBELL), List.of());
    }

    private TrainingPlanning.Draft draft(UUID exercise) {
        return new TrainingPlanning.Draft("AI 单次训练", "", List.of(new PlanItemInput(exercise, RecordType.WEIGHT_REPS, 60, "",
            List.of(new Target(new Values(8, null, null, null), null)))));
    }

    private AiUpstream.Completion completion(Object content) {
        return new AiUpstream.Completion(jsonMapper.writeValueAsString(content), 10L, 5L);
    }

    private void respond(Assessment assessment, Proposal proposal) {
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(completion(assessment), completion(proposal));
    }

    private Session generated(UUID user, UUID exercise) {
        respond(assessment(true), new Proposal(List.of(), draft(exercise), "依据已确认的哑铃与时间条件"));
        var session = planning.create(user, mutation(0));
        return planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), session.version(), REQUEST));
    }

    @Test
    void missingConditionsAskAtMostThreeQuestionsWithoutGeneratingOrSaving() {
        UUID user = user();
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong())).thenReturn(completion(assessment(false)));
        var session = planning.create(user, mutation(0));
        var input = new TurnInput(UUID.randomUUID(), session.version(), "帮我练练");
        var result = planning.turn(user, session.id(), input);
        assertEquals(3, result.questions().size());
        assertFalse(result.canSave());
        assertNull(result.draft());
        assertEquals(result.version(), planning.turn(user, session.id(), input).version());
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
        assertEquals("AI_PLANNING_NEEDS_ANSWERS", assertThrows(ApiProblem.class, () -> planning.save(user, session.id(), mutation(result.version()))).code);
        assertEquals(3, planning.current(user).questions().size());
    }

    @Test
    void completeConditionsGenerateHydratedDraftAndSaveOnceWithOwnerIsolation() {
        UUID a = user(), b = user();
        var exercise = exercise(a, "个人规划动作");
        var result = generated(a, exercise.id());
        assertTrue(result.canSave());
        assertEquals("个人规划动作", result.draft().exercises().getFirst().name());
        assertEquals("真实教学", result.draft().exercises().getFirst().snapshot().instructions());
        assertEquals(Origin.CUSTOM, result.draft().exercises().getFirst().snapshot().origin());
        assertEquals(404, assertThrows(ApiProblem.class, () -> planning.get(b, result.id())).status);
        var mutation = mutation(result.version());
        var saved = planning.save(a, result.id(), mutation);
        assertEquals(saved.id(), planning.save(a, result.id(), mutation).id());
        assertEquals(1, training.plans(a).size());
        assertNull(planning.current(a));
        assertEquals("SAVED", planning.get(a, result.id()).status());
        assertThrows(ApiProblem.class, () -> planning.save(a, result.id(), mutation(result.version())));
        var usage = ai.usage(a).stream().filter(u -> u.source() == AiModels.Source.BUILTIN).findFirst().orElseThrow();
        assertEquals(2, usage.attempts());
        assertEquals(20L, usage.inputTokens());
    }

    @Test
    void manualEditsPersistAcrossReloadAndVersionConflictsPreserveTheSavedDraft() {
        UUID user = user();
        var e = exercise(user, "可编辑动作");
        var session = generated(user, e.id());
        var changed = new TrainingPlanning.Draft("手动改名", "用户明确输入重量", List.of(new PlanItemInput(e.id(), RecordType.WEIGHT_REPS, 75, "",
            List.of(new Target(new Values(9, new BigDecimal("12.5"), null, null), null)))));
        var input = new DraftInput(UUID.randomUUID(), session.version(), changed);
        var updated = planning.draft(user, session.id(), input);
        assertEquals(updated.version(), planning.draft(user, session.id(), input).version());
        assertEquals("手动改名", planning.get(user, session.id()).draft().name());
        assertEquals(409, assertThrows(ApiProblem.class, () -> planning.draft(user, session.id(), new DraftInput(UUID.randomUUID(), session.version(), changed))).status);
        var saved = planning.save(user, session.id(), mutation(updated.version()));
        assertEquals(0, new BigDecimal("12.5").compareTo(saved.exercises().getFirst().sets().getFirst().values().weight()));
    }

    @Test
    void rejectsForgedIdsTypeChangesAndWithdrawnActions() {
        UUID user = user(), other = user();
        var own = exercise(user, "本人动作");
        var foreign = exercise(other, "他人动作");
        var session = planning.create(user, mutation(0));
        respond(assessment(true), new Proposal(List.of(), draft(foreign.id()), ""));
        assertEquals("AI_RESPONSE_INVALID", assertThrows(ApiProblem.class, () -> planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), session.version(), REQUEST))).code);
        assertNull(planning.get(user, session.id()).draft());
        var current = planning.get(user, session.id());
        var bad = new TrainingPlanning.Draft("错误类型", "", List.of(new PlanItemInput(own.id(), RecordType.DURATION, 60, "",
            List.of(new Target(new Values(null, null, BigDecimal.TEN, null), null)))));
        respond(assessment(true), new Proposal(List.of(), bad, ""));
        assertEquals("TRAINING_TYPE_CHANGED", assertThrows(ApiProblem.class, () -> planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), current.version(), REQUEST))).code);
        var latest = planning.get(user, session.id());
        respond(assessment(true), new Proposal(List.of(), draft(own.id()), ""));
        var ready = planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), latest.version(), REQUEST));
        exercises.status(user, own.id(), Status.ARCHIVED);
        assertEquals("TRAINING_EXERCISE_UNAVAILABLE", assertThrows(ApiProblem.class, () -> planning.save(user, session.id(), mutation(ready.version()))).code);
        assertTrue(training.plans(user).isEmpty());
    }

    @Test
    void unknownLoadAsksPermissionAndInvalidResponsesConsumeQuotaWithoutAutomaticRetry() {
        UUID user = user();
        var e = exercise(user, "负重动作");
        var session = planning.create(user, mutation(0));
        var full = assessment(true);
        var facts = new HashMap<>(full.facts());
        facts.remove("load");
        respond(new Assessment(facts, List.of(), full.muscles(), full.equipment(), List.of()), new Proposal(List.of(), draft(e.id()), ""));
        var result = planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), session.version(), REQUEST));
        assertEquals("load", result.questions().getFirst().id());
        assertFalse(result.canSave());
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong())).thenReturn(new AiUpstream.Completion("not-json", 3L, 1L));
        assertEquals("AI_RESPONSE_INVALID", assertThrows(ApiProblem.class, () -> planning.turn(user, result.id(), new TurnInput(UUID.randomUUID(), result.version(), "重量先留空"))).code);
        verify(upstream, times(3)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
        var usage = ai.usage(user).getFirst();
        assertEquals(3, usage.attempts());
        assertEquals(1, usage.failures());
    }

    @Test
    void contextUsesMinimalProfileAndActualHistoryAndSelectedByok() {
        UUID user = user();
        var e = exercise(user, "上下文动作");
        profiles.save(user, "不能发送的昵称", Gender.MALE, LocalDate.of(1990, 1, 1), new BigDecimal("180"), new BigDecimal("75"), "private@example.com");
        var plan = training.savePlan(user, null, new PlanInput(UUID.randomUUID(), Instant.now(), 0, "历史模板", "", draft(e.id()).exercises()));
        var session = training.start(user, new StartInput(UUID.randomUUID(), Instant.now(), plan.id(), plan.version()));
        var set = session.exercises().getFirst().sets().getFirst().id();
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), Instant.now(), session.version(), Action.START_SET, set, null, null, null, null, null));
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), Instant.now(), session.version(), Action.COMPLETE_SET, set, null, new Values(7, new BigDecimal("15"), null, null), null, null, null));
        training.command(user, session.id(), new Command(UUID.randomUUID(), Instant.now(), session.version(), Action.FINISH, null, null, null, null, null, null));
        var connection = ai.save(user, null, new AiModels.Input("本人模型", "https://example.com/v1", "byok-planner", "secret-byok"));
        ai.select(user, new AiModels.Selection(AiModels.Source.BYOK, connection.id()));
        generated(user, e.id());
        var capture = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(2)).complete(eq("https://example.com/v1"), eq("secret-byok"), eq("byok-planner"), capture.capture(), anyLong());
        var text = capture.getAllValues().getFirst().toString();
        assertTrue(text.contains("heightCm"));
        assertTrue(text.contains("latestActual"));
        assertTrue(text.contains("15"));
        assertFalse(text.contains("private@example.com"));
        assertFalse(text.contains("不能发送的昵称"));
        assertFalse(text.contains("1990-01-01"));
        assertFalse(text.contains("secret-byok"));
        assertEquals(2, ai.usage(user).stream().filter(u -> u.source() == AiModels.Source.BYOK).findFirst().orElseThrow().attempts());
        assertTrue(training.planningHistory(user()).isEmpty());
    }

    @Test
    void planningReadsStoredPreferencesAndStillRequiresThisTurnsTimeAndWeightPermission() {
        UUID user = user();
        var e = exercise(user, "资料规划动作");
        profiles.save(user, "私密昵称", null, null, null, null, "private@example.com", "增肌",
            io.github.dayz316.ji.identity.internal.entity.UserProfile.TrainingExperience.SOME, "健身房", "没有动作限制");
        var stored = new HashMap<>(PlanningRules.profileFacts(profiles.trainingProfile(user)));
        stored.put("time", new Fact("30分钟", "30分钟"));
        stored.put("load", new Fact("LEAVE_EMPTY", "重量先留空"));
        respond(new Assessment(stored, List.of(), List.of(Muscle.BICEPS), List.of(), List.of()),
            new Proposal(List.of(), draft(e.id()), "沿用个人资料和本次时间"));
        var session = planning.create(user, mutation(0));
        var result = planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), session.version(), "30分钟，重量先留空"));
        assertTrue(result.canSave());
        assertTrue(result.questions().isEmpty());
        var capture = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(upstream, times(2)).complete(anyString(), anyString(), anyString(), capture.capture(), anyLong());
        var text = capture.getAllValues().getFirst().toString();
        assertTrue(text.contains("profileConditions"));
        assertTrue(text.contains("健身房"));
        assertFalse(text.contains("私密昵称"));
        assertFalse(text.contains("private@example.com"));
        var other = user();
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(completion(new Assessment(stored, List.of(), List.of(), List.of(), List.of())));
        var otherSession = planning.create(other, mutation(0));
        var missing = planning.turn(other, otherSession.id(), new TurnInput(UUID.randomUUID(), otherSession.version(), "30分钟，重量先留空"));
        assertFalse(missing.canSave());
        assertNull(missing.draft());
    }

    @Test
    void concurrentTurnsDoNotDispatchTwiceAndDiscardRejectsLateResults() throws Exception {
        UUID user = user();
        var e = exercise(user, "并发动作");
        var session = planning.create(user, mutation(0));
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var calls = new AtomicInteger();
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong())).thenAnswer(inv -> {
            if (calls.getAndIncrement() == 0) return completion(assessment(true));
            entered.countDown();
            assertTrue(release.await(10, TimeUnit.SECONDS));
            return completion(new Proposal(List.of(), draft(e.id()), ""));
        });
        var input = new TurnInput(UUID.randomUUID(), session.version(), REQUEST);
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var task = pool.submit(() -> planning.turn(user, session.id(), input));
            assertTrue(entered.await(10, TimeUnit.SECONDS));
            var processing = planning.get(user, session.id());
            assertTrue(processing.processing());
            assertTrue(planning.turn(user, session.id(), input).processing());
            assertEquals(2, calls.get());
            assertEquals(409, assertThrows(ApiProblem.class, () -> planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), processing.version(), REQUEST))).status);
            planning.discard(user, session.id(), mutation(processing.version()));
            release.countDown();
            assertEquals("DISCARDED", task.get(10, TimeUnit.SECONDS).status());
        } finally {
            release.countDown();
        }
        assertNull(planning.current(user));
        assertNull(planning.get(user, session.id()).draft());
    }

    @Test
    void staleProcessingCanBeExplicitlyRetriedButOldResultsCannotSave() throws Exception {
        UUID user = user();
        var session = planning.create(user, mutation(0));
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong())).thenReturn(completion(assessment(false)));
        var result = planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), session.version(), "想练练"));
        try (var connection = dataSource.getConnection(); var update = connection.prepareStatement("update ai_task set processing_operation_id=?,processing_until=? where id=?")) {
            update.setObject(1, UUID.randomUUID());
            update.setObject(2, java.sql.Timestamp.from(Instant.now().minusSeconds(1)));
            update.setObject(3, session.id());
            update.executeUpdate();
        }
        assertFalse(planning.get(user, session.id()).processing());
        var retried = planning.turn(user, session.id(), new TurnInput(UUID.randomUUID(), result.version(), "明确目标是增肌"));
        assertFalse(retried.processing());
        assertFalse(retried.canSave());
    }

    @Test
    void endpointsRequireAuthenticationCsrfAndEnforceOwnership() throws Exception {
        assertEquals(401, get("/api/v1/ai/plan-sessions/current").statusCode());
        UUID user = user(), other = user();
        var session = planning.create(user, mutation(0));
        var cookie = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        var http = HttpClient.newBuilder().cookieHandler(cookie).build();
        String token = identity.issueSession(user, false).accessToken(), base = "http://127.0.0.1:" + port + "/api/v1";
        var body = jsonMapper.writeValueAsString(mutation(0));
        var denied = http.send(HttpRequest.newBuilder(URI.create(base + "/ai/plan-sessions")).header("Authorization", "Bearer " + token)
            .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(403, denied.statusCode());
        var csrf = json(http.send(HttpRequest.newBuilder(URI.create(base + "/auth/csrf")).GET().build(), HttpResponse.BodyHandlers.ofString()));
        var allowed = http.send(HttpRequest.newBuilder(URI.create(base + "/ai/plan-sessions/" + session.id() + "/turns")).header("Authorization", "Bearer " + token)
            .header(csrf.get("headerName").asString(), csrf.get("token").asString()).header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(new TurnInput(UUID.randomUUID(), 0, " ")))).build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(400, allowed.statusCode());
        var foreign = http.send(HttpRequest.newBuilder(URI.create(base + "/ai/plan-sessions/" + session.id())).header("Authorization", "Bearer " + identity.issueSession(other, false).accessToken()).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(404, foreign.statusCode());
        verifyNoInteractions(upstream);
    }

    @Test
    void quotaFailuresAndTimeoutReplayNeverDispatchAgainAndPreserveDraft() {
        UUID user = user();
        var e = exercise(user, "失败保留草稿");
        var ready = generated(user, e.id());
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenThrow(new ApiProblem(504, "AI_UPSTREAM_TIMEOUT", "problem.ai.AI_UPSTREAM_TIMEOUT"));
        var request = new TurnInput(UUID.randomUUID(), ready.version(), "调整一下组数");
        assertEquals(504, assertThrows(ApiProblem.class, () -> planning.turn(user, ready.id(), request)).status);
        assertEquals(504, assertThrows(ApiProblem.class, () -> planning.turn(user, ready.id(), request)).status);
        var failed = planning.get(user, ready.id());
        assertNotNull(failed.draft());
        assertEquals(ready.draft().name(), failed.draft().name());
        assertFalse(failed.canSave());
        verify(upstream, times(3)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
        UUID limited = user();
        var session = planning.create(limited, mutation(0));
        doReturn(completion(assessment(false))).when(upstream).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
        for (int i = 0; i < 20; i++)
            session = planning.turn(limited, session.id(), new TurnInput(UUID.randomUUID(), session.version(), "先确认条件"));
        var exhausted = session;
        assertEquals("AI_QUOTA_EXCEEDED", assertThrows(ApiProblem.class, () -> planning.turn(limited, exhausted.id(), new TurnInput(UUID.randomUUID(), exhausted.version(), "继续"))).code);
        assertEquals(20, ai.usage(limited).getFirst().attempts());
    }

    @Test
    void candidatesCoverBothLibrariesResolveSourceAndRejectOtherOwnersAndUnsupportedEquipment() {
        UUID owner = user(), other = user();
        var mine = exercise(owner, "候选自有动作");
        var foreign = exercise(other, "候选他人动作");
        var pool = exercises.planningCandidates(owner, List.of(Equipment.DUMBBELL), List.of(), List.of(), List.of());
        assertTrue(pool.items().stream().anyMatch(e -> e.id().equals(mine.id())));
        assertTrue(pool.items().stream().anyMatch(e -> e.origin() == Origin.SYSTEM));
        assertTrue(pool.items().stream().noneMatch(e -> e.id().equals(foreign.id())));
        assertTrue(pool.items().size() <= 100);
        assertTrue(exercises.planningCandidates(owner, List.of(Equipment.BODYWEIGHT), List.of(), List.of(mine.name()), List.of()).items().stream().noneMatch(e -> e.id().equals(mine.id())));
        assertEquals(List.of(mine.name()), exercises.planningCandidates(owner, List.of(Equipment.BODYWEIGHT), List.of(), List.of(mine.name()), List.of()).unresolvedNames());
        assertTrue(exercises.planningCandidates(owner, List.of(Equipment.DUMBBELL), List.of(), List.of("个人：" + mine.name()), List.of()).unresolvedNames().isEmpty());
        exercises.status(owner, mine.id(), Status.ARCHIVED);
        assertTrue(exercises.planningCandidates(owner, List.of(), List.of(), List.of(), List.of(mine.id())).items().stream().noneMatch(e -> e.id().equals(mine.id())));
    }

    @Test
    void v21UpgradeAddsOwnerAndActiveSessionConstraintsWithoutChangingExistingPlans() throws Exception {
        String schema = "ai_planning_" + UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("21").load().migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                UUID owner = UUID.randomUUID(), other = UUID.randomUUID(), plan = UUID.randomUUID(), session = UUID.randomUUID();
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values('" + owner + "','owner','owner','hash',now()),('" + other + "','other','other','hash',now())");
                sql.executeUpdate("insert into training_plan(id,user_id,name,created_at,updated_at) values('" + plan + "','" + owner + "','保留的计划',now(),now())");
                var upgraded = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("22").load();
                upgraded.migrate();
                upgraded.migrate();
                upgraded.validate();
                sql.executeUpdate("insert into ai_plan_session(id,user_id,created_at,updated_at) values('" + session + "','" + owner + "',now(),now())");
                assertThrows(java.sql.SQLException.class, () -> sql.executeUpdate("insert into ai_plan_session(id,user_id,created_at,updated_at) values(gen_random_uuid(),'" + owner + "',now(),now())"));
                assertThrows(java.sql.SQLException.class, () -> sql.executeUpdate("insert into ai_plan_operation(id,user_id,session_id,kind,request_hash,created_at) values(gen_random_uuid(),'" + other + "','" + session + "','TURN',repeat('a',64),now())"));
                sql.executeUpdate("update ai_plan_session set status=1,saved_plan_id='" + plan + "' where id='" + session + "'");
                sql.executeUpdate("insert into ai_plan_session(id,user_id,created_at,updated_at) values(gen_random_uuid(),'" + owner + "',now(),now())");
                try (var rows = sql.executeQuery("select name from training_plan where id='" + plan + "'")) {
                    assertTrue(rows.next());
                    assertEquals("保留的计划", rows.getString(1));
                }
                sql.executeUpdate("delete from training_plan where id='" + plan + "'");
                try (var rows = sql.executeQuery("select saved_plan_id from ai_plan_session where id='" + session + "'")) {
                    assertTrue(rows.next());
                    assertNull(rows.getObject(1));
                }
                sql.executeUpdate("insert into user_profile(user_id,height_cm,weight_kg,updated_at) values('" + owner + "',175,65,now())");
                var preferences = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("23").load();
                preferences.migrate();
                preferences.migrate();
                preferences.validate();
                try (var rows = sql.executeQuery("select height_cm,training_goal,training_experience,training_location,training_limitations from user_profile where user_id='" + owner + "'")) {
                    assertTrue(rows.next());
                    assertEquals(175, rows.getInt(1));
                    for (int i = 2; i <= 5; i++) assertNull(rows.getObject(i));
                }
                assertThrows(java.sql.SQLException.class, () -> sql.executeUpdate("update user_profile set training_experience=3 where user_id='" + owner + "'"));
                assertThrows(java.sql.SQLException.class, () -> sql.executeUpdate("update user_profile set training_goal=repeat('字',201) where user_id='" + owner + "'"));
            } finally {
                connection.setSchema(original);
                sql.execute("drop schema " + schema + " cascade");
            }
        }
    }
}
