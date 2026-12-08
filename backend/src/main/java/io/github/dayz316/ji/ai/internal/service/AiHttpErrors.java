package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.Locale;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Stable, small upstream error taxonomy; never returns response bodies or request secrets.
 */
public final class AiHttpErrors {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private AiHttpErrors() {
    }

    public static ApiProblem httpError(int status, byte[] bytes) {
        return switch (status) {
            case 401 -> problem(502, "AI_UPSTREAM_AUTH_FAILED");
            case 403 -> problem(502, "AI_UPSTREAM_PERMISSION_DENIED");
            case 404, 405 -> problem(502, "AI_PROTOCOL_UNSUPPORTED");
            case 408, 504 -> problem(504, "AI_UPSTREAM_TIMEOUT");
            case 429 -> rateLimitError(bytes);
            case 529 -> problem(502, "AI_UPSTREAM_RATE_LIMITED");
            case 400, 422 -> requestError(bytes);
            default -> problem(502, "AI_UPSTREAM_FAILED");
        };
    }

    private static ApiProblem rateLimitError(byte[] bytes) {
        var fields = extractError(bytes);
        String all = fields.combinedLower();
        if (all.contains("authentication") || all.contains("invalid_api_key") || all.contains("unauthorized")) {
            return problem(502, "AI_UPSTREAM_AUTH_FAILED");
        }
        if (all.contains("insufficient_quota") || all.contains("credit balance") || all.contains("billing")
            || all.contains("out of credits")) {
            return problem(502, "AI_UPSTREAM_PERMISSION_DENIED");
        }
        return problem(502, "AI_UPSTREAM_RATE_LIMITED");
    }

    private static ApiProblem requestError(byte[] bytes) {
        var fields = extractError(bytes);
        return classify(fields.type(), fields.code(), fields.param(), fields.message());
    }

    private static ErrorFields extractError(byte[] bytes) {
        String type = "", code = "", param = "", message = "";
        if (bytes == null || bytes.length == 0) {
            return new ErrorFields(type, code, param, message);
        }
        try {
            var root = JSON.readTree(bytes);
            var error = root.path("error");
            if (error.isObject()) {
                type = error.path("type").asString("");
                code = error.path("code").asString("");
                param = error.path("param").asString("");
                message = error.path("message").asString("");
            } else {
                type = root.path("type").asString("");
                code = root.path("code").asString("");
                param = root.path("param").asString("");
                message = root.path("message").asString("");
            }
        } catch (RuntimeException ignored) {
            // A non-JSON error body only affects classification.
        }
        return new ErrorFields(type, code, param, message);
    }

    private record ErrorFields(String type, String code, String param, String message) {
        String combinedLower() {
            return (type + " " + code + " " + param + " " + message).toLowerCase(Locale.ROOT);
        }
    }

    public static ApiProblem classify(String type, String code, String param, String message) {
        String all = (type + " " + code + " " + param + " " + message).toLowerCase(Locale.ROOT);
        if (all.contains("authentication") || all.contains("invalid_api_key") || all.contains("unauthorized")) {
            return problem(502, "AI_UPSTREAM_AUTH_FAILED");
        }
        if (all.contains("permission") || all.contains("insufficient_quota") || all.contains("billing")
            || all.contains("credit balance") || all.contains("quota")) {
            return problem(502, "AI_UPSTREAM_PERMISSION_DENIED");
        }
        if (code.contains("model_not_found") || all.contains("model_not_found") || all.contains("model_not_supported")
            || (all.contains("model") && (all.contains("not found") || all.contains("does not exist")
            || all.contains("not available") || all.contains("unsupported") || all.contains("invalid model")))) {
            return problem(502, "AI_MODEL_UNAVAILABLE");
        }
        if ((all.contains("stream") || all.contains("sse")) && (all.contains("unsupported") || all.contains("not supported"))) {
            return problem(502, "AI_STREAM_UNSUPPORTED");
        }
        if ((all.contains("tool") || all.contains("function")) && (all.contains("unsupported") || all.contains("not supported"))) {
            return problem(502, "AI_TOOLS_UNSUPPORTED");
        }
        return problem(502, "AI_REQUEST_INVALID");
    }

    public static ApiProblem streamError(JsonNode error) {
        if (error == null || !error.isObject()) {
            return problem(502, "AI_UPSTREAM_FAILED");
        }
        return classify(error.path("type").asString(""), error.path("code").asString(""),
            error.path("param").asString(""), error.path("message").asString(""));
    }
}
