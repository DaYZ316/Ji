package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.service.AiUpstream;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Input;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingModels.Action;
import io.github.dayz316.ji.training.api.TrainingModels.Command;
import io.github.dayz316.ji.training.api.TrainingModels.Mutation;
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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BooleanSupplier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ActiveProfiles("dev")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=report-test-secret", "AI_BUILTIN_MODEL=report-model",
    "AI_LIMIT_MEMBER_BUILTIN=100", "AI_LIMIT_PREMIUM_BUILTIN=100",
    "AI_POINTS_FREE_WELCOME=5", "AI_POINTS_FREE_DAILY=1",
    "AI_POINTS_GO_MONTHLY=100", "AI_POINTS_PLUS_MONTHLY=200"
})
class AiWorkoutReportTests extends InfrastructureTestSupport {
    private static final String VALID_REPORT_JSON = """
        {
          "headline": "完成硬拉训练，突破个人纪录",
          "overallReview": "本场训练节奏稳定，核心动作高质量完成。",
          "highlights": ["硬拉成功完成目标重量", "正式组整体发挥稳定"],
          "improvements": ["下一场可增加一组背部辅助划船"],
          "nutrition": {
            "caloriesKcal": 360,
            "proteinG": 34,
            "carbsG": 42,
            "fatG": 6,
            "timingTip": "练后 60 分钟内补充优质蛋白与适量碳水。",
            "options": [
              {"title": "乳清蛋白 1 勺 + 香蕉 1 根", "caloriesKcal": 225, "proteinG": 25.3, "carbsG": 30, "fatG": 1.9, "note": "快捷方便"},
              {"title": "鸡胸肉 150g + 米饭 150g", "caloriesKcal": 360, "proteinG": 36, "carbsG": 42, "fatG": 4.5, "note": "正餐高饱腹"}
            ]
          },
          "recovery": {
            "restWindow": "背部与下肢建议间隔 48–72 小时再高强度训练",
            "tips": ["练后拉伸竖脊肌与腘绳肌", "补充水分与电解质并保证充足睡眠"]
          }
        }
        """;

    @Autowired
    IdentityService identity;
    @Autowired
    MembershipService membership;
    @Autowired
    ExerciseService exercises;
    @Autowired
    TrainingService training;
    @MockitoBean
    AiUpstream upstream;

    @BeforeEach
    void prepare() {
        reset(upstream);
    }

    private UUID createUser(MembershipTier tier) {
        UUID id = identity.createAccount("rpt_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12),
            "report-test-password-123").id;
        if (tier != null && tier != MembershipTier.FREE) {
            membership.grant(id, tier, Instant.now(), null, "测试会员");
        }
        return id;
    }

    private Detail createExercise(UUID user, String name) {
        return exercises.save(user, null, new Input(name, null, List.of(), List.of(Muscle.BACK), List.of(),
            List.of(Equipment.BARBELL), Category.STRENGTH, RecordType.WEIGHT_REPS, "动作教学", "", "", null));
    }

    private Session startWorkout(UUID user, Detail exercise, Instant startedAt) {
        var plan = training.savePlan(user, null, new PlanInput(UUID.randomUUID(), startedAt.minusSeconds(10), 0,
            "练后报告测试计划", "", List.of(new PlanItemInput(exercise.id(), exercise.recordType(), 60, "",
            List.of(new Target(new Values(5, new BigDecimal("100"), null, null), 60))))));
        return training.start(user, new StartInput(UUID.randomUUID(), startedAt, plan.id(), plan.version()));
    }

    private Session finishWithOneCompletedSet(UUID user, Session session, Instant t, boolean endEarly) {
        UUID set1 = session.exercises().getFirst().sets().getFirst().id();
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(1),
            session.version(), Action.START_SET, set1, null, null, null, null, null));
        session = training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(10),
            session.version(), Action.COMPLETE_SET, set1, null, new Values(5, new BigDecimal("100"), null, null),
            null, null, null));
        return training.command(user, session.id(), new Command(UUID.randomUUID(), t.plusSeconds(20),
            session.version(), endEarly ? Action.END_EARLY : Action.FINISH, null, null, null, null, null, null));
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
            builder.header("Authorization", "Bearer " + identity.issueSession(user, false).accessToken());
        }
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static void awaitCondition(BooleanSupplier condition) throws Exception {
        long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
        while (System.nanoTime() < deadline) {
            if (condition.getAsBoolean()) {
                return;
            }
            Thread.sleep(50);
        }
        throw new AssertionError("Timed out waiting for async workout report completion");
    }

    @Test
    void lifecyclePersistsReportEmitsNotificationsAndFiltersPendingToday() throws Exception {
        UUID user = createUser(MembershipTier.FREE);
        UUID other = createUser(MembershipTier.FREE);
        var exercise = createExercise(user, "硬拉");

        // Unauthenticated & cross-user ownership checks
        assertEquals(401, get(null, "/ai/workout-reports/pending-today?timeZone=UTC").statusCode());
        assertEquals(401, post(null, "/ai/workout-reports/" + UUID.randomUUID(), Map.of("timeZone", "UTC")).statusCode());

        // Yesterday's finished workout should NOT appear in pending-today, though detail can still inspect it.
        Instant yesterdayTime = Instant.now().minus(Duration.ofDays(1)).minusSeconds(60);
        var yesterdaySession = finishWithOneCompletedSet(user, startWorkout(user, exercise, yesterdayTime), yesterdayTime, false);

        // Today's open, abandoned, and finished workouts
        Instant todayTime = Instant.now().minusSeconds(120);
        var openSession = startWorkout(user, exercise, todayTime);
        assertEquals(404, get(other, "/ai/workout-reports/" + openSession.id()).statusCode());
        assertEquals(400, post(user, "/ai/workout-reports/" + openSession.id(), Map.of("timeZone", "UTC")).statusCode());

        var abandonedSession = startWorkout(user, exercise, todayTime.plusSeconds(5));
        training.command(user, abandonedSession.id(), new Command(UUID.randomUUID(), todayTime.plusSeconds(6),
            abandonedSession.version(), Action.ABANDON, null, null, null, null, null, null));
        assertEquals(400, post(user, "/ai/workout-reports/" + abandonedSession.id(), Map.of("timeZone", "UTC")).statusCode());

        var todaySession = finishWithOneCompletedSet(user, openSession, todayTime, false);
        verifyNoInteractions(upstream);

        // Pending-today only lists today's finished workout (not yesterday's, not abandoned)
        var pendingBefore = json(get(user, "/ai/workout-reports/pending-today?timeZone=UTC"));
        assertEquals(1, pendingBefore.get("pending").size());
        assertEquals(todaySession.id().toString(), pendingBefore.get("pending").get(0).get("workoutId").asString());
        assertEquals(0, pendingBefore.get("generatedCount").asInt());

        // GET state before generation -> NONE and zero credits spent
        var initialState = json(get(user, "/ai/workout-reports/" + todaySession.id()));
        assertEquals("NONE", initialState.get("status").asString());
        assertEquals(5, json(get(user, "/ai/plan")).get("totalPoints").asInt());

        // First generation failure -> treated as not generated + FAILED notification emitted
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion("{\"bad\":true}", 5L, 2L));
        var failTrigger = post(user, "/ai/workout-reports/" + todaySession.id(), Map.of("timeZone", "UTC"));
        assertEquals(202, failTrigger.statusCode(), failTrigger.body());

        awaitCondition(() -> {
            try {
                var notices = json(get(user, "/ai/notifications?page=0"));
                return notices.get("totalElements").asInt() >= 1;
            } catch (Exception e) {
                throw new RuntimeException(e);
            }
        });
        assertEquals("NONE", json(get(user, "/ai/workout-reports/" + todaySession.id())).get("status").asString());
        JsonNode failNotices = json(get(user, "/ai/notifications?page=0"));
        assertEquals("FAILED", failNotices.get("items").get(0).get("outcome").asString());
        assertEquals("WORKOUT_REPORT", failNotices.get("items").get(0).get("content").get("kind").asString());
        assertEquals(1, json(get(user, "/ai/workout-reports/pending-today?timeZone=UTC")).get("pending").size());

        // Retry succeeds -> persisted READY + COMPLETED notification + removed from pending-today
        when(upstream.complete(anyString(), anyString(), anyString(), anyList(), anyLong()))
            .thenReturn(new AiUpstream.Completion(VALID_REPORT_JSON, 100L, 80L));
        var okTrigger = post(user, "/ai/workout-reports/" + todaySession.id(), Map.of("timeZone", "UTC"));
        assertEquals(202, okTrigger.statusCode(), okTrigger.body());

        awaitCondition(() -> {
            try {
                return "READY".equals(json(get(user, "/ai/workout-reports/" + todaySession.id())).get("status").asString());
            } catch (Exception e) {
                throw new RuntimeException(e);
            }
        });

        var readyState = json(get(user, "/ai/workout-reports/" + todaySession.id()));
        assertEquals("READY", readyState.get("status").asString());
        assertEquals("完成硬拉训练，突破个人纪录", readyState.get("report").get("headline").asString());
        assertEquals(2, readyState.get("report").get("nutrition").get("options").size());

        // Second POST returns persisted READY immediately without calling upstream again
        int pointsBeforeSecondPost = json(get(user, "/ai/plan")).get("totalPoints").asInt();
        var secondPost = post(user, "/ai/workout-reports/" + todaySession.id(), Map.of("timeZone", "UTC"));
        assertEquals(200, secondPost.statusCode(), secondPost.body());
        assertEquals("READY", json(secondPost).get("status").asString());
        assertEquals(pointsBeforeSecondPost, json(get(user, "/ai/plan")).get("totalPoints").asInt());
        verify(upstream, times(2)).complete(anyString(), anyString(), anyString(), anyList(), anyLong());

        // Notifications now have COMPLETED latest and pending-today is empty with generatedCount=1
        JsonNode noticesAfter = json(get(user, "/ai/notifications?page=0"));
        assertEquals("COMPLETED", noticesAfter.get("items").get(0).get("outcome").asString());
        var pendingAfter = json(get(user, "/ai/workout-reports/pending-today?timeZone=UTC"));
        assertEquals(0, pendingAfter.get("pending").size());
        assertEquals(1, pendingAfter.get("generatedCount").asInt());

        // Deleting workout cascades ai_workout_report cleanly
        training.deleteWorkout(user, todaySession.id(), new Mutation(UUID.randomUUID(), Instant.now(), 0));
        assertEquals(404, get(user, "/ai/workout-reports/" + todaySession.id()).statusCode());
        assertTrue(yesterdaySession.id() != null);
    }
}
