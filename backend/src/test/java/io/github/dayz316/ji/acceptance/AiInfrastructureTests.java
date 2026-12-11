package io.github.dayz316.ji.acceptance;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import io.github.dayz316.ji.ai.internal.entity.AiDailyUsage;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyBudgetMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiDailyUsageMapper;
import io.github.dayz316.ji.ai.internal.service.AiQuotaService;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.AiUpstream;
import io.github.dayz316.ji.ai.internal.service.AiUsageService;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.*;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ActiveProfiles("dev")
@TestPropertySource(properties = {
    "AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_LIMIT_PREMIUM_BYOK=2", "app.ai.cleanup.enabled=false",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1",
    "AI_BUILTIN_API_KEY=platform-secret", "AI_BUILTIN_MODEL=test-model", "AI_LIMIT_BUILTIN_GLOBAL=2"
})
class AiInfrastructureTests extends InfrastructureTestSupport {
    @Autowired
    AiService ai;
    @Autowired
    AiUsageService usageSummary;
    @Autowired
    AiQuotaService quotas;
    @Autowired
    IdentityService identity;
    @Autowired
    MembershipService membership;
    @Autowired
    AiConnectionMapper connections;
    @Autowired
    AiDailyUsageMapper dailyUsage;
    @Autowired
    AiDailyBudgetMapper budgets;
    @MockitoBean
    AiUpstream upstream;

    private UUID user() {
        UUID id = identity.createAccount("ai_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12), "test-password-123").id;
        membership.grant(id, MembershipTier.PREMIUM, java.time.Instant.now(), null, "测试会员");
        return id;
    }

    private Connection connection(UUID user) {
        return ai.save(user, null, new Input("Personal", "https://example.com/v1", "model", "sk-user-secret"));
    }

    @Test
    void httpRequiresAuthenticationAndCsrfAndNeverReturnsCredentials() throws Exception {
        assertEquals(401, get("/api/v1/ai/settings").statusCode());
        UUID user = user();
        var c = connection(user);
        String token = identity.issueSession(user, false).accessToken();
        var cookies = new java.net.CookieManager(null, java.net.CookiePolicy.ACCEPT_ALL);
        var http = java.net.http.HttpClient.newBuilder().cookieHandler(cookies).build();
        String origin = "http://127.0.0.1:" + port + "/api/v1";
        var settings = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/settings"))
            .header("Authorization", "Bearer " + token).GET().build(), java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(200, settings.statusCode());
        assertFalse(settings.body().contains("sk-user-secret"));
        assertFalse(settings.body().contains("platform-secret"));
        assertFalse(settings.body().contains("keyCiphertext"));
        String body = jsonMapper.writeValueAsString(new Target(Source.BYOK, c.id()));
        var rejected = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/checks"))
            .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
            .POST(java.net.http.HttpRequest.BodyPublishers.ofString(body)).build(), java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(403, rejected.statusCode());
        var csrf = json(http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/auth/csrf"))
            .GET().build(), java.net.http.HttpResponse.BodyHandlers.ofString()));
        when(upstream.call(anyString(), anyString(), anyString(), eq(true), anyLong()))
            .thenThrow(new ApiProblem(502, "AI_UPSTREAM_AUTH_FAILED", "problem.ai.AI_UPSTREAM_AUTH_FAILED"));
        var failed = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/checks"))
            .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
            .header(csrf.get("headerName").asString(), csrf.get("token").asString())
            .POST(java.net.http.HttpRequest.BodyPublishers.ofString(body)).build(), java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(502, failed.statusCode());
        assertEquals("AI_UPSTREAM_AUTH_FAILED", json(failed).get("code").asString());
    }

    @Test
    void encryptsCredentialsAndIsolatesUsersAndSelection() {
        UUID a = user(), b = user();
        var c = connection(a);
        var row = connections.selectOne(new QueryWrapper<AiConnection>().eq("id", c.id()));
        assertFalse(new String(row.keyCiphertext, java.nio.charset.StandardCharsets.UTF_8).contains("sk-user-secret"));
        assertEquals(12, row.keyNonce.length);
        assertEquals(0, ai.settings(b).connections().size());
        assertThrows(ApiProblem.class, () -> ai.select(b, new Selection(Source.BYOK, c.id())));
        assertThrows(ApiProblem.class, () -> ai.delete(b, c.id()));
        assertThrows(ApiProblem.class, () -> ai.save(a, c.id(), new Input("Changed", "https://other.example/v1", "model", "")));
        ai.select(a, new Selection(Source.BYOK, c.id()));
        ai.save(a, c.id(), new Input("Renamed", c.baseUrl(), "model", ""));
        assertArrayEquals(row.keyNonce, connections.selectOne(new QueryWrapper<AiConnection>().eq("id", c.id())).keyNonce);
        ai.delete(a, c.id());
        assertEquals(Source.BUILTIN, ai.settings(a).selection().source());
        assertNull(ai.settings(a).selection().connectionId());
    }

    @Test
    void concurrentConnectionsShareDailyQuotaAndFailedRequestsConsumeAttempts() throws Exception {
        UUID user = user();
        var first = connection(user);
        var second = connection(user);
        when(upstream.call(anyString(), anyString(), anyString(), eq(false), anyLong()))
            .thenThrow(new ApiProblem(502, "TEST_FAILURE", "problem.unexpected"));
        var gate = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(8)) {
            var tasks = new ArrayList<Future<String>>();
            for (int i = 0; i < 8; i++) {
                UUID id = i % 2 == 0 ? first.id() : second.id();
                tasks.add(pool.submit(() -> {
                    gate.await();
                    try {
                        ai.models(user, new Target(Source.BYOK, id));
                        return "unexpected";
                    } catch (ApiProblem p) {
                        return p.code;
                    }
                }));
            }
            gate.countDown();
            var results = new ArrayList<String>();
            for (var task : tasks) results.add(task.get(20, TimeUnit.SECONDS));
            assertEquals(2, results.stream().filter("TEST_FAILURE"::equals).count());
            assertEquals(6, results.stream().filter("AI_QUOTA_EXCEEDED"::equals).count());
        }
        var counts = ai.usage(user).stream().filter(u -> u.source() == Source.BYOK).findFirst().orElseThrow();
        assertEquals(2, counts.attempts());
        assertEquals(2, counts.failures());
        verify(upstream, times(2)).call(anyString(), anyString(), anyString(), eq(false), anyLong());
    }

    @Test
    void remembersChecksAndInvalidatesThemAfterModelChange() {
        UUID user = user();
        var c = connection(user);
        when(upstream.call(anyString(), anyString(), anyString(), eq(true), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of(), 3L, 1L));
        ai.check(user, new Target(Source.BYOK, c.id()));
        assertNotNull(ai.settings(user).connections().getFirst().checkedAt());
        ai.save(user, c.id(), new Input("Changed", c.baseUrl(), "other-model", ""));
        assertNull(ai.settings(user).connections().getFirst().checkedAt());
        var counts = ai.usage(user).stream().filter(u -> u.source() == Source.BYOK).findFirst().orElseThrow();
        assertEquals(3L, counts.inputTokens());
        assertEquals(1L, counts.outputTokens());
    }

    @Test
    void extractsTheProviderLogoForNewOrMovedEndpoints() {
        UUID user = user();
        String logo = "data:image/png;base64," + Base64.getEncoder().encodeToString(
            new byte[]{(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 0});
        when(upstream.fetchIcon("https://example.com/v1")).thenReturn(logo);
        var c = connection(user);
        assertEquals(logo, ai.settings(user).connections().getFirst().icon());
        // Renaming or changing the model keeps the stored logo and does not look it up again.
        ai.save(user, c.id(), new Input("Renamed", c.baseUrl(), "other-model", ""));
        assertEquals(logo, ai.settings(user).connections().getFirst().icon());
        verify(upstream, times(1)).fetchIcon(anyString());
        // Moving the endpoint drops the old logo; a failed lookup just leaves it empty.
        when(upstream.fetchIcon("https://moved.example/v1")).thenReturn(null);
        ai.save(user, c.id(), new Input("Moved", "https://moved.example/v1", "model", "sk-moved-secret"));
        assertNull(ai.settings(user).connections().getFirst().icon());
    }

    @Test
    void previewRequiresCsrfReusesOnlyTheOwnersKeyAndReturnsProtocolHints() throws Exception {
        UUID owner = user();
        var stored = connection(owner);
        var captured = new java.util.concurrent.atomic.AtomicReference<String>();
        when(upstream.catalog(eq("https://example.com/v1/models"), anyString(), eq(Protocol.CHAT_COMPLETIONS), anyLong()))
            .thenAnswer(invocation -> {
                captured.set(invocation.getArgument(1));
                return List.of(new AiUpstream.ModelEntry("model-a", "Model A"));
            });
        when(upstream.catalog(eq("https://opencode.ai/inference/go/v1/models"), eq("go-key"), eq(Protocol.CHAT_COMPLETIONS), anyLong()))
            .thenReturn(List.of(new AiUpstream.ModelEntry("deepseek-v4.1-flash", "DeepSeek"),
                new AiUpstream.ModelEntry("claude-haiku-5-5", "Claude")));

        String token = identity.issueSession(owner, false).accessToken();
        var cookies = new java.net.CookieManager(null, java.net.CookiePolicy.ACCEPT_ALL);
        var http = java.net.http.HttpClient.newBuilder().cookieHandler(cookies).build();
        String origin = "http://127.0.0.1:" + port + "/api/v1";
        var preview = Map.of("baseUrl", "https://example.com/v1", "apiKey", "", "connectionId", stored.id().toString());
        var rejected = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/models/preview"))
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                .POST(java.net.http.HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(preview))).build(),
            java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(403, rejected.statusCode());
        var csrf = json(http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/auth/csrf"))
            .GET().build(), java.net.http.HttpResponse.BodyHandlers.ofString()));
        String csrfHeader = csrf.get("headerName").asString(), csrfToken = csrf.get("token").asString();
        var accepted = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/models/preview"))
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                .header(csrfHeader, csrfToken)
                .POST(java.net.http.HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(preview))).build(),
            java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(200, accepted.statusCode());
        assertEquals("sk-user-secret", captured.get());
        assertEquals("model-a", json(accepted).get("models").get(0).get("id").asString());
        assertEquals(1, ai.settings(owner).connections().size());

        // A blank key cannot be borrowed for a different origin, and another user's connection is invisible.
        var moved = Map.of("baseUrl", "https://other.example/v1", "apiKey", "", "connectionId", stored.id().toString());
        var refused = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/models/preview"))
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                .header(csrfHeader, csrfToken)
                .POST(java.net.http.HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(moved))).build(),
            java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(400, refused.statusCode());
        assertEquals("AI_KEY_REQUIRED", json(refused).get("code").asString());
        UUID other = user();
        var missing = assertThrows(ApiProblem.class, () -> ai.preview(other,
            new PreviewInput("https://example.com/v1", "", null, null, stored.id())));
        assertEquals(404, missing.status);

        // Documented model hints travel with the previewed candidates; unrelated models keep the user's protocol.
        var hints = Map.of("baseUrl", "https://opencode.ai/inference/go/openai/v1", "apiKey", "go-key",
            "protocol", "CHAT_COMPLETIONS", "modelCatalogUrl", "https://opencode.ai/inference/go/v1/models");
        var hinted = http.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(origin + "/ai/models/preview"))
                .header("Authorization", "Bearer " + identity.issueSession(other, false).accessToken())
                .header("Content-Type", "application/json").header(csrfHeader, csrfToken)
                .POST(java.net.http.HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(hints))).build(),
            java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(200, hinted.statusCode());
        var models = json(hinted).get("models");
        var deepseek = java.util.stream.StreamSupport.stream(models.spliterator(), false)
            .filter(item -> "deepseek-v4.1-flash".equals(item.get("id").asString())).findFirst().orElseThrow();
        var claude = java.util.stream.StreamSupport.stream(models.spliterator(), false)
            .filter(item -> "claude-haiku-5-5".equals(item.get("id").asString())).findFirst().orElseThrow();
        assertEquals("CHAT_COMPLETIONS", deepseek.get("protocol").asString());
        assertEquals("ANTHROPIC_MESSAGES", claude.get("protocol").asString());
        assertEquals("https://opencode.ai/inference/go/anthropic/v1", claude.get("baseUrl").asString());
        assertEquals("https://opencode.ai/inference/go/openai/v1", json(hinted).get("baseUrl").asString());
        assertEquals("https://opencode.ai/inference/go/v1/models", json(hinted).get("modelCatalogUrl").asString());
        assertTrue(ai.settings(other).connections().isEmpty());
    }

    @Test
    void openCodeGoPageIsNormalizedBeforePreviewAndUsesASessionForChecks() {
        UUID user = user();
        String base = "https://opencode.ai/zen/go/v1";
        String catalog = base + "/models";
        when(upstream.catalog(eq(catalog), eq("go-key"), eq(Protocol.ANTHROPIC_MESSAGES), anyLong()))
            .thenReturn(List.of(new AiUpstream.ModelEntry("deepseek-v4.1-flash", "DeepSeek")));
        var preview = ai.preview(user, new PreviewInput("https://opencode.ai/go", "go-key", Protocol.ANTHROPIC_MESSAGES, null, null));
        assertEquals(base, preview.baseUrl());
        assertEquals(catalog, preview.modelCatalogUrl());
        assertEquals(List.of("deepseek-v4.1-flash"), preview.models().stream().map(ModelOption::id).toList());

        var saved = ai.save(user, null, new Input("OpenCode Go", "https://opencode.ai/go", "deepseek-v4.1-flash[1M]", "go-key",
            "opencode", Protocol.ANTHROPIC_MESSAGES, catalog));
        assertEquals(base, saved.baseUrl());
        assertEquals("deepseek-v4.1-flash", saved.model());

        var session = new java.util.concurrent.atomic.AtomicReference<String>();
        when(upstream.call(eq(base), eq("go-key"), eq("deepseek-v4.1-flash"), eq(Protocol.ANTHROPIC_MESSAGES),
            eq(true), anyLong(), anyString())).thenAnswer(invocation -> {
            session.set(invocation.getArgument(6));
            return new AiUpstream.Result(List.of(), 2L, 1L);
        });
        ai.check(user, new Target(Source.BYOK, saved.id()));
        assertTrue(session.get().matches("[0-9a-f-]{36}"));
        assertNotNull(ai.settings(user).connections().getFirst().checkedAt());
    }

    @Test
    void changingTheProtocolOrCatalogInvalidatesAnOldCheckResult() {
        UUID user = user();
        var c = connection(user);
        when(upstream.call(anyString(), anyString(), anyString(), eq(true), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of(), 3L, 1L));
        ai.check(user, new Target(Source.BYOK, c.id()));
        assertNotNull(ai.settings(user).connections().getFirst().checkedAt());
        ai.save(user, c.id(), new Input("Changed", c.baseUrl(), c.model(), "", "deepseek", Protocol.RESPONSES, null));
        var updated = ai.settings(user).connections().getFirst();
        assertNull(updated.checkedAt());
        assertEquals(Protocol.RESPONSES, updated.protocol());
        assertEquals("deepseek", updated.provider());
    }

    @Test
    void updatesPersonalConnectionWithExplicitCatalogUrlAndClearsItToNull() {
        UUID user = user();
        String base = "https://opencode.ai/inference/go/openai/v1";
        String catalog = "https://opencode.ai/inference/go/v1/models";
        var saved = ai.save(user, null, new Input("OpenCode Go（套餐）", base, "deepseek-v4.1-flash",
            "first-personal-key", "opencode", Protocol.CHAT_COMPLETIONS, catalog));
        when(upstream.call(eq(base), eq("first-personal-key"), eq("deepseek-v4.1-flash"),
            eq(Protocol.CHAT_COMPLETIONS), eq(true), anyLong(), anyString()))
            .thenReturn(new AiUpstream.Result(List.of(), 2L, 1L));
        ai.check(user, new Target(Source.BYOK, saved.id()));
        assertNotNull(connections.selectById(saved.id()).checkedAt);

        ai.save(user, saved.id(), new Input("OpenCode Go（套餐）", base, "deepseek-v4.1-flash",
            "second-personal-key", "opencode", Protocol.CHAT_COMPLETIONS, catalog));
        var updatedRow = connections.selectById(saved.id());
        assertEquals(catalog, updatedRow.modelCatalogUrl);
        assertNull(updatedRow.checkedAt);
        assertNull(updatedRow.checkedModel);
        assertNull(updatedRow.checkDurationMs);
        when(upstream.call(eq(base), eq("second-personal-key"), eq("deepseek-v4.1-flash"),
            eq(Protocol.CHAT_COMPLETIONS), eq(true), anyLong(), anyString()))
            .thenReturn(new AiUpstream.Result(List.of(), 2L, 1L));
        ai.check(user, new Target(Source.BYOK, saved.id()));
        verify(upstream).call(eq(base), eq("second-personal-key"), eq("deepseek-v4.1-flash"),
            eq(Protocol.CHAT_COMPLETIONS), eq(true), anyLong(), anyString());

        ai.save(user, saved.id(), new Input("OpenCode Go（套餐）", base, "deepseek-v4.1-flash",
            "", "opencode", Protocol.CHAT_COMPLETIONS, null));
        var cleared = ai.settings(user).connections().stream()
            .filter(item -> item.id().equals(saved.id())).findFirst().orElseThrow();
        assertNull(cleared.modelCatalogUrl());
    }

    @Test
    void summarizesConnectionUsageAndKeepsDeletedSnapshots() {
        UUID user = user();
        var c = connection(user);
        when(upstream.call(anyString(), anyString(), anyString(), eq(true), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of(), 3L, 1L));
        ai.check(user, new Target(Source.BYOK, c.id()));
        when(upstream.call(anyString(), anyString(), anyString(), eq(false), anyLong()))
            .thenThrow(new ApiProblem(502, "TEST_FAILURE", "problem.unexpected"));
        assertThrows(ApiProblem.class, () -> ai.models(user, new Target(Source.BYOK, c.id())));

        var summary = usageSummary.summary(user, UsagePeriod.TODAY);
        var source = summary.sources().stream().filter(item -> item.source() == Source.BYOK).findFirst().orElseThrow();
        assertEquals(2, source.attempts());
        assertEquals(1, source.successes());
        assertEquals(1, source.failures());
        assertEquals(3L, source.inputTokens());
        assertEquals(1L, source.outputTokens());
        assertTrue(summary.tokensIncomplete());
        var row = summary.connections().stream().filter(item -> item.key().equals(c.id().toString()))
            .findFirst().orElseThrow();
        assertEquals(2, row.attempts());
        assertEquals("Personal", row.name());
        assertFalse(row.deleted());
        assertEquals(2, row.models().size());

        ai.delete(user, c.id());
        var after = usageSummary.summary(user, UsagePeriod.TODAY).connections().stream()
            .filter(item -> item.key().equals(c.id().toString())).findFirst().orElseThrow();
        assertTrue(after.deleted());
        assertEquals("Personal", after.name());
    }

    @Test
    void quotaUsesTheRecognizedEndpointAndCachesSuccessfulWindows() {
        UUID user = user();
        var c = ai.save(user, null, new Input("Kimi Code", "https://api.kimi.com/v1", "kimi-k3", "sk-kimi"));
        when(upstream.quota(eq("https://api.kimi.com/coding/v1/usages"), eq("sk-kimi"),
            eq(AiUpstream.Auth.BEARER), anyLong())).thenReturn(new AiUpstream.QuotaResponse(200,
            "{\"data\":{\"quota\":{\"usages\":{\"limit5h\":{\"usedRatio\":0.2,\"resetAt\":\"2026-11-12T08:00:00Z\"}}}}}"
                .getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        var first = quotas.view(user, c.id(), false);
        assertEquals(QuotaStatus.OK, first.status());
        assertEquals(1, first.windows().size());
        assertEquals(80, first.windows().getFirst().remainingPercent(), 0.001);
        var second = quotas.view(user, c.id(), false);
        assertEquals(first.windows(), second.windows());
        verify(upstream, times(1)).quota(anyString(), anyString(), any(), anyLong());
    }

    @Test
    void agentRoundsAndUnsavedPreviewsKeepTheirOwnAttribution() {
        UUID user = user();
        var c = connection(user);
        when(upstream.agentComplete(anyString(), anyString(), anyString(), any(), any(), anyLong()))
            .thenReturn(new AiUpstream.AgentCompletion("ok", List.of(), 2L, 1L));
        var target = new Target(Source.BYOK, c.id());
        ai.agentGenerate(user, target, List.of(), List.of(), System.nanoTime() + 5_000_000_000L);
        ai.agentGenerate(user, target, List.of(), List.of(), System.nanoTime() + 5_000_000_000L);
        var row = usageSummary.summary(user, UsagePeriod.TODAY).connections().stream()
            .filter(item -> item.key().equals(c.id().toString())).findFirst().orElseThrow();
        assertEquals(2, row.attempts());
        assertEquals(1, row.models().size());
        assertEquals(2, row.models().getFirst().attempts());
        assertEquals(4L, row.inputTokens());
        assertEquals(2L, row.outputTokens());

        when(upstream.catalog(eq("https://example.com/v1/models"), eq("sk-temp"),
            eq(Protocol.CHAT_COMPLETIONS), anyLong()))
            .thenReturn(List.of(new AiUpstream.ModelEntry("model-a", "Model A")));
        UUID previewUser = user();
        ai.preview(previewUser, new PreviewInput("https://example.com/v1", "sk-temp", null, null, null));
        var unsaved = usageSummary.summary(previewUser, UsagePeriod.TODAY).connections().stream()
            .filter(item -> item.key().equals("unsaved")).findFirst().orElseThrow();
        assertEquals(1, unsaved.attempts());
        assertEquals("*", unsaved.models().getFirst().model());
    }

    @Test
    void oldSourceTotalsRemainVisibleWithoutConnectionDetail() {
        UUID user = user();
        var row = new AiDailyUsage();
        row.userId = user;
        row.source = Source.BYOK.code();
        row.usageDate = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Shanghai"));
        row.attempts = 3L;
        row.successes = 2L;
        row.failures = 1L;
        row.inputTokens = 10L;
        row.outputTokens = 5L;
        row.points = 0L;
        dailyUsage.insert(row);
        var summary = usageSummary.summary(user, UsagePeriod.TODAY);
        var source = summary.sources().stream().filter(item -> item.source() == Source.BYOK).findFirst().orElseThrow();
        assertEquals(3, source.attempts());
        assertEquals(10L, source.inputTokens());
        assertNull(summary.detailFrom());
        assertTrue(summary.connections().stream().allMatch(item -> item.key().equals("builtin")));
    }

    @Test
    void quotaRejectsAnotherUsersConnection() {
        UUID owner = user();
        var c = connection(owner);
        UUID other = user();
        var missing = assertThrows(ApiProblem.class, () -> quotas.view(other, c.id(), false));
        assertEquals(404, missing.status);
    }

    @Test
    void builtinBudgetIsSharedAcrossUsers() throws Exception {
        // The shared test database may already contain reservations from planning tests.
        budgets.delete(new QueryWrapper<>());
        when(upstream.call(anyString(), eq("platform-secret"), anyString(), eq(false), anyLong()))
            .thenReturn(new AiUpstream.Result(List.of("test-model"), null, null));
        var users = List.of(user(), user(), user());
        int succeeded = 0, denied = 0;
        for (var user : users) {
            try {
                ai.models(user, new Target(Source.BUILTIN, null));
                succeeded++;
            } catch (ApiProblem p) {
                assertEquals("AI_QUOTA_EXCEEDED", p.code);
                denied++;
            }
        }
        assertEquals(2, succeeded);
        assertEquals(1, denied);
    }
}
