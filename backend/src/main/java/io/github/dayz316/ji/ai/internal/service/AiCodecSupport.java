package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiUpstream.FunctionCall;
import io.github.dayz316.ji.ai.internal.service.AiUpstream.ToolCall;
import io.github.dayz316.ji.shared.api.ApiProblem;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Small protocol-neutral helpers shared by the three wire-format codecs.
 */
final class AiCodecSupport {
    static final JsonMapper JSON = JsonMapper.builder().build();

    private AiCodecSupport() {
    }

    static Long tokens(JsonNode node) {
        return node.isIntegralNumber() && node.canConvertToLong() && node.asLong() >= 0 ? node.asLong() : null;
    }

    static void validateCall(String id, String type, String name, String arguments, Set<String> ids) {
        if (id == null || id.isBlank() || id.length() > 200 || !ids.add(id) || !"function".equals(type)
            || name == null || name.isBlank() || name.length() > 80 || arguments == null
            || !JSON.readTree(arguments).isObject()) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static List<ToolCall> toolCalls(Map<String, Object> message) {
        if (!(message.get("tool_calls") instanceof List<?> list)) {
            return List.of();
        }
        var calls = new ArrayList<ToolCall>();
        for (var item : list) {
            if (!(item instanceof Map<?, ?> call)) {
                continue;
            }
            var function = call.get("function");
            if (!(function instanceof Map<?, ?> body)) {
                continue;
            }
            calls.add(new ToolCall(Objects.toString(call.get("id"), ""),
                Objects.toString(call.get("type"), "function"),
                new FunctionCall(Objects.toString(body.get("name"), ""), Objects.toString(body.get("arguments"), "{}"))));
        }
        return calls;
    }

    static Map<String, Object> functionTool(Object tool) {
        if (!(tool instanceof Map<?, ?> outer)) {
            return null;
        }
        if (!(outer.get("function") instanceof Map<?, ?> function)) {
            return null;
        }
        var mapped = new java.util.LinkedHashMap<String, Object>();
        mapped.put("type", "function");
        mapped.put("name", function.get("name"));
        if (function.get("description") != null) {
            mapped.put("description", function.get("description"));
        }
        mapped.put("parameters", function.get("parameters"));
        return mapped;
    }

    static Map<String, String> roles(String role, String content) {
        return Map.of("role", role, "content", content);
    }

    static List<Image> images(Map<String, Object> message) {
        if (!(message.get("images") instanceof List<?> list)) {
            return List.of();
        }
        var result = new ArrayList<Image>();
        for (var item : list) {
            if (item instanceof Map<?, ?> map) {
                String mediaType = Objects.toString(map.get("mediaType"), "");
                String data = Objects.toString(map.get("data"), "");
                if (!mediaType.isBlank() && !data.isBlank()) {
                    result.add(new Image(mediaType, data));
                }
            }
        }
        return result;
    }

    static String dataUrl(Image image) {
        return "data:" + image.mediaType() + ";base64," + image.data();
    }

    record Image(String mediaType, String data) {
    }

    static ApiProblem invalidResponse() {
        return problem(502, "AI_RESPONSE_INVALID");
    }
}
