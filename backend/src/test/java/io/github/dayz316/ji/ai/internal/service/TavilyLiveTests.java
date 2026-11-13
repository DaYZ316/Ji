package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.ResearchModels.*;
import static org.junit.jupiter.api.Assertions.*;

/**
 * Explicit opt-in: exactly two provider requests, no application database or model call.
 */
class TavilyLiveTests {
    @Test
    @EnabledIfEnvironmentVariable(named = "JI_TAVILY_SMOKE_TEST", matches = "true")
    void actualSearchAndContentsReturnAReadablePublicSnapshot() throws Exception {
        String key = System.getenv("TAVILY_API_KEY");
        assertNotNull(key, "请在进程环境安全配置 TAVILY_API_KEY");
        assertFalse(key.isBlank());
        var json = JsonMapper.builder().build();
        var client = new TavilyClient(json);
        var search = client.request("search", key, Map.of("query", TavilyClient.query(new Search(Topic.REST_INTERVALS, null, Population.HEALTHY_ADULTS)), "search_depth", "basic", "max_results", 3), Duration.ofSeconds(30));
        var result = search.path("results").valueStream().filter(r -> TavilyClient.publicUrl(r.path("url").asString(""))).findFirst().orElseThrow(() -> new AssertionError("真实搜索没有可读公开来源；保留未验收状态"));
        var candidate = new Candidate(UUID.randomUUID().toString(), result.path("title").asString(), result.path("url").asString(), "");
        var contents = client.request("extract", key, Map.of("urls", List.of(candidate.url()), "extract_depth", "basic"), Duration.ofSeconds(30));
        var read = contents.path("results").valueStream().filter(r -> candidate.url().equals(r.path("url").asString())).findFirst().orElseThrow(() -> new AssertionError("真实正文未返回对应URL"));
        var source = TavilyClient.source(candidate, read, Instant.now().toString());
        assertEquals("READ", source.status(), "简介或不可读结果不能算真实读取验收");
        assertFalse(source.text().isBlank());
        Files.createDirectories(Path.of("target"));
        Files.writeString(Path.of("target/tavily-live-verification.json"), json.writerWithDefaultPrettyPrinter().writeValueAsString(Map.of("supplierRequests", 2, "source", source, "boundary", "只验证真实搜索/正文接口和范围，不证明结论科学正确或生产配置已生效")));
    }
}
