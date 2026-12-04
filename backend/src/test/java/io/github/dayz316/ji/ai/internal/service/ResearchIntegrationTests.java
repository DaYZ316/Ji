package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.entity.AiResearchCache;
import io.github.dayz316.ji.ai.internal.entity.AiToolCall;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiResearchCacheMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiToolCallMapper;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static io.github.dayz316.ji.ai.internal.service.ResearchModels.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ActiveProfiles("dev")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = {"AI_ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "AI_BUILTIN_ENABLED=true", "AI_BUILTIN_BASE_URL=https://example.com/v1", "AI_BUILTIN_API_KEY=test-only", "AI_BUILTIN_MODEL=test",
    "AI_RESEARCH_ENABLED=true", "TAVILY_API_KEY=not-a-real-key", "AI_RESEARCH_USER_DAILY=2"})
class ResearchIntegrationTests extends InfrastructureTestSupport {
    @Autowired
    ResearchService research;
    @Autowired
    TaskService tasks;
    @Autowired
    IdentityService identity;
    @Autowired
    MembershipService membership;
    @Autowired
    AiPlanOperationMapper operations;
    @Autowired
    AiToolCallMapper calls;
    @Autowired
    AiResearchCacheMapper cache;
    @MockitoBean
    TavilyClient tavily;

    @BeforeEach
    void resetProvider() {
        reset(tavily);
    }

    AgentModels.Context context() {
        var user = identity.createAccount("research_" + UUID.randomUUID().toString().replace("-", "").substring(0, 10), "test-password-123").id;
        membership.grant(user, MembershipTier.MEMBER, Instant.now(), null, "测试会员");
        var task = tasks.create(user, new TaskModels.Create(UUID.randomUUID(), 0, TaskModels.TaskType.AGENT, null, null, null));
        var operation = UUID.randomUUID();
        tasks.submit(user, task.id(), new PlanningModels.TurnInput(operation, task.version(), "训练依据测试"));
        return new AgentModels.Context(user, task.id(), operation, false);
    }

    void record(AgentModels.Context ctx, String name, Object result) {
        var call = new AiToolCall();
        call.id = UUID.randomUUID();
        call.userId = ctx.user();
        call.taskId = ctx.task();
        call.operationId = ctx.operation();
        call.callId = call.id.toString();
        call.sequence = calls.selectList(new com.baomidou.mybatisplus.core.conditions.query.QueryWrapper<AiToolCall>().eq("operation_id", ctx.operation())).size();
        call.name = name;
        call.arguments = "{}";
        call.result = jsonMapper.writeValueAsString(Map.of("status", "OK", "data", result));
        call.state = AgentModels.SUCCEEDED;
        call.revision = 0L;
        call.createdAt = Instant.now();
        call.updatedAt = call.createdAt;
        calls.insert(call);
    }

    Candidate candidate(AgentModels.Context ctx, String url) {
        var candidate = new Candidate(UUID.randomUUID().toString(), "资料", url, "");
        record(ctx, "research_search", new Outcome<>("OK", "", "", List.of(candidate)));
        return candidate;
    }

    @Test
    void concurrentReservationsNeverExceedPersonalQuotaAndFailuresConsumeIt() throws Exception {
        var ctx = context();
        when(tavily.request(anyString(), anyString(), any(), any())).thenThrow(new TavilyClient.ProviderFailure("RESEARCH_TIMEOUT"));
        var gate = new CountDownLatch(1);
        var results = new ArrayList<String>();
        try (var pool = Executors.newFixedThreadPool(8)) {
            var futures = new ArrayList<Future<String>>();
            for (int i = 0; i < 8; i++)
                futures.add(pool.submit(() -> {
                    gate.await();
                    return research.search(ctx, new Search(Topic.REST_INTERVALS, null, null)).code();
                }));
            gate.countDown();
            for (var future : futures) results.add(future.get(20, TimeUnit.SECONDS));
        }
        assertEquals(2, results.stream().filter("RESEARCH_TIMEOUT"::equals).count());
        assertEquals(6, results.stream().filter("RESEARCH_QUOTA"::equals).count());
        verify(tavily, times(2)).request(anyString(), anyString(), any(), any());
        assertEquals(2, operations.selectById(ctx.operation()).researchSearches);
    }

    @Test
    void cacheExpiryRefreshesWhileHistoricalCitationSnapshotRemainsUsable() {
        var ctx = context();
        var candidate = candidate(ctx, "https://example.org/research-" + UUID.randomUUID());
        var old = new Source(candidate.id(), hash("old abstract"), candidate.title(), candidate.url(), "author", "2020", "2026-01-01T00:00:00Z", "ABSTRACT", "READ", "old abstract");
        var cached = new AiResearchCache();
        cached.urlHash = hash(candidate.url());
        cached.url = candidate.url();
        cached.snapshot = jsonMapper.writeValueAsString(old);
        cached.contentHash = old.snapshotHash();
        cached.retrievedAt = Instant.now().minus(Duration.ofDays(9));
        cached.expiresAt = Instant.now().minusSeconds(1);
        cache.insert(cached);
        record(ctx, "research_read", new Outcome<>("OK", "", "", List.of(old)));
        when(tavily.request(eq("extract"), anyString(), any(), any())).thenReturn(jsonMapper.valueToTree(Map.of("results", List.of(Map.of("url", candidate.url(), "raw_content", "new content")))));
        var fresh = research.read(ctx, new Read(List.of(candidate.id())));
        assertEquals("new content", fresh.sources().getFirst().text());
        assertNotEquals(old.snapshotHash(), fresh.sources().getFirst().snapshotHash());
        assertEquals(1, research.validate(ctx, List.of(new ClaimInput("历史结论", "当时范围", "旧资料可能过期", List.of(new Reference(old.id(), old.snapshotHash(), old.text()))))).size());
        research.read(ctx, new Read(List.of(candidate.id())));
        verify(tavily, times(1)).request(eq("extract"), anyString(), any(), any());
    }

    @Test
    void onlyOwnedSearchSourcesCanBeReadAndOnlyOwnedReadSnapshotsCanBeCited() {
        var ctx = context();
        var other = context();
        var candidate = candidate(ctx, "https://example.org/private-search");
        assertThrows(ApiProblem.class, () -> research.read(other, new Read(List.of(candidate.id()))));
        var source = TavilyClient.source(candidate, jsonMapper.valueToTree(Map.of("raw_content", "actual evidence")), Instant.now().toString());
        record(ctx, "research_read", new Outcome<>("OK", "", "", List.of(source)));
        var claim = new ClaimInput("建议", "条件", "局限", List.of(new Reference(source.id(), source.snapshotHash(), source.text())));
        assertEquals(1, research.validate(ctx, List.of(claim)).size());
        assertThrows(ApiProblem.class, () -> research.validate(other, List.of(claim)));
        verifyNoInteractions(tavily);
    }

    @Test
    void documentAndTimeLimitsRejectBeforeCallingTheProvider() {
        var ctx = context();
        var id = candidate(ctx, "https://example.org/limit").id();
        operations.update(null, new com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper<AiPlanOperation>().eq("id", ctx.operation()).set("research_documents", 6));
        assertEquals("RESEARCH_TURN_LIMIT", research.read(ctx, new Read(List.of(id))).code());
        operations.update(null, new com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper<AiPlanOperation>().eq("id", ctx.operation()).set("research_millis", 90000));
        assertEquals("RESEARCH_TURN_LIMIT", research.search(ctx, new Search(Topic.PROGRESSION, null, null)).code());
        verifyNoInteractions(tavily);
    }

    @Test
    void modelCannotRetryProviderFailureWithinTheSameTurn() {
        var ctx = context();
        record(ctx, "research_search", new Outcome<>("ERROR", "RESEARCH_TIMEOUT", "timeout", List.of()));
        var call = calls.selectList(new com.baomidou.mybatisplus.core.conditions.query.QueryWrapper<AiToolCall>().eq("operation_id", ctx.operation())).getFirst();
        call.state = AgentModels.FAILED;
        call.result = jsonMapper.writeValueAsString(Map.of("status", "ERROR", "code", "RESEARCH_TIMEOUT"));
        calls.updateById(call);
        assertEquals("RESEARCH_STOPPED", research.search(ctx, new Search(Topic.PROGRESSION, null, null)).code());
        verifyNoInteractions(tavily);
    }

    @Test
    void mixedReadableAndMissingContentReturnsPartialWithoutInventingText() {
        var ctx = context();
        var first = candidate(ctx, "https://example.org/partial-" + UUID.randomUUID());
        var second = candidate(ctx, "https://example.org/missing-" + UUID.randomUUID());
        when(tavily.request(eq("extract"), anyString(), any(), any())).thenReturn(jsonMapper.valueToTree(Map.of("results", List.of(Map.of("url", first.url(), "raw_content", "readable extract")))));
        var result = research.read(ctx, new Read(List.of(first.id(), second.id())));
        assertEquals("PARTIAL", result.status());
        assertEquals("RESEARCH_UNREADABLE", result.code());
        assertEquals(1, result.sources().stream().filter(s -> s.status().equals("READ")).count());
        assertEquals("", result.sources().stream().filter(s -> s.id().equals(second.id())).findFirst().orElseThrow().text());
    }
}
