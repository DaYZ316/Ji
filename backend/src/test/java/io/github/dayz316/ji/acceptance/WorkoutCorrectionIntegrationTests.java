package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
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
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@ActiveProfiles("dev")
class WorkoutCorrectionIntegrationTests extends InfrastructureTestSupport {
    private final Instant base = Instant.now().minusSeconds(600).truncatedTo(java.time.temporal.ChronoUnit.MILLIS);

    @Autowired
    TrainingStatusQueries trainingStatusQueries;

    @Test
    void correctingCompletedWorkoutUpdatesSummaryExerciseStatsAndNutritionLoad() throws Exception {
        var user = new Browser();
        user.register();
        UUID userId = user.userId();
        String exerciseId = user.exercise();

        var planBody = Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", base.toString(),
            "version", 0,
            "name", "推胸计划",
            "notes", "",
            "exercises", List.of(Map.of(
                "exerciseId", exerciseId,
                "recordType", "WEIGHT_REPS",
                "restSeconds", 60,
                "notes", "",
                "sets", List.of(Map.of("values", Map.of("reps", 8, "weight", 50)))
            ))
        );
        var planResp = user.send("POST", "/training-plans", planBody, true);
        assertEquals(201, planResp.statusCode(), planResp.body());
        String planId = json(planResp).get("id").asString();

        var startBody = Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", base.plusSeconds(1).toString(),
            "planId", planId,
            "planVersion", 0
        );
        var started = json(user.send("POST", "/workouts", startBody, true));
        String workoutId = started.get("id").asString();
        String setId = started.get("exercises").get(0).get("sets").get(0).get("id").asString();

        user.send("POST", "/workouts/" + workoutId + "/commands",
            commandInput(0, 2, "START_SET", Map.of("setId", setId)), true);
        user.send("POST", "/workouts/" + workoutId + "/commands",
            commandInput(1, 20, "COMPLETE_SET", Map.of(
                "setId", setId,
                "values", Map.of("reps", 8, "weight", 50),
                "rpe", 8.0
            )), true);
        var finished = json(user.send("POST", "/workouts/" + workoutId + "/commands",
            commandInput(2, 30, "FINISH", Map.of()), true));
        assertEquals("COMPLETED", finished.get("status").asString());
        long version = finished.get("version").asLong();

        var summaryBefore = json(user.send("GET", "/workouts/" + workoutId + "/summary", null, false));
        assertEquals(0, new BigDecimal("400").compareTo(new BigDecimal(summaryBefore.get("totalVolumeKg").asString())));

        LocalDate workoutDay = LocalDate.ofInstant(base, ZoneOffset.UTC);
        var loadBefore = trainingStatusQueries.dailyTrainingLoad(userId, workoutDay, "UTC");
        assertEquals(0, new BigDecimal("400").compareTo(loadBefore.volumeKg()));

        // Correct set from 8 x 50 kg (volume 400) to 10 x 60 kg (volume 600).
        var correctionBody = Map.of(
            "operationId", UUID.randomUUID(),
            "occurredAt", base.plusSeconds(40).toString(),
            "version", version,
            "notes", "修正后重量更准",
            "sets", List.of(Map.of(
                "setId", setId,
                "values", Map.of("reps", 10, "weight", 60),
                "setType", "NORMAL",
                "rpe", 9.0
            ))
        );
        var correctedResp = user.send("PATCH", "/workouts/" + workoutId + "/record", correctionBody, true);
        assertEquals(200, correctedResp.statusCode(), correctedResp.body());
        var corrected = json(correctedResp);
        assertEquals(version + 1, corrected.get("version").asLong());
        assertEquals("修正后重量更准", corrected.get("notes").asString());

        var summaryAfter = json(user.send("GET", "/workouts/" + workoutId + "/summary", null, false));
        assertEquals(0, new BigDecimal("600").compareTo(new BigDecimal(summaryAfter.get("totalVolumeKg").asString())));

        var exerciseStatsAfter = json(user.send("GET", "/exercises/" + exerciseId + "/stats?days=30&timeZone=UTC", null, false));
        assertEquals(0, new BigDecimal("60").compareTo(new BigDecimal(exerciseStatsAfter.get("bestWeight").asString())));
        assertTrue(new BigDecimal(exerciseStatsAfter.get("bestE1rm").asString()).compareTo(new BigDecimal("70")) > 0);

        var loadAfter = trainingStatusQueries.dailyTrainingLoad(userId, workoutDay, "UTC");
        assertEquals(0, new BigDecimal("600").compareTo(loadAfter.volumeKg()));
    }

    private Map<String, Object> commandInput(long version, long second, String action, Map<String, Object> fields) {
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID());
        body.put("occurredAt", base.plusSeconds(second).toString());
        body.put("version", version);
        body.put("action", action);
        body.putAll(fields);
        return body;
    }

    private class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        String access;

        void register() throws Exception {
            var response = send("POST", "/auth/register",
                Map.of("username", "wc_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12),
                    "password", "workout-corr-password-123"),
                true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
        }

        UUID userId() throws Exception {
            return UUID.fromString(json(send("GET", "/users/me", null, false)).get("id").asString());
        }

        String exercise() throws Exception {
            var body = ExerciseLibraryTests.input("平板卧推");
            body.put("primaryMuscles", List.of("CHEST"));
            body.put("secondaryMuscles", List.of());
            var response = send("POST", "/exercises", body, true);
            assertEquals(201, response.statusCode(), response.body());
            return json(response).get("id").asString();
        }

        HttpResponse<String> send(String method, String path, Object body, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(20))
                .header("Accept-Language", "zh-CN");
            if (access != null) {
                builder.header("Authorization", "Bearer " + access);
            }
            if (csrf) {
                JsonNode token = json(send("GET", "/auth/csrf", null, false));
                builder.header(token.get("headerName").asString(), token.get("token").asString());
            }
            if (body != null) {
                builder.header("Content-Type", "application/json");
            }
            return http.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body))).build(),
                HttpResponse.BodyHandlers.ofString());
        }
    }
}
