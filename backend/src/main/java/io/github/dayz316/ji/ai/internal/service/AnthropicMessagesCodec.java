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
 * Anthropic Messages encoding and non-streaming decoding.
 */
final class AnthropicMessagesCodec {
    private AnthropicMessagesCodec() {
    }

    static Map<String, Object> body(String model, List<Map<String, Object>> messages, List<Object> tools,
                                    boolean stream, int maxTokens) {
        var system = new StringBuilder();
        var converted = anthropicMessages(messages, system);
        var body = new LinkedHashMap<String, Object>();
        body.put("model", model);
        body.put("max_tokens", maxTokens);
        if (!system.isEmpty()) {
            body.put("system", system.toString());
        }
        body.put("messages", converted);
        if (tools != null && !tools.isEmpty()) {
            body.put("tools", anthropicTools(tools));
            body.put("tool_choice", Map.of("type", "auto"));
        }
        body.put("stream", stream);
        return body;
    }

    static AgentCompletion decodeAgent(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            ensureAnthropicCompleted(root);
            var calls = new ArrayList<ToolCall>();
            var ids = new HashSet<String>();
            var text = new StringBuilder();
            for (var block : root.path("content")) {
                var type = block.path("type").asString();
                if ("text".equals(type) && block.path("text").isString()) {
                    text.append(block.path("text").asString());
                } else if ("tool_use".equals(type)) {
                    var id = block.path("id").asString("");
                    var name = block.path("name").asString("");
                    var input = block.path("input");
                    if (!input.isObject()) {
                        throw problem(502, "AI_RESPONSE_INVALID");
                    }
                    var arguments = JSON.writeValueAsString(input);
                    validateCall(id, "function", name, arguments, ids);
                    calls.add(new ToolCall(id, "function", new FunctionCall(name, arguments)));
                }
            }
            if (text.toString().isBlank() && calls.isEmpty()) {
                throw problem(502, "AI_TOOLS_UNSUPPORTED");
            }
            var usage = root.path("usage");
            var trace = new AgentReasoning.Trace(null);
            for (var block : root.path("content")) {
                if ("thinking".equals(block.path("type").asString())) {
                    trace.append(block.path("thinking").asString(""), "THINKING");
                }
            }
            return new AgentCompletion(text.toString(), List.copyOf(calls), tokens(usage.path("input_tokens")),
                tokens(usage.path("output_tokens")), trace.value(), Map.of("anthropic_content", root.path("content")));
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static Completion decodeCompletion(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            ensureAnthropicCompleted(root);
            var usage = root.path("usage");
            return new Completion(anthropicText(root), tokens(usage.path("input_tokens")), tokens(usage.path("output_tokens")));
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static Result decodeCheck(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            ensureAnthropicCompleted(root);
            if (anthropicText(root).isBlank()) {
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
     * Converts the stored transcript to alternating Anthropic Messages turns.
     */
    static List<Object> anthropicMessages(List<Map<String, Object>> messages, StringBuilder system) {
        var turns = new ArrayList<>();
        var roles = new ArrayList<String>();
        var blocks = new ArrayList<>();
        for (var message : messages) {
            String role = Objects.toString(message.get("role"), "");
            String content = Objects.toString(message.get("content"), "");
            if ("system".equals(role)) {
                if (!content.isBlank()) {
                    if (!system.isEmpty()) {
                        system.append("\n\n");
                    }
                    system.append(content);
                }
                continue;
            }
            String target = "tool".equals(role) ? "user" : role;
            if (!"user".equals(target) && !"assistant".equals(target)) {
                continue;
            }
            var converted = new ArrayList<>();
            if ("tool".equals(role)) {
                converted.add(Map.of("type", "tool_result",
                    "tool_use_id", Objects.toString(message.get("tool_call_id"), ""),
                    "content", List.of(Map.of("type", "text", "text", content))));
            } else {
                if (!content.isBlank()) {
                    converted.add(Map.of("type", "text", "text", content));
                }
                if ("user".equals(role)) {
                    for (var image : images(message)) {
                        converted.add(Map.of("type", "image",
                            "source", Map.of("type", "base64", "media_type", image.mediaType(), "data", image.data())));
                    }
                }
            }
            if ("assistant".equals(role)) {
                for (var call : toolCalls(message)) {
                    JsonNode parsed;
                    try {
                        parsed = JSON.readTree(call.function().arguments());
                    } catch (RuntimeException ex) {
                        throw problem(502, "AI_RESPONSE_INVALID");
                    }
                    converted.add(Map.of("type", "tool_use", "id", call.id(), "name", call.function().name(), "input", parsed));
                }
            }
            if ("assistant".equals(role) && message.containsKey("anthropic_content")) {
                converted.clear();
                for (var block : JSON.valueToTree(message.get("anthropic_content"))) {
                    converted.add(block);
                }
            }
            int last = roles.size() - 1;
            if (last >= 0 && roles.get(last).equals(target) && "assistant".equals(target)) {
                @SuppressWarnings("unchecked") var existing = (List<Object>) blocks.get(last);
                existing.addAll(converted);
            } else if (last >= 0 && roles.get(last).equals(target) && "user".equals(target)) {
                // Tool results and follow-up text belong to the same user turn.
                @SuppressWarnings("unchecked") var existing = (List<Object>) blocks.get(last);
                existing.addAll(converted);
            } else {
                roles.add(target);
                blocks.add(converted);
            }
        }
        for (int i = 0; i < roles.size(); i++) {
            turns.add(Map.of("role", roles.get(i), "content", blocks.get(i)));
        }
        return turns;
    }

    static List<Object> anthropicTools(List<Object> tools) {
        var result = new ArrayList<>();
        for (var tool : tools) {
            var mapped = functionTool(tool);
            if (mapped == null) {
                continue;
            }
            var item = new LinkedHashMap<String, Object>();
            item.put("name", mapped.get("name"));
            if (mapped.get("description") != null) {
                item.put("description", mapped.get("description"));
            }
            item.put("input_schema", mapped.get("parameters"));
            result.add(item);
        }
        return result;
    }

    static void ensureAnthropicCompleted(JsonNode root) {
        if ("error".equals(root.path("type").asString())) {
            throw problem(502, "AI_UPSTREAM_FAILED");
        }
        if ("max_tokens".equals(root.path("stop_reason").asString())) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        if (!root.path("content").isArray()) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static String anthropicText(JsonNode root) {
        var text = new StringBuilder();
        for (var block : root.path("content")) {
            if ("text".equals(block.path("type").asString()) && block.path("text").isString()) {
                text.append(block.path("text").asString());
            }
        }
        return text.toString();
    }
}
