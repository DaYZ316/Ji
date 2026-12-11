package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import io.github.dayz316.ji.ai.internal.entity.AiMemory;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiMemoryMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.nutrition.api.NutritionModels;
import io.github.dayz316.ji.nutrition.internal.service.NutritionService;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.training.api.ExerciseModels;
import io.github.dayz316.ji.training.api.TrainingModels;
import io.github.dayz316.ji.training.internal.service.ExerciseService;
import io.github.dayz316.ji.training.internal.service.TrainingService;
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
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class AccountLifecycleIntegrationTests extends InfrastructureTestSupport {
    private static final String PASSWORD = "test-password-12345";

    @Autowired
    IdentityService identity;
    @Autowired
    UserMapper users;
    @Autowired
    MembershipService memberships;
    @Autowired
    TrainingService training;
    @Autowired
    ExerciseService exercises;
    @Autowired
    NutritionService nutrition;
    @Autowired
    AiMemoryMapper memories;
    @Autowired
    AiConnectionMapper connections;

    @Test
    void exportsSanitizedAccountAndPurgesAllModuleData() throws Exception {
        var client = new Browser();
        String username = "u_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        client.register(username);
        UUID userId = client.userId();

        memberships.grant(userId, MembershipTier.PREMIUM, Instant.now().minusSeconds(60),
            Instant.now().plusSeconds(86400), "test");

        var createdEx = exercises.save(userId, null, new ExerciseModels.Input(
            "Custom Row", null, List.of(),
            List.of(ExerciseModels.Muscle.BACK), List.of(), List.of(ExerciseModels.Equipment.DUMBBELL),
            ExerciseModels.Category.STRENGTH, ExerciseModels.RecordType.WEIGHT_REPS,
            "", "", "", null
        ));
        var plan = training.createPlan(userId, new TrainingModels.PlanInput(
            UUID.randomUUID(), Instant.now(), 0L, "Push A", "notes",
            List.of(new TrainingModels.PlanItemInput(
                createdEx.id(), ExerciseModels.RecordType.WEIGHT_REPS, 90, "",
                List.of(new TrainingModels.Target(
                    new TrainingModels.Values(10, new BigDecimal("40"), null, null),
                    90, TrainingModels.SetType.NORMAL, null
                ))
            ))
        ));
        training.start(userId, new TrainingModels.StartInput(
            UUID.randomUUID(), Instant.now(), plan.id(), plan.version()
        ));

        nutrition.saveProfile(userId, new NutritionModels.ProfileInput(
            UUID.randomUUID(), Instant.now(),
            NutritionModels.NutritionGoal.MAINTAIN, 2200,
            new BigDecimal("150"), new BigDecimal("220"), new BigDecimal("70"), true, 0L
        ), "UTC");
        nutrition.saveWeight(userId, LocalDate.now(), new NutritionModels.WeightInput(
            UUID.randomUUID(), Instant.now(),
            new BigDecimal("72.5"), null, 0L
        ), "UTC");

        var memory = new AiMemory();
        memory.id = UUID.randomUUID();
        memory.userId = userId;
        memory.content = "Prefers 3-day split";
        memory.version = 0L;
        memory.createdAt = Instant.now();
        memory.updatedAt = Instant.now();
        memories.insert(memory);

        var conn = new AiConnection();
        conn.id = UUID.randomUUID();
        conn.userId = userId;
        conn.name = "My Provider";
        conn.baseUrl = "https://api.example.com/v1";
        conn.model = "gpt-test";
        conn.provider = "custom";
        conn.protocol = 0;
        conn.keyVersion = 1;
        conn.keyNonce = new byte[12];
        conn.keyCiphertext = new byte[32];
        conn.createdAt = Instant.now();
        conn.updatedAt = Instant.now();
        connections.insert(conn);

        var exportResp = client.request("GET", "/users/me/export", null, false);
        assertEquals(200, exportResp.statusCode());
        assertTrue(exportResp.headers().firstValue("Content-Disposition").orElse("").contains("attachment"));
        JsonNode exported = json(exportResp);
        assertEquals(1, exported.get("schemaVersion").asInt());
        assertEquals(username, exported.path("account").path("username").asString());
        assertTrue(exported.path("account").path("passwordHash").isMissingNode());
        assertFalse(exported.path("ai").path("connections").isEmpty());
        assertTrue(exported.path("ai").path("connections").get(0).path("keyCiphertext").isMissingNode());
        assertFalse(exported.path("training").path("plans").isEmpty());
        assertFalse(exported.path("nutrition").path("bodyWeights").isEmpty());

        var badConfirm = client.request("DELETE", "/users/me",
            Map.of("confirmUsername", "wrong", "password", PASSWORD), true);
        assertEquals(400, badConfirm.statusCode());

        var badPw = client.request("DELETE", "/users/me",
            Map.of("confirmUsername", username, "password", "wrong-pw"), true);
        assertEquals(400, badPw.statusCode());

        var deleted = client.request("DELETE", "/users/me",
            Map.of("confirmUsername", username, "password", PASSWORD), true);
        assertEquals(204, deleted.statusCode());
        assertNull(users.selectById(userId));

        var afterDelete = client.request("GET", "/users/me", null, false);
        assertEquals(401, afterDelete.statusCode());
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + "/api/v1" + path);
    }

    private class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        String access;

        HttpResponse<String> request(String method, String path, Object body, boolean csrfRequired) throws Exception {
            var builder = HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(15));
            if (csrfRequired) {
                var csrfResp = http.send(HttpRequest.newBuilder(uri("/auth/csrf")).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
                JsonNode csrf = json(csrfResp);
                builder.header(csrf.get("headerName").asString(), csrf.get("token").asString());
            }
            if (access != null) {
                builder.header("Authorization", "Bearer " + access);
            }
            builder.header("Content-Type", "application/json");
            builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body)));
            return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }

        void register(String username) throws Exception {
            var response = request("POST", "/auth/register", Map.of("username", username, "password", PASSWORD), true);
            assertEquals(201, response.statusCode());
            access = json(response).get("accessToken").asString();
        }

        UUID userId() throws Exception {
            return UUID.fromString(json(request("GET", "/users/me", null, false)).get("id").asString());
        }
    }
}
