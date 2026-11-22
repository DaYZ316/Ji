package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiUpstream.*;
import io.github.dayz316.ji.shared.api.ApiProblem;
import tools.jackson.databind.JsonNode;

import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AiCodecSupport.*;
import static io.github.dayz316.ji.ai.internal.service.AiCodecSupport.tokens;
import static io.github.dayz316.ji.ai.internal.service.AiCodecSupport.validateCall;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * OpenAI Responses encoding and non-streaming decoding.
 */
final class ResponsesCodec {
    private ResponsesCodec() {
    }

    static Map<String, Object> body(String model, List<Map<String, Object>> messages, List<Object> tools,
                                    boolean stream, int maxTokens) {
        var instructions = new StringBuilder();
        var input = new ArrayList<>();
        responsesInput(messages, instructions, input);
        var body = new LinkedHashMap<String, Object>();
        body.put("model", model);
        body.put("input", input);
        body.put("store", false);
        if (!instructions.isEmpty()) {
            body.put("instructions", instructions.toString());
        }
        if (tools != null && !tools.isEmpty()) {
            body.put("tools", responsesTools(tools));
            body.put("tool_choice", "auto");
        }
        body.put("stream", stream);
        body.put("max_output_tokens", maxTokens);
        return body;
    }

    static AgentCompletion decodeAgent(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            ensureCompletedResponse(root);
            var calls = responseCalls(root);
            var text = responseText(root);
            if (text.isBlank() && calls.isEmpty()) {
                throw problem(502, "AI_TOOLS_UNSUPPORTED");
            }
            var usage = root.path("usage");
            var trace = new AgentReasoning.Trace(null);
            for (var item : root.path("output")) {
                if ("reasoning".equals(item.path("type").asString())) {
                    for (var part : item.path("summary")) {
                        trace.append(part.path("text").asString(""), "SUMMARY");
                    }
                }
            }
            return new AgentCompletion(text, List.copyOf(calls), tokens(usage.path("input_tokens")),
                tokens(usage.path("output_tokens")), trace.value(), Map.of("responses_output", root.path("output")));
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static Completion decodeCompletion(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            ensureCompletedResponse(root);
            var usage = root.path("usage");
            return new Completion(responseText(root), tokens(usage.path("input_tokens")), tokens(usage.path("output_tokens")));
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static Result decodeCheck(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            ensureCompletedResponse(root);
            if (responseText(root).isBlank()) {
                throw problem(502, "AI_MODEL_UNAVAILABLE");
            }
            var usage = root.path("usage");
            return new Result(List.of(), tokens(usage.path("input_tokens")), tokens(usage.path("output_tokens")));
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    /**
     * Converts the stored transcript to Responses input items without server-side state.
     */
    static void responsesInput(List<Map<String, Object>> messages, StringBuilder instructions, List<Object> input) {
        for (var message : messages) {
            String role = Objects.toString(message.get("role"), "");
            String content = Objects.toString(message.get("content"), "");
            switch (role) {
                case "system" -> {
                    if (!content.isBlank()) {
                        if (!instructions.isEmpty()) {
                            instructions.append("\n\n");
                        }
                        instructions.append(content);
                    }
                }
                case "user" -> {
                    var images = images(message);
                    if (images.isEmpty()) {
                        input.add(Map.of("role", "user", "content", content));
                    } else {
                        var parts = new ArrayList<>();
                        if (!content.isBlank()) {
                            parts.add(Map.of("type", "input_text", "text", content));
                        }
                        for (var image : images) {
                            parts.add(Map.of("type", "input_image", "image_url", dataUrl(image)));
                        }
                        input.add(Map.of("role", "user", "content", parts));
                    }
                }
                case "assistant" -> {
                    if (message.containsKey("responses_output")) {
                        for (var item : JSON.valueToTree(message.get("responses_output"))) {
                            input.add(item);
                        }
                        break;
                    }
                    if (!content.isBlank()) {
                        input.add(Map.of("role", "assistant", "content", content));
                    }
                    for (var call : toolCalls(message)) {
                        input.add(Map.of("type", "function_call", "call_id", call.id(),
                            "name", call.function().name(), "arguments", call.function().arguments()));
                    }
                }
                case "tool" -> input.add(Map.of("type", "function_call_output",
                    "call_id", Objects.toString(message.get("tool_call_id"), ""), "output", content));
                default -> {
                }
            }
        }
    }

    static List<Object> responsesTools(List<Object> tools) {
        var result = new ArrayList<>();
        for (var tool : tools) {
            var mapped = functionTool(tool);
            if (mapped != null) {
                result.add(mapped);
            }
        }
        return result;
    }

    static void ensureCompletedResponse(JsonNode root) {
        if (!root.path("output").isArray()) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        var status = root.path("status").asString();
        if (incomplete(root) || "max_output_tokens".equals(root.path("incomplete_details").path("reason").asString())) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        if ("failed".equals(status) || "cancelled".equals(status)) {
            throw problem(502, "AI_UPSTREAM_FAILED");
        }
    }

    static boolean incomplete(JsonNode root) {
        var details = root.path("incomplete_details");
        return "incomplete".equals(root.path("status").asString())
            || (!details.isMissingNode() && !details.isNull());
    }

    static String responseText(JsonNode root) {
        var text = new StringBuilder();
        for (var item : root.path("output")) {
            if (!"message".equals(item.path("type").asString())) {
                continue;
            }
            for (var part : item.path("content")) {
                if ("output_text".equals(part.path("type").asString()) && part.path("text").isString()) {
                    text.append(part.path("text").asString());
                }
            }
        }
        return text.toString();
    }

    static List<ToolCall> responseCalls(JsonNode root) {
        var calls = new ArrayList<ToolCall>();
        var ids = new HashSet<String>();
        for (var item : root.path("output")) {
            if (!"function_call".equals(item.path("type").asString())) {
                continue;
            }
            var id = item.path("call_id").asString(item.path("id").asString(""));
            var name = item.path("name").asString("");
            var arguments = item.path("arguments").asString("{}");
            validateCall(id, "function", name, arguments, ids);
            calls.add(new ToolCall(id, "function", new FunctionCall(name, arguments)));
        }
        return calls;
    }
}
