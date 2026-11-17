package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;
import static org.junit.jupiter.api.Assertions.*;

class AiQuotaServiceTests {
    private static byte[] body(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }

    private static AiConnection connection(String url) {
        var connection = new AiConnection();
        connection.baseUrl = url;
        return connection;
    }

    private static QuotaView view(String provider, String text) {
        return AiQuotaService.parse(provider, 200, body(text));
    }

    private static QuotaWindow window(QuotaView view, String key) {
        return view.windows().stream().filter(item -> item.key().equals(key)).findFirst().orElseThrow();
    }

    @Test
    void openCodeUsesConsumedPercentAndKeepsOnlyReturnedWindows() {
        var view = view("opencode-go", """
            {"usage":{"rolling":{"status":"ok","percent":40,"resetsAt":"2026-11-12T04:00:00Z"},
            "weekly":{"status":"rate-limited","percent":70,"resetsAt":"2026-11-18T00:00:00Z"}}}
            """);
        assertEquals(QuotaStatus.OK, view.status());
        assertEquals(2, view.windows().size());
        assertEquals(60, window(view, "rolling").remainingPercent(), 0.001);
        assertEquals(40, window(view, "rolling").usedPercent(), 0.001);
        assertEquals(30, window(view, "weekly").remainingPercent(), 0.001);
        assertTrue(window(view, "weekly").limited());
        assertEquals(Instant.parse("2026-11-18T00:00:00Z"), window(view, "weekly").resetsAt());
    }

    @Test
    void minimaxPrefersTheChatModelAndTreatsUsageCountAsRemaining() {
        var view = view("minimax", """
            {"base_resp":{"status_code":0},"data":{"model_remains":[
            {"model_name":"speech","current_interval_total_count":0},
            {"model_name":"general","current_interval_total_count":100,"current_interval_usage_count":30,
             "current_interval_remaining_percent":30,"current_interval_status":1,"end_time":1763000000,
             "current_weekly_total_count":1000,"current_weekly_usage_count":250,
             "current_weekly_remaining_percent":25,"current_weekly_status":1,"weekly_end_time":1763600000}]}}
            """);
        assertEquals(QuotaStatus.OK, view.status());
        assertEquals("general", window(view, "5h").model());
        assertEquals(30, window(view, "5h").remainingPercent(), 0.001);
        assertEquals(70, window(view, "5h").usedPercent(), 0.001);
        assertEquals(25, window(view, "weekly").remainingPercent(), 0.001);
        assertEquals(Instant.ofEpochSecond(1763000000), window(view, "5h").resetsAt());
    }

    @Test
    void minimaxUnlimitedWindowHasNoRemainingValue() {
        var view = view("minimax", """
            {"data":{"model_remains":[{"model_name":"general","current_interval_total_count":100,
            "current_interval_usage_count":0,"current_interval_status":3,"current_interval_remaining_percent":100}]}}
            """);
        assertEquals(QuotaStatus.OK, view.status());
        assertTrue(window(view, "5h").unlimited());
        assertNull(window(view, "5h").remainingPercent());
    }

    @Test
    void zhipuMatchesUnitAndNumberAndInvertsUsedPercentage() {
        var view = view("zhipu", """
            {"code":200,"data":{"level":"lite","limits":[
            {"type":"TOKENS_LIMIT","unit":3,"number":5,"percentage":25,"nextResetTime":1778753640304},
            {"type":"TOKENS_LIMIT","unit":6,"number":1,"percentage":50},
            {"type":"TIME_LIMIT","unit":5,"number":1,"percentage":10,"nextResetTime":1781345721976},
            {"type":"TOKENS_LIMIT","unit":4,"number":2,"percentage":90}]}}
            """);
        assertEquals("lite", view.plan());
        assertEquals(3, view.windows().size());
        assertEquals(75, window(view, "5h").remainingPercent(), 0.001);
        assertEquals(50, window(view, "weekly").remainingPercent(), 0.001);
        assertEquals(90, window(view, "mcp").remainingPercent(), 0.001);
        assertEquals(Instant.ofEpochMilli(1778753640304L), window(view, "5h").resetsAt());
    }

    @Test
    void kimiReadsTheCamelCaseQuotaEnvelopeAndFractionalRatios() {
        var view = view("kimi", """
            {"code":0,"data":{"kind":"coding","quota":{"usages":{
            "limit5h":{"resetAt":"2026-11-12T08:00:00Z","usedRatio":0.2},
            "limit7d":{"resetAt":1763600000,"usedRatio":0.5}}}}}
            """);
        assertEquals(QuotaStatus.OK, view.status());
        assertEquals(80, window(view, "5h").remainingPercent(), 0.001);
        assertEquals(50, window(view, "weekly").remainingPercent(), 0.001);
        assertEquals(Instant.parse("2026-11-12T08:00:00Z"), window(view, "5h").resetsAt());
        assertEquals(Instant.ofEpochSecond(1763600000), window(view, "weekly").resetsAt());
    }

    @Test
    void kimiReadsTheLegacyLimitEnvelopeAndWindowUnits() {
        var view = view("kimi", """
            {"usage":{"limit":100,"used":25,"resetTime":1763000000},
             "limits":[{"window":{"duration":300,"timeUnit":"TIME_UNIT_MINUTE"},
             "detail":{"limit":100,"used":40,"resetTime":1763000000}}]}
            """);
        assertEquals(2, view.windows().size());
        assertEquals(75, window(view, "weekly").remainingPercent(), 0.001);
        assertEquals(60, window(view, "5h").remainingPercent(), 0.001);
    }

    @Test
    void statusMappingDistinguishesSubscriptionAuthAndAvailability() {
        assertEquals(QuotaStatus.AUTH_FAILED, AiQuotaService.parse("kimi", 401, body("{}")).status());
        assertEquals(QuotaStatus.NO_SUBSCRIPTION, AiQuotaService.parse("opencode-go", 403, body("{}")).status());
        assertEquals(QuotaStatus.AUTH_FAILED, AiQuotaService.parse("kimi", 403, body("{}")).status());
        assertEquals(QuotaStatus.UNSUPPORTED, AiQuotaService.parse("zhipu", 404, body("{}")).status());
        assertEquals(QuotaStatus.UNAVAILABLE, AiQuotaService.parse("zhipu", 429, body("{}")).status());
        assertEquals(QuotaStatus.NO_SUBSCRIPTION, view("opencode-go", "{\"usage\":{}}").status());
        assertEquals(QuotaStatus.UNAVAILABLE, view("opencode-go", "not-json").status());
    }

    @Test
    void recognitionUsesTheActualHostAndPathNotTheProviderLabel() {
        assertNotNull(AiQuotaService.recognize(connection("https://opencode.ai/inference/go/openai/v1")));
        assertNull(AiQuotaService.recognize(connection("https://opencode.ai/inference/openai/v1")));
        assertEquals("moonshot-cn", AiQuotaService.recognize(connection("https://api.moonshot.cn/v1")).provider());
        assertNull(AiQuotaService.recognize(connection("https://api.deepseek.com.evil.test/v1")));
        assertNull(AiQuotaService.recognize(connection("http://api.deepseek.com/v1")));
        assertNull(AiQuotaService.recognize(connection("https://api.deepseek.com:8443/v1")));
        assertEquals("kimi", AiQuotaService.recognize(connection("https://api.kimi.com/v1")).provider());
        assertEquals("minimax", AiQuotaService.recognize(connection("https://api.minimax.io/v1")).provider());
        assertEquals("zhipu", AiQuotaService.recognize(connection("https://open.bigmodel.cn/api/paas/v4")).provider());
        var bailian = AiQuotaService.recognize(connection("https://coding.dashscope.aliyuncs.com/apps/anthropic/v1"));
        assertEquals("bailian", bailian.provider());
        assertEquals("https://bailian.console.aliyun.com", bailian.consoleUrl());
        assertNull(AiQuotaService.recognize(connection("https://dashscope.aliyuncs.com/compatible-mode/v1")));
        assertNull(AiQuotaService.recognize(connection("https://example.com/v1")));
    }

    @Test
    void balancesKeepDecimalPrecisionAndNeverInventAQuotaPercentage() {
        var deepseek = view("deepseek", """
            {"balance_infos":[{"currency":"CNY","total_balance":"100.1234567890123456789",
            "granted_balance":"0","topped_up_balance":"100.1234567890123456789"},
            {"currency":"USD","total_balance":"0"}]}
            """);
        assertEquals(QuotaStatus.OK, deepseek.status());
        assertTrue(deepseek.windows().isEmpty());
        assertEquals(2, deepseek.balances().size());
        assertEquals("100.1234567890123456789", deepseek.balances().getFirst().remaining());
        assertEquals("0", deepseek.balances().get(1).remaining());
        var moonshot = view("moonshot-intl", """
            {"data":{"available_balance":-1.25,"cash_balance":0,"voucher_balance":0}}
            """);
        assertEquals("USD", moonshot.balances().getFirst().currency());
        assertEquals("-1.25", moonshot.balances().getFirst().remaining());
        assertEquals(QuotaStatus.UNAVAILABLE, view("moonshot-cn", "{\"data\":{}}").status());
        assertEquals(QuotaStatus.UNAVAILABLE, view("deepseek", "{\"balance_infos\":[]}").status());
    }

    @Test
    void openRouterUsesExplicitKeyRemainingAndDistinguishesZeroUnlimitedAndMissing() {
        var limited = view("openrouter", "{\"data\":{\"limit\":100,\"limit_remaining\":25}}");
        assertEquals(25, limited.windows().getFirst().remainingPercent());
        assertEquals(0, view("openrouter", "{\"data\":{\"limit\":0,\"limit_remaining\":0}}")
            .windows().getFirst().remainingPercent());
        assertTrue(view("openrouter", "{\"data\":{\"limit\":null}}")
            .windows().getFirst().unlimited());
        assertEquals(QuotaStatus.UNAVAILABLE, view("openrouter", "{\"data\":{\"limit\":100}}").status());
    }
}
