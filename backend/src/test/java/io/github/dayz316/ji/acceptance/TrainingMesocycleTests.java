package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;

import javax.sql.DataSource;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class TrainingMesocycleTests extends InfrastructureTestSupport {
    @Autowired
    DataSource dataSource;

    @Test
    void mesocycleDeloadScalingMuscleVolumeZonesAndWeeklyProgression() throws Exception {
        var user = new Browser();
        user.register();

        String chestEx = user.exercise("平板哑铃卧推", List.of("CHEST"), List.of("TRICEPS"));
        String backEx = user.exercise("高位下拉", List.of("BACK"), List.of("BICEPS"));
        String legEx = user.exercise("高杯深蹲", List.of("QUADRICEPS"), List.of("GLUTES"));

        // 1. Atomic apply-weekly-plan:
        //    CHEST = 6 working sets x 2 days = 12 sets (OPTIMAL) + 1 WARMUP excluded
        //    BACK  = 4 working sets x 1 day = 4 sets (UNDER)
        //    QUADRICEPS = 11 working sets x 2 days = 22 sets (HIGH)
        var pushSets = new ArrayList<Map<String, Object>>();
        pushSets.add(Map.of("values", Map.of("reps", 12, "weight", 40.0), "restSeconds", 60, "setType", "WARMUP"));
        for (int i = 0; i < 6; i++) {
            pushSets.add(Map.of("values", Map.of("reps", 10, "weight", 100.0), "restSeconds", 90, "setType", "NORMAL"));
        }
        var legSets = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < 11; i++) {
            legSets.add(Map.of("values", Map.of("reps", 10, "weight", 60.0), "restSeconds", 90, "setType", "NORMAL"));
        }
        var backSets = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < 4; i++) {
            backSets.add(Map.of("values", Map.of("reps", 10, "weight", 50.0), "restSeconds", 90, "setType", "NORMAL"));
        }

        var applyDraft = Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", Instant.now().toString(),
            "draft", Map.of(
                "scheduleVersion", 0,
                "name", "三分化周期模板",
                "notes", "自动周排期",
                "newPlans", List.of(
                    Map.of("key", "push", "draft", Map.of(
                        "name", "推日胸肩", "notes", "",
                        "exercises", List.of(Map.of(
                            "exerciseId", chestEx, "recordType", "WEIGHT_REPS",
                            "restSeconds", 90, "notes", "", "sets", pushSets)))),
                    Map.of("key", "pull", "draft", Map.of(
                        "name", "拉日背部", "notes", "",
                        "exercises", List.of(Map.of(
                            "exerciseId", backEx, "recordType", "WEIGHT_REPS",
                            "restSeconds", 90, "notes", "", "sets", backSets)))),
                    Map.of("key", "legs", "draft", Map.of(
                        "name", "腿部强化", "notes", "",
                        "exercises", List.of(Map.of(
                            "exerciseId", legEx, "recordType", "WEIGHT_REPS",
                            "restSeconds", 90, "notes", "", "sets", legSets))))),
                "days", List.of(
                    Map.of("dayOfWeek", 1, "dayType", "TRAINING", "planKey", "push", "label", "推 1", "notes", ""),
                    Map.of("dayOfWeek", 2, "dayType", "TRAINING", "planKey", "pull", "label", "拉", "notes", ""),
                    Map.of("dayOfWeek", 3, "dayType", "TRAINING", "planKey", "legs", "label", "腿 1", "notes", ""),
                    Map.of("dayOfWeek", 4, "dayType", "REST", "label", "休息", "notes", ""),
                    Map.of("dayOfWeek", 5, "dayType", "TRAINING", "planKey", "push", "label", "推 2", "notes", ""),
                    Map.of("dayOfWeek", 6, "dayType", "TRAINING", "planKey", "legs", "label", "腿 2", "notes", ""),
                    Map.of("dayOfWeek", 7, "dayType", "REST", "label", "休息", "notes", ""))));
        var applyResp = user.send("POST", "/training-schedule/apply-weekly-plan", applyDraft, true);
        assertEquals(201, applyResp.statusCode(), applyResp.body());
        var createdPlans = json(applyResp).get("createdPlans");
        String pushPlanId = null;
        for (var node : createdPlans) {
            if ("推日胸肩".equals(node.get("name").asString())) {
                pushPlanId = node.get("id").asString();
            }
        }
        assertNotNull(pushPlanId);

        // 2. Complete one Push workout with easy RPE 6.5, then move its timestamps into the evaluation window.
        Instant now = Instant.now();
        var startPush = Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", now.minusSeconds(120).toString(),
            "planId", pushPlanId,
            "planVersion", 0);
        var started = user.send("POST", "/workouts", startPush, true);
        assertEquals(201, started.statusCode(), started.body());
        var workoutJson = json(started);
        String workoutId = workoutJson.get("id").asString();
        long version = workoutJson.get("version").asLong();
        var workoutSets = workoutJson.get("exercises").get(0).get("sets");
        long tOffset = 110;
        for (int i = 0; i < workoutSets.size(); i++) {
            String setId = workoutSets.get(i).get("id").asString();
            var startSet = user.send("POST", "/workouts/" + workoutId + "/commands", Map.of(
                "operationId", UUID.randomUUID(),
                "occurredAt", now.minusSeconds(tOffset--).toString(),
                "version", version,
                "action", "START_SET",
                "setId", setId), true);
            assertEquals(200, startSet.statusCode(), startSet.body());
            version = json(startSet).get("version").asLong();

            var complete = user.send("POST", "/workouts/" + workoutId + "/commands", Map.of(
                "operationId", UUID.randomUUID(),
                "occurredAt", now.minusSeconds(tOffset--).toString(),
                "version", version,
                "action", "COMPLETE_SET",
                "setId", setId,
                "values", Map.of("reps", 10, "weight", 100.0)), true);
            assertEquals(200, complete.statusCode(), complete.body());
            version = json(complete).get("version").asLong();

            var rpeResp = user.send("POST", "/workouts/" + workoutId + "/commands", Map.of(
                "operationId", UUID.randomUUID(),
                "occurredAt", now.minusSeconds(tOffset--).toString(),
                "version", version,
                "action", "SET_RPE",
                "setId", setId,
                "rpe", 6.5), true);
            assertEquals(200, rpeResp.statusCode(), rpeResp.body());
            version = json(rpeResp).get("version").asLong();
        }
        var finished = user.send("POST", "/workouts/" + workoutId + "/commands", Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", now.minusSeconds(10).toString(),
            "version", version,
            "action", "FINISH"), true);
        assertEquals(200, finished.statusCode(), finished.body());

        // Move workout into previous week (if Mon-Sat) or keep in current week if today is Sunday UTC.
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);
        if (todayUtc.getDayOfWeek() != DayOfWeek.SUNDAY) {
            LocalDate lastTuesday = todayUtc.with(DayOfWeek.MONDAY).minusWeeks(1).plusDays(1);
            Instant shiftedStart = lastTuesday.atTime(9, 0).toInstant(ZoneOffset.UTC);
            try (var conn = dataSource.getConnection();
                 var ps = conn.prepareStatement("UPDATE workout SET started_at=?, ended_at=? WHERE id=?")) {
                ps.setTimestamp(1, Timestamp.from(shiftedStart));
                ps.setTimestamp(2, Timestamp.from(shiftedStart.plusSeconds(3600)));
                ps.setObject(3, UUID.fromString(workoutId));
                ps.executeUpdate();
            }
        }

        // 3. Lazy-materialize progression report -> apply -> verifies training_plan_set upgraded to 102.5 kg!
        var progResp = user.send("GET", "/training-progressions/latest?timeZone=UTC", null, false);
        assertEquals(200, progResp.statusCode(), progResp.body());
        var prog = json(progResp);
        assertEquals("PENDING", prog.get("status").asString());
        assertEquals(1, prog.get("items").size());
        assertEquals("INCREASE_WEIGHT", prog.get("items").get(0).get("action").asString());
        assertEquals(102.5, prog.get("items").get(0).get("suggestedWeight").asDouble());

        var applyProg = user.send("POST", "/training-progressions/" + prog.get("id").asString() + "/apply", Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", Instant.now().toString(),
            "version", prog.get("version").asLong()), true);
        assertEquals(200, applyProg.statusCode(), applyProg.body());
        assertEquals("APPLIED", json(applyProg).get("status").asString());

        var updatedPlan = json(user.send("GET", "/training-plans/" + pushPlanId, null, false));
        long pushVersion = updatedPlan.get("version").asLong();
        assertEquals(1L, pushVersion);
        // Set 0 is WARMUP (40 kg), Set 1+ are NORMAL (upgraded from 100 -> 102.5 kg).
        var updatedSets = updatedPlan.get("exercises").get(0).get("sets");
        assertEquals(40.0, updatedSets.get(0).get("values").get("weight").asDouble());
        assertEquals(102.5, updatedSets.get(1).get("values").get("weight").asDouble());

        // 4. Create 4-week mesocycle started 3 weeks ago so TODAY is Week 4 (DELOAD: 0.60 volume, 0.80 intensity).
        LocalDate startThreeWeeksAgo = todayUtc.with(DayOfWeek.MONDAY).minusWeeks(3);
        var mesoResp = user.send("POST", "/training-mesocycles", Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", Instant.now().toString(),
            "name", "四周力量肌肥大",
            "goal", "HYPERTROPHY",
            "durationWeeks", 4,
            "startDate", startThreeWeeksAgo.toString(),
            "timeZone", "UTC",
            "deloadFinalWeek", true,
            "notes", "第四周自动减载"), true);
        assertEquals(201, mesoResp.statusCode(), mesoResp.body());
        var meso = json(mesoResp);
        assertEquals(4, meso.get("currentWeekNumber").asInt());
        assertEquals("DELOAD", meso.get("currentWeek").get("phase").asString());

        // 5. GET /training-schedule includes plannedMuscleVolumes zones & activeMesocycle.
        var schedule = json(user.send("GET", "/training-schedule?timeZone=UTC", null, false));
        assertTrue(schedule.get("activeMesocycle").isObject());
        assertEquals(4, schedule.get("activeMesocycle").get("currentWeekNumber").asInt());
        boolean sawChestOptimal = false;
        boolean sawBackUnder = false;
        boolean sawQuadHigh = false;
        for (var vol : schedule.get("plannedMuscleVolumes")) {
            String m = vol.get("muscle").asString();
            String zone = vol.get("zone").asString();
            int eff = vol.get("effectiveSets").asInt();
            if ("CHEST".equals(m)) {
                assertEquals(12, eff);
                assertEquals("OPTIMAL", zone);
                sawChestOptimal = true;
            } else if ("BACK".equals(m)) {
                assertEquals(4, eff);
                assertEquals("UNDER", zone);
                sawBackUnder = true;
            } else if ("QUADRICEPS".equals(m)) {
                assertEquals(22, eff);
                assertEquals("HIGH", zone);
                sawQuadHigh = true;
            }
        }
        assertTrue(sawChestOptimal && sawBackUnder && sawQuadHigh);

        // 6. Start a workout during DELOAD week:
        //    1 WARMUP untouched (40.0) + round(6 * 0.60) = 4 working sets at 102.5 * 0.80 = 82.0 kg.
        //    Original template remains 7 sets (1 warmup + 6 @ 102.5 kg)!
        var deloadStart = user.send("POST", "/workouts", Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", Instant.now().toString(),
            "planId", pushPlanId,
            "planVersion", pushVersion), true);
        assertEquals(201, deloadStart.statusCode(), deloadStart.body());
        var deloadSets = json(deloadStart).get("exercises").get(0).get("sets");
        assertEquals(5, deloadSets.size(), "1 warmup + 4 scaled working sets");
        assertEquals("WARMUP", deloadSets.get(0).get("setType").asString());
        assertEquals(40.0, deloadSets.get(0).get("target").get("weight").asDouble());
        assertEquals(82.0, deloadSets.get(1).get("target").get("weight").asDouble());

        // Plan template untouched!
        var templateAfterDeload = json(user.send("GET", "/training-plans/" + pushPlanId, null, false));
        assertEquals(7, templateAfterDeload.get("exercises").get(0).get("sets").size());
        assertEquals(102.5, templateAfterDeload.get("exercises").get(0).get("sets").get(1).get("values").get("weight").asDouble());

        // 7. Archive mesocycle.
        var archiveResp = user.send("POST", "/training-mesocycles/" + meso.get("id").asString() + "/archive", Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", Instant.now().toString(),
            "version", meso.get("version").asLong()), true);
        assertEquals(204, archiveResp.statusCode());
        assertEquals(200, user.send("GET", "/training-mesocycles/active?timeZone=UTC", null, false).statusCode());
    }

    private class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        String access;
        String csrfHeader;
        String csrfToken;

        void register() throws Exception {
            var token = json(send("GET", "/auth/csrf", null, false));
            csrfHeader = token.get("headerName").asString();
            csrfToken = token.get("token").asString();
            var response = send("POST", "/auth/register", Map.of(
                "username", "meso_" + UUID.randomUUID().toString().replace("-", "").substring(0, 10),
                "password", "meso-password-123"), true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
        }

        String exercise(String name, List<String> primary, List<String> secondary) throws Exception {
            var body = ExerciseLibraryTests.input(name);
            body.put("primaryMuscles", primary);
            body.put("secondaryMuscles", secondary);
            var response = send("POST", "/exercises", body, true);
            assertEquals(201, response.statusCode(), response.body());
            return json(response).get("id").asString();
        }

        HttpResponse<String> send(String method, String path, Object body, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(30))
                .header("Accept-Language", "zh-CN");
            if (access != null) {
                builder.header("Authorization", "Bearer " + access);
            }
            if (csrf) {
                if (csrfToken == null) {
                    var token = json(send("GET", "/auth/csrf", null, false));
                    csrfHeader = token.get("headerName").asString();
                    csrfToken = token.get("token").asString();
                }
                builder.header(csrfHeader, csrfToken);
            }
            if (body != null) {
                builder.header("Content-Type", "application/json");
            }
            return http.send(builder.method(method, body == null
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body))).build(),
                HttpResponse.BodyHandlers.ofString());
        }
    }
}
