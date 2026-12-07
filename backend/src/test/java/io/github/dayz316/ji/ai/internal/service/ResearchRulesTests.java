package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.nio.ByteBuffer;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Flow;

import static io.github.dayz316.ji.ai.internal.service.ResearchModels.*;
import static org.junit.jupiter.api.Assertions.*;

class ResearchRulesTests {
    final JsonMapper json = JsonMapper.builder().build();
    final Source source = baseline().getFirst();

    ClaimInput claim(String id, String hash, String excerpt) {
        return new ClaimInput("按目标与经验调整", "健康成人", "摘要不能替代个体评估", List.of(new Reference(id, hash, excerpt)));
    }

    @Test
    void validAbstractCitationUsesServerMetadataAndPreservesScope() {
        var result = ResearchService.validateClaims(List.of(claim(source.id(), source.snapshotHash(), source.text())), Map.of(source.id() + ":" + source.snapshotHash(), source));
        assertEquals("ABSTRACT", result.getFirst().sources().getFirst().scope());
        assertEquals(source.url(), result.getFirst().sources().getFirst().url());
    }

    @Test
    void fabricatedOrMismatchedIdHashAndQuoteAreActionable() {
        for (var input : List.of(claim("fake", source.snapshotHash(), source.text()), claim(source.id(), "old-hash", source.text()), claim(source.id(), source.snapshotHash(), "this was not read"))) {
            var error = assertThrows(ApiProblem.class, () -> ResearchService.validateClaims(List.of(input), Map.of(source.id() + ":" + source.snapshotHash(), source)));
            assertEquals("AI_TOOL_VALIDATION_FAILED", error.code);
        }
    }

    @Test
    void videoDescriptionCannotBeCitedAsWatchedContent() {
        var s = TavilyClient.source(new Candidate("video", "教程", "https://www.youtube.com/watch?v=example", ""), json.readTree("{\"raw_content\":\"Best tutorial, subscribe\"}"), "2026-11-05T00:00:00Z");
        assertEquals("METADATA_ONLY", s.status());
        assertThrows(ApiProblem.class, () -> ResearchService.validateClaims(List.of(claim(s.id(), s.snapshotHash(), s.text())), Map.of(s.id() + ":" + s.snapshotHash(), s)));
    }

    @Test
    void explicitCaptionCuesAreReturnedAsTranscriptOnly() {
        var s = TavilyClient.source(new Candidate("video", "教程", "https://www.youtube.com/watch?v=example", ""), json.valueToTree(Map.of("raw_content", "00:00:01.000 --> 00:00:03.000\n保持动作可控")), "2026-11-05T00:00:00Z");
        assertEquals("TRANSCRIPT", s.scope());
        assertEquals("READ", s.status());
    }

    @Test
    void missingContentsRemainUnreadableAndPubmedIsOnlyAnAbstract() {
        var candidate = new Candidate("pubmed", "研究", "https://pubmed.ncbi.nlm.nih.gov/19204579/", "");
        assertEquals("UNREADABLE", TavilyClient.source(candidate, json.createObjectNode(), "today").status());
        assertEquals("ABSTRACT", TavilyClient.source(candidate, json.valueToTree(Map.of("raw_content", "Abstract")), "today").scope());
    }

    @Test
    void conflictIsPreservedForAssessmentRatherThanResolvedBySearchRank() {
        var second = baseline().getLast();
        var input = new ClaimInput("研究范围不同，无法直接判断个体最优", "健康成人", "存在人群和方案差异", List.of(new Reference(source.id(), source.snapshotHash(), source.text()), new Reference(second.id(), second.snapshotHash(), second.text())));
        var result = ResearchService.validateClaims(List.of(input), Map.of(source.id() + ":" + source.snapshotHash(), source, second.id() + ":" + second.snapshotHash(), second));
        assertEquals(2, result.getFirst().sources().size());
        assertEquals(input.limitations(), result.getFirst().limitations());
    }

    @Test
    void abstractQueryRejectsRawChatFieldsAndDoesNotContainIdentity() {
        try (var factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(null, null, null, null, null, null, null, factory.getValidator(), json);
            assertThrows(AgentTools.InvalidArguments.class, () -> tools.decode("research_search", "{\"topic\":\"REST_INTERVALS\",\"query\":\"姓名与病史\"}"));
            var input = (Search) tools.decode("research_search", "{\"topic\":\"REST_INTERVALS\",\"population\":\"BEGINNERS\"}");
            assertTrue(TavilyClient.query(input).contains("rest intervals"));
        }
        assertFalse(TavilyClient.publicUrl("http://localhost/"));
        assertFalse(TavilyClient.publicUrl("https://127.0.0.1/"));
        assertFalse(TavilyClient.publicUrl("https://user:secret@example.com/"));
        assertTrue(TavilyClient.publicUrl(source.url()));
    }

    @Test
    void responseBodyLimitCancelsBeforeAccumulatingUnboundedContent() {
        var subscriber = new TavilyClient.LimitedBody();
        var cancelled = new boolean[1];
        subscriber.onSubscribe(new Flow.Subscription() {
            public void request(long n) {
            }

            public void cancel() {
                cancelled[0] = true;
            }
        });
        subscriber.onNext(List.of(ByteBuffer.wrap(new byte[1_048_577])));
        assertTrue(cancelled[0]);
        assertThrows(CompletionException.class, () -> subscriber.getBody().toCompletableFuture().join());
    }

    @Test
    void deadlineIncludesAnUnfinishedBodyAndCancelsItWithoutRetry() {
        var http = org.mockito.Mockito.mock(java.net.http.HttpClient.class);
        var pending = new CompletableFuture<java.net.http.HttpResponse<byte[]>>();
        org.mockito.Mockito.when(http.sendAsync(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class), org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<byte[]>>any())).thenReturn(pending);
        var error = assertThrows(TavilyClient.ProviderFailure.class, () -> new TavilyClient(json, http).request("extract", "fake-test-key", Map.of(), java.time.Duration.ofMillis(10)));
        assertEquals("RESEARCH_TIMEOUT", error.code);
        assertTrue(pending.isCancelled());
        org.mockito.Mockito.verify(http, org.mockito.Mockito.times(1)).sendAsync(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class), org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<byte[]>>any());
    }

    @Test
    void unavailableProviderCreditsHaveAnActionableCodeWithoutRetry() {
        var http = org.mockito.Mockito.mock(java.net.http.HttpClient.class);
        @SuppressWarnings("unchecked") var response = (java.net.http.HttpResponse<byte[]>) org.mockito.Mockito.mock(java.net.http.HttpResponse.class);
        org.mockito.Mockito.when(response.statusCode()).thenReturn(402);
        org.mockito.Mockito.when(http.sendAsync(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class), org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<byte[]>>any())).thenReturn(CompletableFuture.completedFuture(response));
        var error = assertThrows(TavilyClient.ProviderFailure.class, () -> new TavilyClient(json, http).request("search", "fake-test-key", Map.of(), java.time.Duration.ofSeconds(1)));
        assertEquals("RESEARCH_PROVIDER_CREDITS", error.code);
        org.mockito.Mockito.verify(http, org.mockito.Mockito.times(1)).sendAsync(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class), org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<byte[]>>any());
    }
}
