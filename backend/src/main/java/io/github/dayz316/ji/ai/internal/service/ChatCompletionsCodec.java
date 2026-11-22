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
 * OpenAI-compatible Chat Completions encoding and non-streaming decoding.
 */
final class ChatCompletionsCodec {
    private ChatCompletionsCodec() {
    }

    static Map<String, Object> body(String model, List<Map<String, Object>> messages, List<Object> tools,
                                    boolean stream, int maxTokens) {
        var body = new LinkedHashMap<String, Object>();
        body.put("model", model);
        body.put("messages", messages.stream().map(message -> {
            var filtered = new LinkedHashMap<String, Object>();
            for (String field : List.of("role", "content", "tool_calls", "tool_call_id", "reasoning_content")) {
                if (message.containsKey(field)) {
                    filtered.put(field, message.get(field));
                }
            }
            var images = images(message);
            if (!images.isEmpty() && "user".equals(Objects.toString(message.get("role"), ""))) {
                var parts = new ArrayList<Map<String, Object>>();
                String content = Objects.toString(message.get("content"), "");
                if (!content.isBlank()) {
                    parts.add(Map.of("type", "text", "text", content));
                }
                for (var image : images) {
                    parts.add(Map.of("type", "image_url",
                        "image_url", Map.of("url", dataUrl(image), "detail", "auto")));
                }
                filtered.put("content", parts);
            }
            return filtered;
        }).toList());
        if (tools != null && !tools.isEmpty()) {
            body.put("tools", tools);
            body.put("tool_choice", "auto");
        }
        body.put("stream", stream);
        body.put("max_tokens", maxTokens);
        return body;
    }

    static AgentCompletion decodeAgent(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            var choices = root.path("choices");
            if (!choices.isArray() || choices.isEmpty()) {
                throw problem(502, "AI_TOOLS_UNSUPPORTED");
            }
            var choice = choices.get(0);
            var message = choice.path("message");
            if ("length".equals(choice.path("finish_reason").asString()) || !message.isObject()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            var calls = new ArrayList<ToolCall>();
            var ids = new HashSet<String>();
            if (message.has("tool_calls") && !message.path("tool_calls").isNull() && !message.path("tool_calls").isArray()) {
                throw problem(502, "AI_TOOLS_UNSUPPORTED");
            }
            for (var node : message.path("tool_calls")) {
                var call = JSON.treeToValue(node, ToolCall.class);
                validateCall(call.id(), call.type(), call.function() == null ? null : call.function().name(),
                    call.function() == null ? null : call.function().arguments(), ids);
                calls.add(call);
            }
            var content = message.path("content").isString() ? message.path("content").asString() : "";
            if (content.isBlank() && calls.isEmpty()) {
                throw problem(502, "AI_TOOLS_UNSUPPORTED");
            }
            return new AgentCompletion(content, List.copyOf(calls),
                tokens(root.path("usage").path("prompt_tokens")), tokens(root.path("usage").path("completion_tokens")),
                message.path("reasoning_content").asString("").isEmpty() ? null
                    : new Reasoning(message.path("reasoning_content").asString(), "THINKING", "COMPLETE"),
                message.path("reasoning_content").isString()
                    ? Map.of("reasoning_content", message.path("reasoning_content").asString()) : Map.of());
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static Completion decodeCompletion(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            if ("length".equals(root.path("choices").path(0).path("finish_reason").asString())) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            return new Completion(root.path("choices").path(0).path("message").path("content").asString(),
                tokens(root.path("usage").path("prompt_tokens")), tokens(root.path("usage").path("completion_tokens")));
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static Result decodeCheck(byte[] bytes) {
        try {
            var root = JSON.readTree(bytes);
            if (!root.path("choices").isArray() || root.path("choices").isEmpty()
                || !root.path("choices").get(0).path("message").isObject()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            var message = root.path("choices").get(0).path("message");
            if (!message.path("content").isString() || message.path("content").asString().isBlank()) {
                throw problem(502, "AI_MODEL_UNAVAILABLE");
            }
            return new Result(List.of(), tokens(root.path("usage").path("prompt_tokens")),
                tokens(root.path("usage").path("completion_tokens")));
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static JsonNode root(byte[] bytes) {
        return JSON.readTree(bytes);
    }
}
