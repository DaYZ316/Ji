package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.AiUpstream;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.identity.internal.service.UserProfileService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Input;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.Action;
import io.github.dayz316.ji.training.api.TrainingModels.Command;
import io.github.dayz316.ji.training.api.TrainingModels.PlanInput;
import io.github.dayz316.ji.training.api.TrainingModels.PlanItemInput;
import io.github.dayz316.ji.training.api.TrainingModels.Session;
import io.github.dayz316.ji.training.api.TrainingModels.StartInput;
import io.github.dayz316.ji.training.api.TrainingModels.Target;
import io.github.dayz316.ji.training.api.TrainingModels.Values;
import io.github.dayz316.ji.training.internal.service.ExerciseService;
import io.github.dayz316.ji.training.internal.service.TrainingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.annotation.DirtiesContext;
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
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ActiveProfiles("dev")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=inline-test-secret", "AI_BUILTIN_MODEL=inline-model",
    "AI_LIMIT_MEMBER_BUILTIN=100", "AI_LIMIT_PREMIUM_BUILTIN=100",
    "AI_POINTS_FREE_WELCOME=2", "AI_POINTS_FREE_DAILY=1",
    "AI_POINTS_GO_CYCLE=100", "AI_POINTS_PLUS_CYCLE=200"
})
class AiInlineTests extends InfrastructureTestSupport {
    @Autowired
    IdentityService identity;
    @Autowired
    MembershipService membership;
    @Autowired
    UserProfileService profiles;
    @Autowired
    ExerciseService exercises;
    @Autowired
    TrainingService training;
    @Autowired
    DataSource dataSource;
    @Autowired
    io.github.dayz316.ji.ai.internal.service.AiService aiService;
    @MockitoBean
    AiUpstream upstream;

    @BeforeEach
    void prepare() {
        reset(upstream);
    }

    private UUID createUser(MembershipTier tier) {
        UUID id = identity.createAccount("inl_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12),
            "inline-test-password-123").id;
        if (tier != null && tier != MembershipTier.FREE) {
            membership.grant(id, tier, Instant.now(), null, "测试会员");
        }
        return id;
    }

    private Detail createExercise(UUID user, String name, Muscle muscle, Equipment equipment, RecordType recordType) {
        return exercises.save(user, null, new Input(name, null, List.of(), List.of(muscle), List.of(),
            List.of(equipment), Category.STRENGTH, recordType, "动作教学", "", "", null));
    }

    private Session startWorkout(UUID user, Detail exercise, Values targetValues, int setCount, Instant startedAt) {
        var sets = java.util.stream.IntStream.range(0, setCount)
            .mapToObj(i -> new Target(targetValues, 60))
            .toList();
        var plan = training.savePlan(user, null, new PlanInput(UUID.randomUUID(), startedAt.minusSeconds(10), 0,
            "内联测试计划", "", List.of(new PlanItemInput(exercise.id(), exercise.recordType(), 60, "", sets))));
        return training.start(user, new StartInput(UUID.randomUUID(), startedAt, plan.id(), plan.version()));
    }

    private HttpResponse<String> get(UUID user, String path) throws Exception {
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
            .timeout(Duration.ofSeconds(15))
            .GET();
        if (user != null) {
            builder.header("Authorization", "Bearer " + identity.issueSession(user, false).accessToken());
        }
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> post(UUID user, String path, Object body) throws Exception {
        var cookie = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        var http = HttpClient.newBuilder().cookieHandler(cookie).connectTimeout(Duration.ofSeconds(5)).build();
        String base = "http://127.0.0.1:" + port + "/api/v1";
        var csrf = json(http.send(HttpRequest.newBuilder(URI.create(base + "/auth/csrf")).GET().build(),
            HttpResponse.BodyHandlers.ofString()));
        var builder = HttpRequest.newBuilder(URI.create(base + path))
            .timeout(Duration.ofSeconds(15))
            .header(csrf.get("headerName").asString(), csrf.get("token").asString())
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body)));
        if (user != null) {
            String token = identity.issueSession(user, false).accessToken();
            builder.header("Authorization", "Bearer " + token);
        }
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private long aiTaskCountForUser(UUID user) throws Exception {
        try (var connection = dataSource.getConnection();
             var stmt = connection.prepareStatement("select count(*) from ai_task where user_id = ?")) {
            stmt.setObject(1, user);
            try (var rs = stmt.executeQuery()) {
                assertTrue(rs.next());
                return rs.getLong(1);
            }
        }
    }

    @Test
    void unauthenticatedRequestsAreRejectedAndFreeUsersSpendPoints() throws Exception {
        UUID free = createUser(MembershipTier.FREE);
        UUID workoutId = UUID.randomUUID();
        UUID exerciseId = UUID.randomUUID();
        UUID setId = UUID.randomUUID();

        var subBody = Map.of("workoutId", workoutId, "workoutExerciseId", exerciseId);
        var adjBody = Map.of("workoutId", workoutId, "workoutExerciseId", exerciseId, "completedSetId", setId);

        assertEquals(401, post(null, "/ai/inline/exercise-substitutes", subBody).statusCode());
        assertEquals(401, post(null, "/ai/inline/set-adjustment", adjBody).statusCode());

        // Free user is allowed on inline fast endpoints; missing workout returns 404.
        assertEquals(404, post(free, "/ai/inline/exercise-substitutes", subBody).statusCode());
        assertEquals(404, post(free, "/ai/inline/set-adjustment", adjBody).statusCode());

        verifyNoInteractions(upstream);
        assertEquals(0L, aiTaskCountForUser(free));

        // Real workout allows 2 fast inline calls (2 welcome points) before daily check-in, then 429 on the 3rd.
        var chest = createExercise(free, "Free卧推", Muscle.CHEST, Equipment.BARBELL, RecordType.WEIGHT_REPS);
        var alt = createExercise(free, "Free哑铃卧推", Muscle.CHEST, Equipment.DUMBBELL, RecordType.WEIGHT_REPS);
        var session = startWorkout(free, chest, new Values(8, new BigDecimal("60"), null, null), 2,
            Instant.now().minusSeconds(120));
        UUID weId = session.exercises().getFirst().id();
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"options":[{"exerciseId":"%s","suggestedWeight":20,"suggestedReps":10,"reason":"同肌群平替"}]}
                """.formatted(alt.id()), 10L, 10L));
        var req = Map.of("workoutId", session.id(), "workoutExerciseId", weId);
        for (int i = 0; i < 2; i++) {
            assertEquals(200, post(free, "/ai/inline/exercise-substitutes", req).statusCode());
        }
        var limitedBeforeClaim = post(free, "/ai/inline/exercise-substitutes", req);
        assertEquals(429, limitedBeforeClaim.statusCode());
        assertEquals("AI_QUOTA_EXCEEDED", json(limitedBeforeClaim).get("code").asString());

        // Claiming today's daily bonus grants 1 point, enabling one more call before hitting 429 again.
        var claimRes = post(free, "/ai/daily-bonus/claim", Map.of());
        assertEquals(200, claimRes.statusCode(), claimRes.body());
        var claimJson = json(claimRes);
        assertEquals(1L, claimJson.get("grantedPoints").asLong());
        assertFalse(claimJson.get("alreadyClaimed").asBoolean());
        assertTrue(claimJson.get("plan").get("dailyClaimedToday").asBoolean());
        assertFalse(claimJson.get("plan").get("dailyClaimable").asBoolean());

        assertEquals(200, post(free, "/ai/inline/exercise-substitutes", req).statusCode());
        var limited = post(free, "/ai/inline/exercise-substitutes", req);
        assertEquals(429, limited.statusCode());
        assertEquals("AI_QUOTA_EXCEEDED", json(limited).get("code").asString());
    }

    @Test
    void exerciseSubstitutesSupportsGoAndPlusEnrichesCandidatesAndFallsBackWithoutMuscles() throws Exception {
        UUID goUser = createUser(MembershipTier.MEMBER);
        profiles.save(goUser, "不能外泄的昵称", null, null, new BigDecimal("178"), new BigDecimal("72"), "secret@example.com");
        var current = createExercise(goUser, "当前卧推", Muscle.CHEST, Equipment.BARBELL, RecordType.WEIGHT_REPS);
        var alt = createExercise(goUser, "哑铃飞鸟平替", Muscle.CHEST, Equipment.DUMBBELL, RecordType.WEIGHT_REPS);
        var cableBack = createExercise(goUser, "绳索划船兜底", Muscle.BACK, Equipment.CABLE, RecordType.WEIGHT_REPS);

        Instant startedAt = Instant.now().minusSeconds(120);
        var session = startWorkout(goUser, current, new Values(8, new BigDecimal("60"), null, null), 2, startedAt);
        UUID workoutExerciseId = session.exercises().getFirst().id();

        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                ```json
                {"options":[{"exerciseId":"%s","suggestedWeight":20,"suggestedReps":10,"reason":"同肌群哑铃平替"}]}
                ```
                """.formatted(alt.id()), 12L, 8L));

        var response = post(goUser, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", workoutExerciseId,
            "reason", "卧推架被占",
            "availableEquipment", List.of("DUMBBELL")
        ));
        assertEquals(200, response.statusCode(), response.body());
        var body = json(response);
        assertEquals(1, body.get("options").size());
        var opt = body.get("options").get(0);
        assertEquals(alt.id().toString(), opt.get("exerciseId").asString());
        assertEquals("哑铃飞鸟平替", opt.get("name").asString());
        assertEquals("WEIGHT_REPS", opt.get("recordType").asString());
        assertEquals(0, new BigDecimal("20").compareTo(opt.get("suggestedWeight").decimalValue()));
        assertEquals(10, opt.get("suggestedReps").asInt());
        assertEquals("同肌群哑铃平替", opt.get("reason").asString());
        assertEquals("动作教学", opt.get("snapshot").get("instructions").asString());

        var captor = ArgumentCaptor.forClass(List.class);
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), captor.capture(), anyLong());
        String sentPrompt = jsonMapper.writeValueAsString(captor.getValue());
        assertFalse(sentPrompt.contains("secret@example.com"));
        assertFalse(sentPrompt.contains("不能外泄的昵称"));
        assertFalse(sentPrompt.contains("动作教学"));
        assertTrue(sentPrompt.contains(alt.id().toString()));
        var sentMessages = jsonMapper.readTree(sentPrompt);
        var userContext = jsonMapper.readTree(sentMessages.get(1).get("content").asString());
        var sentCandidates = userContext.get("candidates");
        assertTrue(sentCandidates.isArray() && !sentCandidates.isEmpty());
        for (var candidateNode : sentCandidates) {
            assertTrue(candidateNode.has("exerciseId"));
            assertFalse(candidateNode.has("id"));
            assertFalse(candidateNode.has("instructions"));
            assertFalse(current.id().toString().equals(candidateNode.get("exerciseId").asString()));
        }

        // Fallback without muscle filter when primary muscle + equipment yields empty candidates
        UUID plusUser = createUser(MembershipTier.PREMIUM);
        Muscle emptyMuscle = java.util.Arrays.stream(Muscle.values())
            .filter(m -> exercises.planningCandidates(plusUser, List.of(Equipment.TRAP_BAR), List.of(m), List.of(), List.of()).items().isEmpty())
            .findFirst()
            .orElse(null);
        assertNotNull(emptyMuscle, "Expected at least one muscle without TRAP_BAR/BODYWEIGHT system candidates");
        Muscle otherMuscle = emptyMuscle == Muscle.BACK ? Muscle.CHEST : Muscle.BACK;
        var currentEmptyMuscle = createExercise(plusUser, "冷门目标动作", emptyMuscle, Equipment.BARBELL, RecordType.BODYWEIGHT_REPS);
        var plusSession = startWorkout(plusUser, currentEmptyMuscle, new Values(10, null, null, null), 1, startedAt);
        var fallbackCandidate = createExercise(plusUser, "六角杠兜底动作", otherMuscle, Equipment.TRAP_BAR, RecordType.WEIGHT_REPS);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"options":[{"exerciseId":"%s","suggestedWeight":50,"suggestedReps":8,"reason":"器械受限兜底"}]}
                """.formatted(fallbackCandidate.id()), 10L, 6L));

        var fallbackResp = post(plusUser, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", plusSession.id(),
            "workoutExerciseId", plusSession.exercises().getFirst().id(),
            "reason", "只剩六角杠",
            "availableEquipment", List.of("TRAP_BAR")
        ));
        assertEquals(200, fallbackResp.statusCode(), fallbackResp.body());
        assertEquals(fallbackCandidate.id().toString(), json(fallbackResp).get("options").get(0).get("exerciseId").asString());
        assertEquals(0L, aiTaskCountForUser(goUser));
        assertEquals(0L, aiTaskCountForUser(plusUser));
        assertNotNull(cableBack.id());
    }

    @Test
    void exerciseSubstitutesRejectsHallucinatedIdsInvalidJsonAndFinishedWorkouts() throws Exception {
        UUID user = createUser(MembershipTier.MEMBER);
        UUID other = createUser(MembershipTier.MEMBER);
        var current = createExercise(user, "标准深蹲", Muscle.QUADRICEPS, Equipment.BARBELL, RecordType.WEIGHT_REPS);
        var foreign = createExercise(other, "他人私有动作", Muscle.QUADRICEPS, Equipment.BARBELL, RecordType.WEIGHT_REPS);
        Instant t = Instant.now().minusSeconds(120);
        var session = startWorkout(user, current, new Values(8, new BigDecimal("80"), null, null), 1, t);
        UUID itemId = session.exercises().getFirst().id();

        // Hallucinated / foreign exerciseId
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"options":[{"exerciseId":"%s","suggestedWeight":70,"suggestedReps":8,"reason":"伪造ID"}]}
                """.formatted(foreign.id()), 10L, 5L));
        var hallucinated = post(user, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        ));
        assertEquals(502, hallucinated.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(hallucinated).get("code").asString());

        // Unknown field / strict JSON rejection
        var validCandidate = createExercise(user, "高脚杯深蹲", Muscle.QUADRICEPS, Equipment.DUMBBELL, RecordType.WEIGHT_REPS);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"options":[{"exerciseId":"%s","suggestedWeight":20,"suggestedReps":10,"reason":"合法","unexpected":1}]}
                """.formatted(validCandidate.id()), 10L, 5L));
        var unknownField = post(user, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        ));
        assertEquals(502, unknownField.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(unknownField).get("code").asString());

        // Candidate recordType mismatch: BODYWEIGHT_REPS with non-null suggestedWeight -> 502
        var bwCandidate = createExercise(user, "自重保加利亚分腿蹲", Muscle.QUADRICEPS, Equipment.BODYWEIGHT, RecordType.BODYWEIGHT_REPS);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"options":[{"exerciseId":"%s","suggestedWeight":20,"suggestedReps":12,"reason":"自重不应带负重"}]}
                """.formatted(bwCandidate.id()), 10L, 5L));
        var bwSubBad = post(user, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        ));
        assertEquals(502, bwSubBad.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(bwSubBad).get("code").asString());

        // Candidate recordType mismatch: WEIGHT_DURATION with non-null suggestedReps -> 502; null reps -> 200
        var wdCandidate = createExercise(user, "负重靠墙静蹲", Muscle.QUADRICEPS, Equipment.BODYWEIGHT, RecordType.WEIGHT_DURATION);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"options":[{"exerciseId":"%s","suggestedWeight":10,"suggestedReps":12,"reason":"静蹲不应给次数"}]}
                """.formatted(wdCandidate.id()), 10L, 5L));
        var wdSubBad = post(user, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        ));
        assertEquals(502, wdSubBad.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(wdSubBad).get("code").asString());

        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"options":[{"exerciseId":"%s","suggestedWeight":10,"suggestedReps":null,"reason":"负重静蹲平替"}]}
                """.formatted(wdCandidate.id()), 10L, 5L));
        var wdSubOk = post(user, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        ));
        assertEquals(200, wdSubOk.statusCode(), wdSubOk.body());
        assertTrue(json(wdSubOk).get("options").get(0).get("suggestedReps").isNull());

        // Other user ownership -> 404
        assertEquals(404, post(other, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        )).statusCode());

        // Finished workout -> 409
        UUID setId = session.exercises().getFirst().sets().getFirst().id();
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(1), session.version(),
            Action.START_SET, setId, null, null, null, null, null));
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(10),
            session.version(), Action.COMPLETE_SET, setId, null, new Values(8, new BigDecimal("80"), null, null),
            null, null, null));
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(11),
            session.version(), Action.FINISH, null, null, null, null, null, null));

        var finished = post(user, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        ));
        assertEquals(409, finished.statusCode());
        assertEquals("AI_TASK_WORKOUT_FINISHED", json(finished).get("code").asString());
        assertEquals(0L, aiTaskCountForUser(user));
    }

    @Test
    void exerciseSubstitutesFallsBackToLocalCandidatesWhenUpstreamRateLimited() throws Exception {
        UUID user = createUser(MembershipTier.MEMBER);
        var current = createExercise(user, "限流杠铃卧推", Muscle.CHEST, Equipment.BARBELL, RecordType.WEIGHT_REPS);
        var dbAlt = createExercise(user, "限流哑铃卧推", Muscle.CHEST, Equipment.DUMBBELL, RecordType.WEIGHT_REPS);
        var bwAlt = createExercise(user, "限流俯卧撑", Muscle.CHEST, Equipment.BODYWEIGHT, RecordType.BODYWEIGHT_REPS);
        Instant t = Instant.now().minusSeconds(120);
        var session = startWorkout(user, current, new Values(10, new BigDecimal("60"), null, null), 2, t);
        UUID itemId = session.exercises().getFirst().id();

        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenThrow(new ApiProblem(502, "AI_UPSTREAM_RATE_LIMITED", "problem.ai.AI_UPSTREAM_RATE_LIMITED"));

        var response = post(user, "/ai/inline/exercise-substitutes", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId
        ));
        assertEquals(200, response.statusCode(), response.body());
        var options = json(response).get("options");
        assertTrue(options.isArray() && !options.isEmpty() && options.size() <= 3);
        for (var opt : options) {
            String exerciseId = opt.get("exerciseId").asString();
            assertFalse(current.id().toString().equals(exerciseId));
            assertFalse(opt.get("name").asString().isBlank());
            assertFalse(opt.get("reason").asString().isBlank());
            assertTrue(opt.get("snapshot").isObject());
            if ("BODYWEIGHT_REPS".equals(opt.get("recordType").asString())) {
                assertTrue(opt.get("suggestedWeight").isNull());
            }
        }
        assertNotNull(dbAlt.id());
        assertNotNull(bwAlt.id());
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
    }

    @Test
    void setAdjustmentValidatesRecordTypesAndShortCircuitsWhenNoPendingSetsRemain() throws Exception {
        UUID user = createUser(MembershipTier.MEMBER);
        var weighted = createExercise(user, "杠铃卧推", Muscle.CHEST, Equipment.BARBELL, RecordType.WEIGHT_REPS);
        Instant t = Instant.now().minusSeconds(120);
        var session = startWorkout(user, weighted, new Values(8, new BigDecimal("80"), null, null), 2, t);
        UUID itemId = session.exercises().getFirst().id();
        UUID set1 = session.exercises().getFirst().sets().get(0).id();
        UUID set2 = session.exercises().getFirst().sets().get(1).id();

        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(1), session.version(),
            Action.START_SET, set1, null, null, null, null, null));
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(10),
            session.version(), Action.COMPLETE_SET, set1, null, new Values(5, new BigDecimal("80"), null, null),
            null, null, null));

        // Valid WEIGHT_REPS adjustment
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"applicable":true,"suggestedWeight":75,"suggestedReps":8,"suggestedRestSeconds":90,"reason":"次数偏低，降重保质量"}
                """, 10L, 6L));
        var ok = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId,
            "completedSetId", set1
        ));
        assertEquals(200, ok.statusCode(), ok.body());
        var okJson = json(ok);
        assertTrue(okJson.get("applicable").asBoolean());
        assertEquals(0, new BigDecimal("75").compareTo(okJson.get("suggestedWeight").decimalValue()));
        assertEquals(8, okJson.get("suggestedReps").asInt());
        assertEquals(90, okJson.get("suggestedRestSeconds").asInt());
        assertEquals("次数偏低，降重保质量", okJson.get("reason").asString());

        // Incompatible WEIGHT_REPS (missing suggestedWeight when applicable=true) -> 502
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"applicable":true,"suggestedWeight":null,"suggestedReps":8,"suggestedRestSeconds":90,"reason":"缺重量"}
                """, 10L, 6L));
        var missingWeight = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId,
            "completedSetId", set1
        ));
        assertEquals(502, missingWeight.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(missingWeight).get("code").asString());

        // Complete remaining pending set -> short-circuit without calling upstream
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(20),
            session.version(), Action.START_SET, set2, null, null, null, null, null));
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(30),
            session.version(), Action.COMPLETE_SET, set2, null, new Values(8, new BigDecimal("75"), null, null),
            null, null, null));

        verify(upstream, times(2)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());
        reset(upstream);

        var noPending = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId,
            "completedSetId", set2
        ));
        assertEquals(200, noPending.statusCode(), noPending.body());
        var noPendingJson = json(noPending);
        assertFalse(noPendingJson.get("applicable").asBoolean());
        assertTrue(noPendingJson.get("suggestedWeight").isNull());
        assertTrue(noPendingJson.get("suggestedReps").isNull());
        assertTrue(noPendingJson.get("suggestedRestSeconds").isNull());
        assertEquals("", noPendingJson.get("reason").asString());
        verifyNoInteractions(upstream);

        // Finish first workout so we can test BODYWEIGHT_REPS and DURATION
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(35),
            session.version(), Action.FINISH, null, null, null, null, null, null));
        assertEquals(409, post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId,
            "completedSetId", set2
        )).statusCode());

        // BODYWEIGHT_REPS must reject non-null suggestedWeight
        var bw = createExercise(user, "标准俯卧撑", Muscle.CHEST, Equipment.BODYWEIGHT, RecordType.BODYWEIGHT_REPS);
        var bwSession = startWorkout(user, bw, new Values(12, null, null, null), 2, t.plusSeconds(36));
        UUID bwItem = bwSession.exercises().getFirst().id();
        UUID bwSet1 = bwSession.exercises().getFirst().sets().getFirst().id();
        bwSession = training.command(user, bwSession.id(), new Command(UUID.randomUUID(), t.plusSeconds(40),
            bwSession.version(), Action.START_SET, bwSet1, null, null, null, null, null));
        bwSession = training.command(user, bwSession.id(), new Command(UUID.randomUUID(), t.plusSeconds(50),
            bwSession.version(), Action.COMPLETE_SET, bwSet1, null, new Values(8, null, null, null),
            null, null, null));

        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"applicable":true,"suggestedWeight":20,"suggestedReps":10,"suggestedRestSeconds":60,"reason":"非法负重"}
                """, 10L, 6L));
        var bwBad = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", bwSession.id(),
            "workoutExerciseId", bwItem,
            "completedSetId", bwSet1
        ));
        assertEquals(502, bwBad.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(bwBad).get("code").asString());

        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"applicable":true,"suggestedWeight":null,"suggestedReps":10,"suggestedRestSeconds":90,"reason":"下调目标次数"}
                """, 10L, 6L));
        var bwOk = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", bwSession.id(),
            "workoutExerciseId", bwItem,
            "completedSetId", bwSet1
        ));
        assertEquals(200, bwOk.statusCode(), bwOk.body());
        assertTrue(json(bwOk).get("suggestedWeight").isNull());
        assertEquals(10, json(bwOk).get("suggestedReps").asInt());
        assertEquals(0L, aiTaskCountForUser(user));
    }

    @Test
    void durationRecordTypeRejectsWeightOrRepsInSetAdjustment() throws Exception {
        UUID user = createUser(MembershipTier.PREMIUM);
        var plank = createExercise(user, "平板支撑", Muscle.CORE, Equipment.BODYWEIGHT, RecordType.DURATION);
        Instant t = Instant.now().minusSeconds(120);
        var session = startWorkout(user, plank, new Values(null, null, new BigDecimal("60"), null), 2, t);
        UUID itemId = session.exercises().getFirst().id();
        UUID set1 = session.exercises().getFirst().sets().getFirst().id();

        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(1), session.version(),
            Action.START_SET, set1, null, null, null, null, null));
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(30),
            session.version(), Action.COMPLETE_SET, set1, null, new Values(null, null, new BigDecimal("40"), null),
            null, null, null));

        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"applicable":true,"suggestedWeight":null,"suggestedReps":10,"suggestedRestSeconds":60,"reason":"时长不应给次数"}
                """, 10L, 5L));
        var bad = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId,
            "completedSetId", set1
        ));
        assertEquals(502, bad.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(bad).get("code").asString());

        // applicable=true with all adjustment fields null -> 502
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"applicable":true,"suggestedWeight":null,"suggestedReps":null,"suggestedRestSeconds":null,"reason":"无实际建议"}
                """, 10L, 5L));
        var allNull = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId,
            "completedSetId", set1
        ));
        assertEquals(502, allNull.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(allNull).get("code").asString());

        // applicable=true with suggestedRestSeconds only -> 200
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"applicable":true,"suggestedWeight":null,"suggestedReps":null,"suggestedRestSeconds":90,"reason":"延长休息保状态"}
                """, 10L, 5L));
        var restOnly = post(user, "/ai/inline/set-adjustment", Map.of(
            "workoutId", session.id(),
            "workoutExerciseId", itemId,
            "completedSetId", set1
        ));
        assertEquals(200, restOnly.statusCode(), restOnly.body());
        assertEquals(90, json(restOnly).get("suggestedRestSeconds").asInt());
        assertEquals(0L, aiTaskCountForUser(user));
    }

    @Test
    void mealParseRequiresMembershipHandlesTextAndImageAndValidatesInputAndOutput() throws Exception {
        String date = LocalDate.now().toString();
        var validText = new HashMap<String, Object>();
        validText.put("text", "鸡胸肉沙拉配油醋汁");
        validText.put("date", date);
        validText.put("timeZone", "UTC");

        // Unauthenticated -> 401
        assertEquals(401, post(null, "/ai/inline/meal-parse", validText).statusCode());

        // Free user can invoke meal-parse within daily free trials
        UUID free = createUser(MembershipTier.FREE);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"LUNCH","oilLevel":"LIGHT","confidence":"HIGH","title":"轻食鸡胸肉沙拉","description":"一份鸡胸肉蔬菜沙拉约 260g","items":[{"name":"鸡胸肉沙拉","grams":260,"portion":"1 份","calories":320,"protein":34,"carbs":14,"fat":12}],"note":""}
                """, 30L, 20L));
        var freeResp = post(free, "/ai/inline/meal-parse", validText);
        assertEquals(200, freeResp.statusCode(), freeResp.body());
        reset(upstream);

        // Go (MEMBER) input validation before upstream
        UUID goUser = createUser(MembershipTier.MEMBER);
        var emptyReq = Map.of("text", "   ", "date", date, "timeZone", "UTC");
        var emptyResp = post(goUser, "/ai/inline/meal-parse", emptyReq);
        assertEquals(400, emptyResp.statusCode());
        assertEquals("AI_INVALID", json(emptyResp).get("code").asString());

        var badMimeReq = Map.of(
            "text", "",
            "imageDataUrl", "data:image/svg+xml;base64," + Base64.getEncoder().encodeToString("<svg/>".getBytes()),
            "date", date,
            "timeZone", "UTC"
        );
        var badMimeResp = post(goUser, "/ai/inline/meal-parse", badMimeReq);
        assertEquals(400, badMimeResp.statusCode());
        assertEquals("AI_IMAGE_INVALID", json(badMimeResp).get("code").asString());

        var badMagicReq = Map.of(
            "text", "",
            "imageDataUrl", "data:image/png;base64,bm90cG5n",
            "date", date,
            "timeZone", "UTC"
        );
        var badMagicResp = post(goUser, "/ai/inline/meal-parse", badMagicReq);
        assertEquals(400, badMagicResp.statusCode());
        assertEquals("AI_IMAGE_INVALID", json(badMagicResp).get("code").asString());
        verifyNoInteractions(upstream);

        // Text-only meal parse -> 200 with daily context, description and zero ai_task rows
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"LUNCH","oilLevel":"LIGHT","confidence":"HIGH","title":"轻食鸡胸肉沙拉","description":"一份鸡胸肉蔬菜沙拉约 260g，搭配少量油醋汁","items":[{"name":"鸡胸肉沙拉","grams":260,"portion":"1 份","calories":320,"protein":34,"carbs":14,"fat":12}],"note":"酱汁按少油估算"}
                """, 40L, 28L));
        var textResp = post(goUser, "/ai/inline/meal-parse", validText);
        assertEquals(200, textResp.statusCode(), textResp.body());
        var parsed = json(textResp);
        assertEquals("轻食鸡胸肉沙拉", parsed.get("title").asString());
        assertEquals("一份鸡胸肉蔬菜沙拉约 260g，搭配少量油醋汁", parsed.get("description").asString());
        assertEquals("LUNCH", parsed.get("mealType").asString());
        assertEquals("LIGHT", parsed.get("oilLevel").asString());
        assertEquals(1, parsed.get("items").size());

        var captor = ArgumentCaptor.forClass(List.class);
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), captor.capture(), anyLong());
        @SuppressWarnings("unchecked")
        var sentMessages = (List<AiUpstream.Message>) captor.getValue();
        String sentUserContent = sentMessages.stream()
            .filter(message -> "user".equals(message.role()))
            .findFirst()
            .orElseThrow()
            .content();
        assertTrue(sentUserContent.contains("\"today\""));
        assertTrue(sentUserContent.contains("鸡胸肉沙拉配油醋汁"));

        // Valid PNG image + text without explicit description -> fallback description is synthesized
        reset(upstream);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"DINNER","oilLevel":"NORMAL","confidence":"MEDIUM","title":"牛肉面","items":[{"name":"红烧牛肉面","grams":450,"portion":"1 碗","calories":620,"protein":28,"carbs":72,"fat":22}],"note":""}
                """, 80L, 35L));
        byte[] pngBytes = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x00};
        String pngDataUrl = "data:image/png;base64," + Base64.getEncoder().encodeToString(pngBytes);
        var imageResp = post(goUser, "/ai/inline/meal-parse", Map.of(
            "text", "加了点牛肉",
            "imageDataUrl", pngDataUrl,
            "date", date,
            "timeZone", "UTC"
        ));
        assertEquals(200, imageResp.statusCode(), imageResp.body());
        var imageJson = json(imageResp);
        assertEquals("牛肉面", imageJson.get("title").asString());
        assertTrue(imageJson.get("description").asString().contains("红烧牛肉面"));

        var imageCaptor = ArgumentCaptor.forClass(List.class);
        verify(upstream, times(1)).complete(anyString(), anyString(), anyString(), imageCaptor.capture(), anyLong());
        String sentWithImage = jsonMapper.writeValueAsString(imageCaptor.getValue());
        assertTrue(sentWithImage.contains("\"mediaType\":\"image/png\""));

        // Summed item calories > 20000 -> 502 AI_RESPONSE_INVALID
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"DINNER","oilLevel":"NORMAL","confidence":"LOW","title":"超标餐","items":[{"name":"A","grams":500,"portion":"1 份","calories":12000,"protein":100,"carbs":200,"fat":100},{"name":"B","grams":500,"portion":"1 份","calories":9000,"protein":100,"carbs":200,"fat":100}],"note":""}
                """, 20L, 20L));
        var hugeResp = post(goUser, "/ai/inline/meal-parse", validText);
        assertEquals(502, hugeResp.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(hugeResp).get("code").asString());
        assertEquals(0L, aiTaskCountForUser(goUser));
    }

    @Test
    void mealRefineRequiresMembershipAndStaysStateless() throws Exception {
        String date = LocalDate.now().toString();
        var refineReq = new HashMap<String, Object>();
        refineReq.put("currentTitle", "番茄炒蛋盖饭");
        refineReq.put("currentDescription", "一碗白米饭约 200g，配番茄炒蛋一份");
        refineReq.put("currentMealType", "LUNCH");
        refineReq.put("currentOilLevel", "NORMAL");
        refineReq.put("currentItems", List.of(Map.of(
            "name", "米饭",
            "estimatedGrams", 200,
            "portionLabel", "1 碗",
            "caloriesKcal", 232,
            "proteinG", 5.2,
            "carbsG", 51.6,
            "fatG", 0.6
        )));
        refineReq.put("instruction", "米饭只吃了一半，炒蛋是少油的");
        refineReq.put("history", List.of(Map.of(
            "instruction", "把番茄炒蛋算成正常份量",
            "summary", "保留正常份量估算"
        )));
        refineReq.put("date", date);
        refineReq.put("timeZone", "UTC");

        // Unauthenticated -> 401
        assertEquals(401, post(null, "/ai/inline/meal-refine", refineReq).statusCode());

        // Free user can invoke meal-refine within daily free trials
        UUID free = createUser(MembershipTier.FREE);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"LUNCH","oilLevel":"LIGHT","confidence":"HIGH","title":"番茄炒蛋盖饭","description":"半碗白米饭约 100g","items":[{"name":"米饭","grams":100,"portion":"半碗","calories":116,"protein":2.6,"carbs":25.8,"fat":0.3}],"note":"","changeSummary":"米饭减半"}
                """, 30L, 20L));
        var freeResp = post(free, "/ai/inline/meal-refine", refineReq);
        assertEquals(200, freeResp.statusCode(), freeResp.body());
        reset(upstream);

        // Instruction-guided refinement -> 200 with zero ai_task rows
        UUID goUser = createUser(MembershipTier.MEMBER);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"LUNCH","oilLevel":"LIGHT","confidence":"HIGH","title":"番茄炒蛋盖饭","description":"半碗白米饭约 100g，配清淡少油番茄炒蛋一份","items":[{"name":"米饭","grams":100,"portion":"半碗","calories":116,"protein":2.6,"carbs":25.8,"fat":0.3}],"note":"已按半碗米饭与少油口径重算","changeSummary":"米饭减半并改按少油估算"}
                """, 45L, 30L));
        var refineResp = post(goUser, "/ai/inline/meal-refine", refineReq);
        assertEquals(200, refineResp.statusCode(), refineResp.body());
        var refined = json(refineResp);
        assertEquals("LIGHT", refined.get("oilLevel").asString());
        assertEquals("半碗白米饭约 100g，配清淡少油番茄炒蛋一份", refined.get("description").asString());
        assertEquals("米饭减半并改按少油估算", refined.get("changeSummary").asString());
        assertEquals(116, refined.get("items").get(0).get("caloriesKcal").asInt());
        assertEquals(0L, aiTaskCountForUser(goUser));

        // Direct description edit (no instruction) -> 200
        reset(upstream);
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"LUNCH","oilLevel":"NORMAL","confidence":"MEDIUM","title":"牛肉盖饭","description":"一碗白米饭约 200g，配酱牛肉 120g","items":[{"name":"白米饭","grams":200,"portion":"1 碗","calories":232,"protein":5,"carbs":51,"fat":0.6},{"name":"酱牛肉","grams":120,"portion":"1 份","calories":260,"protein":31,"carbs":4,"fat":13}],"note":"","changeSummary":"按更新后的描述改为牛肉盖饭"}
                """, 40L, 28L));
        var manualDescReq = new HashMap<>(refineReq);
        manualDescReq.put("currentDescription", "一碗白米饭约 200g，配酱牛肉 120g");
        manualDescReq.remove("instruction");
        var manualDescResp = post(goUser, "/ai/inline/meal-refine", manualDescReq);
        assertEquals(200, manualDescResp.statusCode(), manualDescResp.body());
        assertEquals("牛肉盖饭", json(manualDescResp).get("title").asString());
        assertEquals(2, json(manualDescResp).get("items").size());

        // Over-limit calories from upstream -> 502 AI_RESPONSE_INVALID
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"LUNCH","oilLevel":"NORMAL","confidence":"LOW","title":"超标","description":"超标餐食","items":[{"name":"A","grams":500,"portion":"1 份","calories":21000,"protein":100,"carbs":200,"fat":100}],"note":""}
                """, 20L, 20L));
        var overResp = post(goUser, "/ai/inline/meal-refine", manualDescReq);
        assertEquals(502, overResp.statusCode());
        assertEquals("AI_RESPONSE_INVALID", json(overResp).get("code").asString());
        assertEquals(0L, aiTaskCountForUser(goUser));
    }

    @Test
    void programDraftRoutesThroughDeepAgentForFreeDirectAndPlus() throws Exception {
        UUID free = createUser(MembershipTier.FREE);
        UUID direct = createUser(MembershipTier.DIRECT);
        UUID plus = createUser(MembershipTier.PREMIUM);
        Detail freeBench = exercises.save(free, null, new Input(
            "平板卧推", "Flat Bench Press", List.of(), List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.BARBELL), Category.STRENGTH, RecordType.WEIGHT_REPS,
            "控制下放", null, null, null));
        Detail directBench = exercises.save(direct, null, new Input(
            "平板卧推", "Flat Bench Press", List.of(), List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.BARBELL), Category.STRENGTH, RecordType.WEIGHT_REPS,
            "控制下放", null, null, null));
        Detail bench = exercises.save(plus, null, new Input(
            "平板卧推", "Flat Bench Press", List.of(), List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.BARBELL), Category.STRENGTH, RecordType.WEIGHT_REPS,
            "控制下放", null, null, null));

        var req = Map.of(
            "goal", "HYPERTROPHY",
            "daysPerWeek", 2,
            "durationWeeks", 4,
            "deloadFinalWeek", true,
            "focusMuscles", List.of("CHEST"),
            "instruction", "每周两次推练优先胸肌");

        String draftTemplate = """
            {"scheduleName":"上肢推拉四天周计划","notes":"聚焦胸肌容量","rationale":"兼顾力量渐进与末周减载","plans":[{"key":"push-a","name":"推日 A","notes":"主项卧推","exercises":[{"exerciseId":"%s","sets":4,"reps":8,"weight":60,"restSeconds":120,"notes":"控制离心"}]}],"days":[{"dayOfWeek":1,"dayType":"TRAINING","planKey":"push-a","label":"推日 A"},{"dayOfWeek":2,"dayType":"REST","planKey":null,"label":"休息"},{"dayOfWeek":3,"dayType":"REST","planKey":null,"label":"休息"},{"dayOfWeek":4,"dayType":"TRAINING","planKey":"push-a","label":"推日 B"},{"dayOfWeek":5,"dayType":"REST","planKey":null,"label":"休息"},{"dayOfWeek":6,"dayType":"REST","planKey":null,"label":"休息"},{"dayOfWeek":7,"dayType":"REST","planKey":null,"label":"休息"}]}
            """;

        // Direct without a configured BYOK connection falls back cleanly to official emergency credits.
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion(draftTemplate.formatted(directBench.id()), 120L, 90L));
        var directResp = post(direct, "/ai/inline/program-draft", req);
        assertEquals(200, directResp.statusCode(), directResp.body());

        // Free user with welcome/daily points can also run DEEP_AGENT program-draft.
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion(draftTemplate.formatted(freeBench.id()), 120L, 90L));
        var freeResp = post(free, "/ai/inline/program-draft", req);
        assertEquals(200, freeResp.statusCode(), freeResp.body());

        // Plus member gets structured schedule draft + real exercise hydration + 4-week RIR progression curve.
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion(draftTemplate.formatted(bench.id()), 120L, 90L));
        var plusResp = post(plus, "/ai/inline/program-draft", req);
        assertEquals(200, plusResp.statusCode(), plusResp.body());
        var body = json(plusResp);
        assertEquals("上肢推拉四天周计划", body.get("scheduleName").asString());
        assertEquals(4, body.get("durationWeeks").asInt());
        assertEquals(4, body.get("weeks").size());
        assertEquals("DELOAD", body.get("weeks").get(3).get("phase").asString());
        assertEquals(bench.id().toString(), body.get("plans").get(0).get("exercises").get(0).get("exerciseId").asString());
        assertEquals("平板卧推", body.get("plans").get(0).get("exercises").get(0).get("name").asString());
        assertEquals(7, body.get("days").size());
    }

    @Test
    void mealLogsSubmitInBackgroundAndEmitNotificationsAndPersistMeal() throws Exception {
        UUID goUser = createUser(MembershipTier.MEMBER);
        var req = Map.of(
            "text", "一份鸡胸肉沙拉配糙米饭",
            "mealTypeHint", "LUNCH",
            "date", LocalDate.of(2026, 12, 11).toString(),
            "timeZone", "Asia/Shanghai");

        assertEquals(401, post(null, "/ai/inline/meal-logs", req).statusCode());
        assertEquals(401, get(null, "/ai/inline/meal-logs/pending?date=2026-12-11").statusCode());

        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"DINNER","oilLevel":"LIGHT","confidence":"HIGH","title":"鸡胸肉糙米沙拉","description":"鸡胸肉 150g 配糙米饭 150g 和蔬菜沙拉","items":[{"name":"鸡胸肉","grams":150,"portion":"1 份","calories":240,"protein":36,"carbs":0,"fat":8}],"note":"少油健康餐"}
                """, 60L, 40L));

        var acceptedResp = post(goUser, "/ai/inline/meal-logs", req);
        assertEquals(202, acceptedResp.statusCode(), acceptedResp.body());
        var accepted = json(acceptedResp);
        assertEquals("PENDING", accepted.get("status").asString());
        String jobId = accepted.get("jobId").asString();

        long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
        boolean done = false;
        while (System.nanoTime() < deadline) {
            var daily = json(get(goUser, "/nutrition/daily?date=2026-12-11&timeZone=Asia/Shanghai"));
            var pending = json(get(goUser, "/ai/inline/meal-logs/pending?date=2026-12-11"));
            var notices = json(get(goUser, "/ai/notifications?page=0"));
            if (daily.get("meals").size() == 1
                && pending.get("items").isEmpty()
                && notices.get("items").size() >= 1) {
                var meal = daily.get("meals").get(0);
                assertEquals("鸡胸肉糙米沙拉", meal.get("title").asString());
                assertEquals("LUNCH", meal.get("mealType").asString());
                assertEquals("AI_TEXT", meal.get("source").asString());
                var notice = notices.get("items").get(0);
                assertEquals("COMPLETED", notice.get("outcome").asString());
                assertEquals("MEAL_LOG", notice.get("content").get("kind").asString());
                assertEquals(jobId, notice.get("operationId").asString());
                done = true;
                break;
            }
            Thread.sleep(50);
        }
        assertTrue(done, "Timed out waiting for background meal log completion");
    }

    @Test
    void mealParseAndMealLogsRejectImagesWhenActiveChannelLacksVisionWhileAllowingText() throws Exception {
        UUID plusUser = createUser(MembershipTier.PREMIUM);
        when(upstream.probeVision(anyString(), anyString(), anyString(), any(), anyLong(), any()))
            .thenReturn(false);
        var byok = aiService.save(plusUser, null, new io.github.dayz316.ji.ai.internal.service.AiModels.Input(
            "纯文本模型", "https://example.com/v1", "deepseek-chat", "sk-text-only"));
        assertFalse(byok.visionSupported());
        aiService.select(plusUser, new io.github.dayz316.ji.ai.internal.service.AiModels.Selection(
            io.github.dayz316.ji.ai.internal.service.AiModels.Source.BYOK, byok.id()));

        byte[] pngBytes = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x00};
        String pngDataUrl = "data:image/png;base64," + Base64.getEncoder().encodeToString(pngBytes);
        String date = LocalDate.now().toString();

        var parseImgResp = post(plusUser, "/ai/inline/meal-parse", Map.of(
            "text", "",
            "imageDataUrl", pngDataUrl,
            "date", date,
            "timeZone", "UTC"
        ));
        assertEquals(403, parseImgResp.statusCode(), parseImgResp.body());
        assertEquals("AI_VISION_UNSUPPORTED", json(parseImgResp).get("code").asString());

        var logImgResp = post(plusUser, "/ai/inline/meal-logs", Map.of(
            "text", "",
            "imageDataUrl", pngDataUrl,
            "date", date,
            "timeZone", "Asia/Shanghai"
        ));
        assertEquals(403, logImgResp.statusCode(), logImgResp.body());
        assertEquals("AI_VISION_UNSUPPORTED", json(logImgResp).get("code").asString());

        // Text-only meal parse on the same non-vision channel succeeds normally.
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("""
                {"mealType":"LUNCH","oilLevel":"NORMAL","confidence":"HIGH","title":"红烧牛肉面","description":"一碗红烧牛肉面约 450g","items":[{"name":"牛肉面","grams":450,"portion":"1 碗","calories":580,"protein":25,"carbs":72,"fat":18}],"note":""}
                """, 40L, 25L));
        var textResp = post(plusUser, "/ai/inline/meal-parse", Map.of(
            "text", "一碗红烧牛肉面",
            "date", date,
            "timeZone", "UTC"
        ));
        assertEquals(200, textResp.statusCode(), textResp.body());
    }
}
