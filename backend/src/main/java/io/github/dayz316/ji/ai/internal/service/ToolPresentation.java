package io.github.dayz316.ji.ai.internal.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.*;

/**
 * User-facing projection of persisted tool records.
 */
final class ToolPresentation {
    private static final List<String> CLAIM_FIELDS = List.of("claim", "applicability", "limitations");
    private static final List<String> SOURCE_FIELDS = List.of(
        "id", "title", "url", "author", "publishedDate", "retrievedAt", "scope", "excerpt");

    private final JsonMapper json;

    ToolPresentation(JsonMapper json) {
        this.json = json;
    }

    Object arguments(String name, int state, String raw) {
        return null;
    }

    Object preview(String name, String raw) {
        if (raw == null || !"navigate".equals(name)) {
            return null;
        }
        try {
            var destination = json.readTree(raw).path("destination");
            if (destination.isString() && !destination.asString().isBlank()) {
                return Map.of("destination", destination.asString());
            }
        } catch (RuntimeException ignored) {
            // Ignore malformed historical preview payloads.
        }
        return null;
    }

    Object result(String name, int state, boolean write, String raw) {
        if (raw == null) {
            return null;
        }
        if (state == FAILED) {
            return Map.of("status", "FAILED");
        }
        if (state == SUCCEEDED && "navigate".equals(name)) {
            try {
                var data = json.readTree(raw).path("data");
                if (data.isObject() && data.path("destination").isString()) {
                    var projected = new LinkedHashMap<String, Object>();
                    projected.put("destination", data.path("destination").asString());
                    if (data.path("target").isString()) {
                        projected.put("target", data.path("target").asString());
                    }
                    if (data.path("label").isString()) {
                        projected.put("label", data.path("label").asString());
                    }
                    if (data.path("resourceId").isString()) {
                        projected.put("resourceId", data.path("resourceId").asString());
                    }
                    return Map.of("status", "SUCCEEDED", "data", projected);
                }
            } catch (RuntimeException ignored) {
                // Fall through to generic status if legacy format differs.
            }
        }
        if (state == SUCCEEDED && "research_advice".equals(name)) {
            try {
                var claims = json.readTree(raw).path("data").path("claims");
                if (claims.isArray()) {
                    return Map.of("status", "SUCCEEDED", "data",
                        Map.of("claims", claims.valueStream().map(this::claim).toList()));
                }
            } catch (RuntimeException ignored) {
                // A malformed historical record still gets the generic status below.
            }
        }
        return Map.of("status", AgentModels.state(state));
    }

    private Object claim(JsonNode node) {
        var safe = new LinkedHashMap<>(fields(node, CLAIM_FIELDS));
        var sources = node.path("sources");
        if (sources.isArray()) {
            safe.put("sources", sources.valueStream().map(value -> fields(value, SOURCE_FIELDS)).toList());
        }
        return safe;
    }

    private Map<String, Object> fields(JsonNode node, List<String> names) {
        var safe = new LinkedHashMap<String, Object>();
        for (var name : names) {
            var value = node.get(name);
            if (value != null && !value.isNull()) {
                safe.put(name, value);
            }
        }
        return safe;
    }
}
