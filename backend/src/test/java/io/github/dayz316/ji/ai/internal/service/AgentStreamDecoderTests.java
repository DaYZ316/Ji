package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AgentStreamDecoderTests {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private String frame(Object value) {
        return "data: " + JSON.writeValueAsString(value) + "\n\n";
    }

    private String chunk(Map<String, Object> delta, String finish) {
        var choice = new LinkedHashMap<String, Object>();
        choice.put("delta", delta);
        choice.put("finish_reason", finish);
        return frame(Map.of("choices", List.of(choice)));
    }

    private AiUpstream.AgentCompletion decode(String wire, List<String> text) throws IOException {
        return AgentStreamDecoder.read(new ByteArrayInputStream(wire.getBytes(StandardCharsets.UTF_8)), text::add);
    }

    @Test
    void textAndArgumentsAreAssembledSeparatelyFromVisibleReasoningAndUsageIsOptional() throws Exception {
        String wire = chunk(Map.of("content", "今天", "reasoning_content", "不应展示的内部推理"), null)
            + chunk(Map.of("content", "轻松一点", "tool_calls", List.of(Map.of("index", 0, "id", "call-", "type", "function", "function", Map.of("name", "plan_", "arguments", "{\"pa")))), null)
            + chunk(Map.of("tool_calls", List.of(Map.of("index", 0, "id", "1", "function", Map.of("name", "list", "arguments", "ge\":0,\"size\":3}")))), "tool_calls") + "data: [DONE]\n\n";
        var deltas = new ArrayList<String>();
        var result = decode(wire, deltas);
        assertEquals(List.of("今天", "轻松一点"), deltas);
        assertEquals("今天轻松一点", result.content());
        assertEquals("不应展示的内部推理", result.reasoning().text());
        assertEquals(result.reasoning().text(), result.continuation().get("reasoning_content"));
        assertEquals("call-1", result.toolCalls().getFirst().id());
        assertEquals("plan_list", result.toolCalls().getFirst().function().name());
        assertEquals("{\"page\":0,\"size\":3}", result.toolCalls().getFirst().function().arguments());
        assertNull(result.input());
    }

    @Test
    void toolOnlyStreamAndUsageTrailerAreAccepted() throws Exception {
        String wire = chunk(Map.of("tool_calls", List.of(Map.of("index", 0, "id", "c", "type", "function", "function", Map.of("name", "profile_get", "arguments", "{}")))), "tool_calls")
            + frame(Map.of("choices", List.of(), "usage", Map.of("prompt_tokens", 12, "completion_tokens", 3))) + "data: [DONE]\n\n";
        var result = decode(wire, new ArrayList<>());
        assertEquals("", result.content());
        assertEquals(12L, result.input());
    }

    @Test
    void lengthTruncationAndEofWithoutDoneKeepPartialTextWhileRejectingInvalidToolCalls() throws Exception {
        var truncated = decode(chunk(Map.of("content", "被截断"), "length") + "data: [DONE]\n\n", new ArrayList<>());
        assertEquals("被截断", truncated.content());

        var eofPartial = decode(chunk(Map.of("content", "流式部分输出"), null), new ArrayList<>());
        assertEquals("流式部分输出", eofPartial.content());

        String unfinished = chunk(Map.of("tool_calls", List.of(Map.of("index", 0, "id", "c", "type", "function", "function", Map.of("name", "plan_delete", "arguments", "{")))), "tool_calls");
        for (String wire : List.of(unfinished, unfinished + "data: [DONE]\n\n", "data: invalid\n\n", ":" + "x".repeat(2_097_153)))
            assertThrows(ApiProblem.class, () -> decode(wire, new ArrayList<>()));
    }
}
