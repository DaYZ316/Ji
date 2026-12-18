package io.github.dayz316.ji.acceptance;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiOfficialSelection;
import io.github.dayz316.ji.ai.internal.mapper.AiOfficialChannelMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiOfficialSelectionMapper;
import io.github.dayz316.ji.ai.internal.service.AiOfficialChannels;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.AiQuotaService;
import io.github.dayz316.ji.ai.internal.service.AiUpstream;
import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ActiveProfiles("dev")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=legacy-secret", "AI_BUILTIN_MODEL=legacy-model",
    "AI_LIMIT_PREMIUM_BUILTIN=1000", "AI_LIMIT_BUILTIN_GLOBAL=10000",
    "spring.datasource.hikari.maximum-pool-size=2", "spring.datasource.hikari.minimum-idle=0"
})
class OfficialAiTests extends InfrastructureTestSupport {
    @Autowired AiOfficialChannels official;
    @Autowired AiOfficialChannelMapper rows;
    @Autowired AiOfficialSelectionMapper selections;
    @Autowired AiService ai;
    @Autowired AiQuotaService quotas;
    @Autowired IdentityService identity;
    @Autowired io.github.dayz316.ji.membership.internal.service.MembershipService membership;
    @Autowired IdentityAdministration administration;
    @MockitoBean AiUpstream upstream;

    private UUID user() {
        UUID id = identity.createAccount("official_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8), "test-password-123").id;
        membership.grant(id, io.github.dayz316.ji.membership.api.MembershipTier.PREMIUM,
            java.time.Instant.now(), null, "测试会员");
        return id;
    }

    @AfterEach
    void restoreEnvironmentSelection() {
        selections.update(null, new UpdateWrapper<AiOfficialSelection>().eq("id", 1)
            .set("configured", false).set("channel_id", null));
        rows.delete(new QueryWrapper<>());
    }

    @Test
    void switchesChatAndGenerationAndExplicitDisableDoesNotRestoreEnvironment() {
        UUID user = user();
        var target = new Target(Source.BUILTIN, null);
        assertEquals("legacy-model", ai.modelOf(user, target));
        var first = official.save(null, new Input("主渠道", "https://example.com/v1", "official-a", "official-key-a"));
        var second = official.save(null, new Input("备用渠道", "https://example.com/v1", "official-b", "official-key-b",
            "custom", Protocol.RESPONSES, null));
        assertFalse(official.settings().configured());
        assertTrue(ai.settings(user).connections().stream().noneMatch(c -> c.id().equals(first.id())));
        assertEquals(404, assertThrows(ApiProblem.class,
            () -> ai.select(user, new Selection(Source.BYOK, first.id()))).status);
        var stored = rows.selectById(first.id());
        assertFalse(new String(stored.keyCiphertext, java.nio.charset.StandardCharsets.UTF_8).contains("official-key-a"));
        official.save(first.id(), new Input("更名", first.baseUrl(), first.model(), ""));
        assertArrayEquals(stored.keyNonce, rows.selectById(first.id()).keyNonce);
        assertThrows(ApiProblem.class, () -> official.save(first.id(),
            new Input("迁移", "https://other.example/v1", first.model(), "")));
        assertThrows(ApiProblem.class, () -> official.keyForPreview(first.id(), URI.create("https://other.example/v1")));

        official.select(first.id());
        assertEquals("official-a", ai.settings(user).builtin().model());
        assertEquals(409, assertThrows(ApiProblem.class, () -> official.delete(first.id())).status);
        when(upstream.agentComplete(eq(first.baseUrl()), eq("official-key-a"), eq("official-a"), any(), any(), anyLong()))
            .thenReturn(new AiUpstream.AgentCompletion("agent-ok", List.of(), 2L, 1L));
        assertEquals("agent-ok", ai.agentGenerate(user, target, List.of(), List.of(), System.nanoTime() + 5_000_000_000L).content());
        official.select(second.id());
        when(upstream.complete(eq(second.baseUrl()), eq("official-key-b"), eq("official-b"), eq(Protocol.RESPONSES), any(), anyLong()))
            .thenReturn(new AiUpstream.Completion("plan-ok", 3L, 2L));
        assertEquals("plan-ok", ai.generate(user, target, List.of(), System.nanoTime() + 5_000_000_000L, text -> text));
        assertEquals("official-b", ai.settings(user()).builtin().model());
        assertEquals(2, ai.usage(user).stream().filter(row -> row.source() == Source.BUILTIN).findFirst().orElseThrow().attempts());
        official.delete(first.id());
        official.select(null);
        assertFalse(ai.settings(user).builtin().enabled());
        assertEquals("AI_NOT_CONFIGURED", assertThrows(ApiProblem.class, () -> ai.modelOf(user, target)).code);
        assertTrue(official.settings().configured());
    }

    @Test
    void discoveryAndChecksDoNotActivateAndStaleChecksCannotOverwriteAnEdit() {
        UUID admin = user();
        var saved = official.save(null, new Input("待检查渠道", "https://example.com/v1", "official-test", "official-check-secret"));
        when(upstream.call(eq(saved.baseUrl()), eq("official-check-secret"), eq(saved.model()), eq(true), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of(), 3L, 1L));
        var result = ai.checkOfficial(admin, saved.id());
        assertEquals("official-test", result.model());
        assertNotNull(rows.selectById(saved.id()).checkedAt);
        when(upstream.catalog(eq(saved.baseUrl() + "/models"), eq("official-check-secret"), eq(Protocol.CHAT_COMPLETIONS), anyLong()))
            .thenReturn(List.of(new AiUpstream.ModelEntry("available", "Available")));
        var preview = ai.preview(admin, new PreviewInput(saved.baseUrl(), "", Protocol.CHAT_COMPLETIONS, null, saved.id()), true);
        assertEquals("available", preview.models().getFirst().id());
        assertFalse(official.settings().configured());
        var resolved = official.resolve(saved.id());
        official.save(saved.id(), new Input(saved.name(), saved.baseUrl(), "changed-model", ""));
        assertNull(rows.selectById(saved.id()).checkedAt);
        official.recordCheck(saved.id(), resolved, result);
        assertNull(rows.selectById(saved.id()).checkedAt);
    }

    @Test
    void managementRequiresAdminAndCsrfAndNeverReturnsCredentials() throws Exception {
        assertEquals(401, get("/api/v1/admin/ai/settings").statusCode());
        UUID ordinary = user(), admin = user();
        administration.promote(admin);
        String userToken = identity.issueSession(ordinary, false).accessToken();
        String adminToken = identity.issueSession(admin, false).accessToken();
        var http = HttpClient.newBuilder().cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL)).build();
        var csrf = json(http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/auth/csrf"))
            .GET().build(), HttpResponse.BodyHandlers.ofString()));
        String body = jsonMapper.writeValueAsString(new Input("管理员渠道", "https://example.com/v1", "private-model", "official-admin-secret"));
        assertEquals(403, request(http, userToken, "GET", "/settings", null, csrf).statusCode());
        assertEquals(403, request(http, userToken, "GET", "/connections/" + UUID.randomUUID() + "/quota", null, csrf).statusCode());
        assertEquals(403, request(http, userToken, "POST", "/connections/" + UUID.randomUUID() + "/icon", null, csrf).statusCode());
        assertEquals(403, request(http, userToken, "POST", "/icons/preview", "{\"baseUrl\":\"https://example.com\"}", csrf).statusCode());
        for (String method : List.of("POST", "PUT", "DELETE")) {
            String path = "POST".equals(method) ? "/connections" : "/connections/" + UUID.randomUUID();
            assertEquals(403, request(http, userToken, method, path, body, csrf).statusCode());
        }
        assertEquals(403, request(http, userToken, "PUT", "/selection", "{}", csrf).statusCode());
        assertEquals(403, request(http, userToken, "POST", "/models/preview", "{}", csrf).statusCode());
        assertEquals(403, request(http, userToken, "POST", "/connections/" + UUID.randomUUID() + "/checks", "{}", csrf).statusCode());
        assertEquals(403, request(http, adminToken, "POST", "/connections", body, null).statusCode());
        var created = request(http, adminToken, "POST", "/connections", body, csrf);
        assertEquals(201, created.statusCode());
        UUID id = UUID.fromString(json(created).get("id").asString());
        when(upstream.fetchIcon("https://example.com/v1")).thenReturn("data:image/png;base64,aWNvbg==");
        assertEquals(403, request(http, adminToken, "POST", "/connections/" + id + "/icon", null, null).statusCode());
        var icon = request(http, adminToken, "POST", "/connections/" + id + "/icon", null, csrf);
        assertEquals(200, icon.statusCode());
        assertEquals("data:image/png;base64,aWNvbg==", json(icon).get("icon").asString());
        verify(upstream).fetchIcon("https://example.com/v1");
        when(upstream.fetchIcon("https://example.com")).thenReturn("data:image/png;base64,aWNvbg==");
        assertEquals(403, request(http, adminToken, "POST", "/icons/preview", "{\"baseUrl\":\"https://example.com\"}", null).statusCode());
        var preview = request(http, adminToken, "POST", "/icons/preview", "{\"baseUrl\":\"https://example.com\"}", csrf);
        assertEquals(200, preview.statusCode());
        assertEquals("data:image/png;base64,aWNvbg==", json(preview).get("icon").asString());
        verify(upstream).fetchIcon("https://example.com");
        assertEquals(400, request(http, adminToken, "POST", "/icons/preview", "{}", csrf).statusCode());
        assertEquals(400, request(http, adminToken, "POST", "/icons/preview", "{\"baseUrl\":\"ftp://example.com\"}", csrf).statusCode());
        var quota = request(http, adminToken, "GET", "/connections/" + id + "/quota", null, csrf);
        assertEquals(200, quota.statusCode());
        assertEquals("UNSUPPORTED", json(quota).get("status").asString());
        assertFalse(quota.body().contains("official-admin-secret"));
        var response = request(http, adminToken, "GET", "/settings", null, csrf);
        assertEquals(200, response.statusCode());
        for (String secret : List.of("official-admin-secret", "keyNonce", "keyCiphertext", "keyVersion")) {
            assertFalse(response.body().contains(secret));
            assertFalse(created.body().contains(secret));
        }
        assertEquals(204, request(http, adminToken, "DELETE", "/connections/" + id, null, csrf).statusCode());
    }

    @Test
    void quotaUsesSavedOfficialKeyAndInvalidatesAfterKeyChangeWithoutConsumingUsage() {
        UUID user = user();
        var saved = official.save(null, new Input("余额渠道", "https://api.deepseek.com/v1", "deepseek-chat", "first-key"));
        when(upstream.quota(anyString(), anyString(), any(), anyLong())).thenReturn(new AiUpstream.QuotaResponse(200,
            "{\"balance_infos\":[{\"currency\":\"CNY\",\"total_balance\":\"12.50\"}]}".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        var result = quotas.viewOfficial(official, saved.id(), false);
        assertEquals("12.50", result.balances().getFirst().remaining());
        quotas.viewOfficial(official, saved.id(), true);
        verify(upstream, times(1)).quota(eq("https://api.deepseek.com/user/balance"), eq("first-key"), any(), anyLong());
        assertEquals(404, assertThrows(ApiProblem.class, () -> quotas.view(user, saved.id(), false)).status);
        official.save(saved.id(), new Input(saved.name(), saved.baseUrl(), saved.model(), "second-key"));
        quotas.viewOfficial(official, saved.id(), false);
        verify(upstream).quota(anyString(), eq("second-key"), any(), anyLong());
        assertEquals(0, ai.usage(user).stream().mapToLong(Usage::attempts).sum());
        official.delete(saved.id());
        assertEquals(404, assertThrows(ApiProblem.class, () -> quotas.viewOfficial(official, saved.id(), false)).status);
    }

    @Test
    void updatesApiKeyAndClearsCatalogOnChannelWithExplicitCatalogUrl() {
        UUID admin = user();
        String base = "https://opencode.ai/inference/go/openai/v1";
        String catalog = "https://opencode.ai/inference/go/v1/models";
        var saved = official.save(null, new Input("OpenCode Go（套餐）", base, "deepseek-v4.1-flash",
            "first-opencode-key", "opencode", Protocol.CHAT_COMPLETIONS, catalog));
        when(upstream.call(eq(base), eq("first-opencode-key"), eq("deepseek-v4.1-flash"),
            eq(Protocol.CHAT_COMPLETIONS), eq(true), anyLong(), anyString()))
            .thenReturn(new AiUpstream.Result(List.of(), 2L, 1L));
        ai.checkOfficial(admin, saved.id());
        assertNotNull(rows.selectById(saved.id()).checkedAt);

        official.save(saved.id(), new Input("OpenCode Go（套餐）", base, "deepseek-v4.1-flash",
            "second-opencode-key", "opencode", Protocol.CHAT_COMPLETIONS, catalog));
        var updated = rows.selectById(saved.id());
        assertEquals(catalog, updated.modelCatalogUrl);
        assertNull(updated.checkedAt);
        assertNull(updated.checkDurationMs);
        assertEquals("second-opencode-key", official.resolve(saved.id()).key());

        official.save(saved.id(), new Input("OpenCode Go（套餐）", base, "deepseek-v4.1-flash",
            "", "opencode", Protocol.CHAT_COMPLETIONS, null));
        var cleared = rows.selectById(saved.id());
        assertNull(cleared.modelCatalogUrl);
        assertEquals("second-opencode-key", official.resolve(saved.id()).key());
    }

    @Test
    void savesAndChecksVisionCapabilityForOfficialAndByokChannels() {
        UUID admin = user();
        UUID user = user();
        when(upstream.probeVision(anyString(), anyString(), eq("vision-model"), any(), anyLong(), any()))
            .thenReturn(true);
        when(upstream.probeVision(anyString(), anyString(), eq("text-only-model"), any(), anyLong(), any()))
            .thenReturn(false);

        var officialVision = official.save(null, new Input("识图官方", "https://example.com/v1", "vision-model", "k1"));
        assertTrue(officialVision.visionSupported());
        assertNotNull(officialVision.visionCheckedAt());
        official.select(officialVision.id());
        assertTrue(ai.plan(admin).visionEnabled());

        var officialText = official.save(officialVision.id(),
            new Input("纯文本官方", "https://example.com/v1", "text-only-model", ""));
        assertFalse(officialText.visionSupported());
        assertNotNull(officialText.visionCheckedAt());
        assertFalse(ai.plan(admin).visionEnabled());

        // Connection check refreshes visionSupported if model capabilities change.
        when(upstream.probeVision(anyString(), anyString(), eq("text-only-model"), any(), anyLong(), any()))
            .thenReturn(true);
        when(upstream.call(anyString(), anyString(), eq("text-only-model"), eq(true), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of(), 2L, 1L));
        when(upstream.call(anyString(), anyString(), eq("text-only-model"), any(), eq(true), anyLong(), any()))
            .thenReturn(new AiUpstream.Result(List.of(), 2L, 1L));
        var checkOfficial = ai.checkOfficial(admin, officialText.id());
        assertTrue(checkOfficial.visionSupported());
        assertTrue(ai.plan(admin).visionEnabled());

        // BYOK channel create, switch, and check refresh visionEnabled in plan.
        when(upstream.probeVision(anyString(), anyString(), eq("byok-text"), any(), anyLong(), any()))
            .thenReturn(false);
        var byok = ai.save(user, null, new Input("个人文本", "https://example.com/v1", "byok-text", "sk-byok-text"));
        assertFalse(byok.visionSupported());
        ai.select(user, new Selection(Source.BYOK, byok.id()));
        assertFalse(ai.plan(user).visionEnabled());

        when(upstream.probeVision(anyString(), anyString(), eq("byok-text"), any(), anyLong(), any()))
            .thenReturn(true);
        when(upstream.call(anyString(), anyString(), eq("byok-text"), eq(true), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of(), 2L, 1L));
        when(upstream.call(anyString(), anyString(), eq("byok-text"), any(), eq(true), anyLong(), any()))
            .thenReturn(new AiUpstream.Result(List.of(), 2L, 1L));
        var checkByok = ai.check(user, new Target(Source.BYOK, byok.id()));
        assertTrue(checkByok.visionSupported());
        assertTrue(ai.plan(user).visionEnabled());
    }

    private HttpResponse<String> request(HttpClient http, String token, String method, String path,
                                         String body, JsonNode csrf) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/admin/ai" + path))
            .header("Authorization", "Bearer " + token).header("Content-Type", "application/json");
        if (csrf != null) {
            request.header(csrf.get("headerName").asString(), csrf.get("token").asString());
        }
        return http.send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
            : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
}
