package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class TrainingPreferenceTests extends InfrastructureTestSupport {

    @Test
    void trainingSoundPreferencesDefaultOnPersistAndIsolateAcrossAccounts() throws Exception {
        var anon = new Browser();
        assertEquals(401, anon.send("GET", "/training-preferences", null, false).statusCode());

        var userA = new Browser();
        userA.register();
        var userB = new Browser();
        userB.register();

        // 1. Default values: enabled by default, CHIME preset, volume 75, all cue triggers true.
        var initialRes = userA.send("GET", "/training-preferences", null, false);
        assertEquals(200, initialRes.statusCode(), initialRes.body());
        var initial = json(initialRes);
        assertEquals(0L, initial.get("version").asLong());
        var defaultSound = initial.get("sound");
        assertTrue(defaultSound.get("enabled").asBoolean());
        assertEquals("CHIME", defaultSound.get("preset").asString());
        assertEquals(75, defaultSound.get("volume").asInt());
        assertTrue(defaultSound.get("restEndEnabled").asBoolean());
        assertTrue(defaultSound.get("countdownEnabled").asBoolean());
        assertTrue(defaultSound.get("setCompleteEnabled").asBoolean());
        assertTrue(defaultSound.get("workoutCompleteEnabled").asBoolean());
        assertTrue(defaultSound.get("vibrationEnabled").asBoolean());
        assertEquals("ONCE", defaultSound.get("restAlertMode").asString());
        assertEquals(15, defaultSound.get("restAlertDurationSeconds").asInt());

        var customSound = Map.of(
            "enabled", true,
            "preset", "BELL",
            "volume", 60,
            "restEndEnabled", true,
            "countdownEnabled", false,
            "setCompleteEnabled", true,
            "workoutCompleteEnabled", false,
            "vibrationEnabled", false,
            "restAlertMode", "LOOP",
            "restAlertDurationSeconds", 30
        );

        // 2. Missing CSRF token returns 403.
        UUID op1 = UUID.randomUUID();
        var saveBody = Map.of("operationId", op1, "version", 0, "sound", customSound);
        assertEquals(403, userA.send("PUT", "/training-preferences", saveBody, false).statusCode());

        // 3. Valid PUT saves and bumps version to 1.
        var savedRes = userA.send("PUT", "/training-preferences", saveBody, true);
        assertEquals(200, savedRes.statusCode(), savedRes.body());
        var saved = json(savedRes);
        assertEquals(1L, saved.get("version").asLong());
        assertEquals("BELL", saved.get("sound").get("preset").asString());
        assertEquals(60, saved.get("sound").get("volume").asInt());
        assertFalse(saved.get("sound").get("countdownEnabled").asBoolean());
        assertFalse(saved.get("sound").get("workoutCompleteEnabled").asBoolean());
        assertFalse(saved.get("sound").get("vibrationEnabled").asBoolean());
        assertEquals("LOOP", saved.get("sound").get("restAlertMode").asString());
        assertEquals(30, saved.get("sound").get("restAlertDurationSeconds").asInt());

        // 4. Subsequent GET returns persisted state.
        var fetched = json(userA.send("GET", "/training-preferences", null, false));
        assertEquals(1L, fetched.get("version").asLong());
        assertEquals("BELL", fetched.get("sound").get("preset").asString());
        assertEquals(60, fetched.get("sound").get("volume").asInt());
        assertEquals("LOOP", fetched.get("sound").get("restAlertMode").asString());
        assertEquals(30, fetched.get("sound").get("restAlertDurationSeconds").asInt());

        // 5. Idempotent replay with same operationId + body returns current view.
        var replayRes = userA.send("PUT", "/training-preferences", saveBody, true);
        assertEquals(200, replayRes.statusCode(), replayRes.body());
        assertEquals(1L, json(replayRes).get("version").asLong());

        // 6. Reusing operationId with different payload returns 409 TRAINING_OPERATION_CONFLICT.
        var conflictOpBody = Map.of(
            "operationId", op1,
            "version", 1,
            "sound", Map.of(
                "enabled", false,
                "preset", "SOFT",
                "volume", 50,
                "restEndEnabled", true,
                "countdownEnabled", true,
                "setCompleteEnabled", true,
                "workoutCompleteEnabled", true,
                "vibrationEnabled", true
            )
        );
        var conflictOpRes = userA.send("PUT", "/training-preferences", conflictOpBody, true);
        assertEquals(409, conflictOpRes.statusCode(), conflictOpRes.body());
        assertEquals("TRAINING_OPERATION_CONFLICT", json(conflictOpRes).get("code").asString());

        // 7. Stale version returns 409 TRAINING_VERSION_CONFLICT.
        var staleBody = Map.of("operationId", UUID.randomUUID(), "version", 0, "sound", customSound);
        var staleRes = userA.send("PUT", "/training-preferences", staleBody, true);
        assertEquals(409, staleRes.statusCode(), staleRes.body());
        assertEquals("TRAINING_VERSION_CONFLICT", json(staleRes).get("code").asString());

        // 8. Invalid volume returns 400.
        for (int badVolume : new int[]{9, 101}) {
            var badBody = Map.of(
                "operationId", UUID.randomUUID(),
                "version", 1,
                "sound", Map.of(
                    "enabled", true,
                    "preset", "CHIME",
                    "volume", badVolume,
                    "restEndEnabled", true,
                    "countdownEnabled", true,
                    "setCompleteEnabled", true,
                    "workoutCompleteEnabled", true,
                    "vibrationEnabled", true
                )
            );
            assertEquals(400, userA.send("PUT", "/training-preferences", badBody, true).statusCode());
        }

        // 8b. Backward-compatible save omitting alert mode/duration falls back to defaults.
        var legacyBody = Map.of(
            "operationId", UUID.randomUUID(),
            "version", 1,
            "sound", Map.of(
                "enabled", true,
                "preset", "SOFT",
                "volume", 70,
                "restEndEnabled", true,
                "countdownEnabled", true,
                "setCompleteEnabled", true,
                "workoutCompleteEnabled", true,
                "vibrationEnabled", true
            )
        );
        var legacyRes = userA.send("PUT", "/training-preferences", legacyBody, true);
        assertEquals(200, legacyRes.statusCode(), legacyRes.body());
        var legacySaved = json(legacyRes);
        assertEquals(2L, legacySaved.get("version").asLong());
        assertEquals("ONCE", legacySaved.get("sound").get("restAlertMode").asString());
        assertEquals(15, legacySaved.get("sound").get("restAlertDurationSeconds").asInt());

        // 8c. Save INTERVAL with duration 0 (until manually dismissed).
        var intervalBody = Map.of(
            "operationId", UUID.randomUUID(),
            "version", 2,
            "sound", Map.of(
                "enabled", true,
                "preset", "CHIME",
                "volume", 75,
                "restEndEnabled", true,
                "countdownEnabled", true,
                "setCompleteEnabled", true,
                "workoutCompleteEnabled", true,
                "vibrationEnabled", true,
                "restAlertMode", "INTERVAL",
                "restAlertDurationSeconds", 0
            )
        );
        var intervalRes = userA.send("PUT", "/training-preferences", intervalBody, true);
        assertEquals(200, intervalRes.statusCode(), intervalRes.body());
        assertEquals("INTERVAL", json(intervalRes).get("sound").get("restAlertMode").asString());
        assertEquals(0, json(intervalRes).get("sound").get("restAlertDurationSeconds").asInt());

        // 8d. Invalid restAlertDurationSeconds returns 400.
        for (int badDuration : new int[]{-1, 4, 121}) {
            var badDurationBody = Map.of(
                "operationId", UUID.randomUUID(),
                "version", 3,
                "sound", Map.of(
                    "enabled", true,
                    "preset", "CHIME",
                    "volume", 75,
                    "restEndEnabled", true,
                    "countdownEnabled", true,
                    "setCompleteEnabled", true,
                    "workoutCompleteEnabled", true,
                    "vibrationEnabled", true,
                    "restAlertMode", "LOOP",
                    "restAlertDurationSeconds", badDuration
                )
            );
            assertEquals(400, userA.send("PUT", "/training-preferences", badDurationBody, true).statusCode());
        }

        // 9. User B remains isolated with default preferences.
        var userBFetched = json(userB.send("GET", "/training-preferences", null, false));
        assertEquals(0L, userBFetched.get("version").asLong());
        assertEquals("CHIME", userBFetched.get("sound").get("preset").asString());
        assertTrue(userBFetched.get("sound").get("enabled").asBoolean());
        assertEquals(75, userBFetched.get("sound").get("volume").asInt());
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
                "username", "pref_" + UUID.randomUUID().toString().replace("-", "").substring(0, 10),
                "password", "pref-password-123"), true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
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
