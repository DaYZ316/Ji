package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.ai.internal.entity.AiPointGrant;
import io.github.dayz316.ji.ai.internal.mapper.AiPointGrantMapper;
import io.github.dayz316.ji.ai.internal.service.AiQuotaLedger;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class MembershipRedemptionIntegrationTests extends InfrastructureTestSupport {
    private static final String PASSWORD = "test-password-12345";

    @Autowired
    IdentityAdministration administration;
    @Autowired
    AiQuotaLedger quotaLedger;
    @Autowired
    AiPointGrantMapper pointGrants;

    @Test
    void adminCreatesAndRevokesCodesAndUserRedeemsWithoutDoubleMonthlyPoints() throws Exception {
        var admin = new Browser();
        admin.register("adm_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8));
        administration.promote(admin.userId());

        var user = new Browser();
        String username = "usr_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        user.register(username);
        UUID userId = user.userId();

        var created = admin.request("POST", "/admin/membership/codes", Map.of(
            "tier", "MEMBER",
            "durationDays", 30,
            "count", 3,
            "batchNote", "beta"
        ), true);
        assertEquals(201, created.statusCode());
        JsonNode items = json(created).get("items");
        assertEquals(3, items.size());
        String code1 = items.get(0).get("code").asString();
        String code2 = items.get(1).get("code").asString();
        UUID code3Id = UUID.fromString(items.get(2).get("id").asString());

        var revoked = admin.request("DELETE", "/admin/membership/codes/" + code3Id, null, true);
        assertEquals(204, revoked.statusCode());

        var firstRedeem = user.request("POST", "/membership/redeem",
            Map.of("code", code1, "confirmSwitch", false), true);
        assertEquals(200, firstRedeem.statusCode());
        assertEquals("MEMBER", json(firstRedeem).get("tier").asString());
        String initialStartsAt = json(firstRedeem).get("startsAt").asString();

        var planAfterFirst = quotaLedger.plan(userId);
        assertEquals(MembershipTier.MEMBER, planAfterFirst.tier());
        long grantsAfterFirst = countMonthlyGrants(userId);
        assertEquals(1L, grantsAfterFirst);

        // Renewing the same tier must preserve startsAt and must not grant a second monthly pool.
        var renewRedeem = user.request("POST", "/membership/redeem",
            Map.of("code", code2, "confirmSwitch", false), true);
        assertEquals(200, renewRedeem.statusCode());
        assertEquals(initialStartsAt, json(renewRedeem).get("startsAt").asString());

        quotaLedger.plan(userId);
        assertEquals(1L, countMonthlyGrants(userId));

        var reuse = user.request("POST", "/membership/redeem",
            Map.of("code", code1, "confirmSwitch", false), true);
        assertEquals(409, reuse.statusCode());
        assertEquals("REDEMPTION_CODE_USED", json(reuse).get("code").asString());

        var listed = admin.request("GET", "/admin/membership/codes?status=REDEEMED&page=0&size=20", null, false);
        assertEquals(200, listed.statusCode());
        JsonNode listedBody = json(listed);
        assertTrue(listedBody.get("totalElements").asLong() >= 2L);
        var listedCodes = new java.util.HashMap<String, String>();
        for (JsonNode item : listedBody.get("items")) {
            listedCodes.put(item.get("code").asString(), item.get("codeMask").asString());
        }
        assertTrue(listedCodes.containsKey(code1));
        assertTrue(listedCodes.containsKey(code2));
        assertTrue(listedCodes.get(code1).contains("-****-****-"));
        assertTrue(listedCodes.get(code2).contains("-****-****-"));
    }

    private long countMonthlyGrants(UUID userId) {
        return pointGrants.selectList(
            new com.baomidou.mybatisplus.core.conditions.query.QueryWrapper<AiPointGrant>()
                .eq("user_id", userId)
                .eq("grant_type", AiPointGrant.TYPE_SUBSCRIPTION_MONTHLY)
        ).size();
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
