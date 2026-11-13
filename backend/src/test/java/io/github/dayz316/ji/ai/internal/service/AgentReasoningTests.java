package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AgentReasoningTests {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static String frame(String type, Map<String, Object> data) {
        var value = new LinkedHashMap<String, Object>(data);
        value.put("type", type);
        return "data: " + JSON.writeValueAsString(value) + "\n\n";
    }

    private AiUpstream.AgentCompletion read(AiModels.Protocol protocol, String wire, Sink sink) throws Exception {
        return AiProtocolStreams.read(protocol, new ByteArrayInputStream(wire.getBytes(StandardCharsets.UTF_8)), sink);
    }

    @Test
    void chatReasoningStreamsBeforeTextAndIsRetainedForToolContinuation() throws Exception {
        var sink = new Sink();
        String wire = "data: {\"choices\":[{\"delta\":{\"reasoning_content\":\"先查询\"}}]}\n\n"
            + "data: {\"choices\":[{\"delta\":{\"reasoning_content\":\"再整理\"}}]}\n\n"
            + "data: {\"choices\":[{\"delta\":{\"content\":\"答案\"},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n";
        var result = read(AiModels.Protocol.CHAT_COMPLETIONS, wire, sink);
        assertEquals(List.of("THINKING:先查询", "THINKING:再整理", "end", "text:答案", "end"), sink.events);
        assertEquals("答案", result.content());
        assertEquals("先查询再整理", result.reasoning().text());
        assertEquals("先查询再整理", result.continuation().get("reasoning_content"));
    }

    @Test
    void responsesSummaryIsNotDuplicatedByDoneAndOpaqueItemsRoundTripInOrder() throws Exception {
        var sink = new Sink();
        var item = Map.of("type", "reasoning", "id", "r1", "summary", List.of(Map.of("type", "summary_text", "text", "先核对资料")), "encrypted_content", "opaque");
        var message = Map.of("type", "message", "id", "m1", "role", "assistant", "content", List.of(Map.of("type", "output_text", "text", "答案")));
        String wire = frame("response.reasoning_summary_text.delta", Map.of("item_id", "r1", "summary_index", 0, "delta", "先核对"))
            + frame("response.reasoning_summary_text.delta", Map.of("item_id", "r1", "summary_index", 0, "delta", "资料"))
            + frame("response.reasoning_summary_text.done", Map.of("item_id", "r1", "summary_index", 0, "text", "先核对资料"))
            + frame("response.output_item.done", Map.of("output_index", 0, "item", item))
            + frame("response.output_text.delta", Map.of("delta", "答案"))
            + frame("response.completed", Map.of("response", Map.of("output", List.of(item, message))));
        var result = read(AiModels.Protocol.RESPONSES, wire, sink);
        assertEquals("先核对资料", result.reasoning().text());
        assertEquals("SUMMARY", result.reasoning().kind());
        assertFalse(sink.events.toString().contains("opaque"));
        var assistant = new LinkedHashMap<String, Object>(result.continuation());
        assistant.put("role", "assistant");
        assistant.put("content", result.content());
        var input = new ArrayList<Object>();
        AiUpstream.responsesInput(List.of(assistant), new StringBuilder(), input);
        assertEquals(JSON.valueToTree(List.of(item, message)), JSON.valueToTree(input));
    }

    @Test
    void anthropicPreservesSignaturesRedactedBlocksAndToolInputsWithoutShowingOpaqueData() throws Exception {
        var sink = new Sink();
        String wire = frame("message_start", Map.of("message", Map.of()))
            + frame("content_block_start", Map.of("index", 0, "content_block", Map.of("type", "thinking", "thinking", "")))
            + frame("content_block_delta", Map.of("index", 0, "delta", Map.of("type", "thinking_delta", "thinking", "核对资料")))
            + frame("content_block_delta", Map.of("index", 0, "delta", Map.of("type", "signature_delta", "signature", "signed-")))
            + frame("content_block_delta", Map.of("index", 0, "delta", Map.of("type", "signature_delta", "signature", "state")))
            + frame("content_block_stop", Map.of("index", 0))
            + frame("content_block_start", Map.of("index", 1, "content_block", Map.of("type", "redacted_thinking", "data", "opaque")))
            + frame("content_block_stop", Map.of("index", 1))
            + frame("content_block_start", Map.of("index", 2, "content_block", Map.of("type", "tool_use", "id", "c1", "name", "profile_get", "input", Map.of())))
            + frame("content_block_delta", Map.of("index", 2, "delta", Map.of("type", "input_json_delta", "partial_json", "{}")))
            + frame("content_block_stop", Map.of("index", 2))
            + frame("message_delta", Map.of("delta", Map.of("stop_reason", "tool_use")))
            + frame("message_stop", Map.of());
        var result = read(AiModels.Protocol.ANTHROPIC_MESSAGES, wire, sink);
        assertEquals("", result.content());
        assertEquals("核对资料", result.reasoning().text());
        assertFalse(sink.events.toString().contains("signed"));
        assertFalse(sink.events.toString().contains("opaque"));
        var assistant = new LinkedHashMap<String, Object>(result.continuation());
        assistant.put("role", "assistant");
        assistant.put("content", "");
        assistant.put("tool_calls", result.toolCalls());
        var turns = JSON.valueToTree(AiUpstream.anthropicMessages(List.of(assistant), new StringBuilder()));
        var blocks = turns.get(0).path("content");
        assertEquals(3, blocks.size());
        assertEquals("signed-state", blocks.get(0).path("signature").asString());
        assertEquals("opaque", blocks.get(1).path("data").asString());
        assertTrue(blocks.get(2).path("input").isObject());
    }

    @Test
    void partialResponsesOutputMetadataCannotEraseACompletedToolCall() throws Exception {
        String wire = frame("response.output_item.done", Map.of("output_index", 0, "item", Map.of("id", "r1", "type", "reasoning", "summary", List.of())))
            + frame("response.output_item.added", Map.of("output_index", 1, "item", Map.of("id", "f1", "type", "function_call", "call_id", "c1", "name", "profile_get")))
            + frame("response.function_call_arguments.delta", Map.of("item_id", "f1", "delta", "{}"))
            + frame("response.completed", Map.of("response", Map.of("usage", Map.of())));
        var result = read(AiModels.Protocol.RESPONSES, wire, new Sink());
        var assistant = new LinkedHashMap<String, Object>(result.continuation());
        assistant.put("role", "assistant");
        assistant.put("content", "");
        var input = new ArrayList<Object>();
        AiUpstream.responsesInput(List.of(assistant), new StringBuilder(), input);
        var values = JSON.valueToTree(input);
        assertEquals(2, values.size());
        assertEquals("c1", values.get(1).path("call_id").asString());
    }

    private static final class Sink implements AgentReasoning.Sink {
        final List<String> events = new ArrayList<>();

        public void accept(String delta) {
            events.add("text:" + delta);
        }

        public void reasoning(String delta, String kind) {
            events.add(kind + ":" + delta);
        }

        public void reasoningComplete() {
            events.add("end");
        }
    }
}
