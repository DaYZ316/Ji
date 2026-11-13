package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiModels.Protocol;
import io.github.dayz316.ji.ai.internal.service.AiUpstream.AgentCompletion;
import io.github.dayz316.ji.ai.internal.service.AiUpstream.Completion;
import io.github.dayz316.ji.ai.internal.service.AiUpstream.ModelEntry;
import io.github.dayz316.ji.ai.internal.service.AiUpstream.Result;
import io.github.dayz316.ji.shared.api.ApiProblem;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static io.github.dayz316.ji.ai.internal.service.AiCodecSupport.JSON;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Protocol selection only: each wire format lives in its own codec.
 */
final class AiProtocolCodec {
    private AiProtocolCodec() {
    }

    static Map<String, Object> body(Protocol protocol, String model, List<Map<String, Object>> messages,
                                    List<Object> tools, boolean stream, int maxTokens) {
        return switch (protocol) {
            case CHAT_COMPLETIONS -> ChatCompletionsCodec.body(model, messages, tools, stream, maxTokens);
            case RESPONSES -> ResponsesCodec.body(model, messages, tools, stream, maxTokens);
            case ANTHROPIC_MESSAGES -> AnthropicMessagesCodec.body(model, messages, tools, stream, maxTokens);
        };
    }

    static AgentCompletion decodeAgent(Protocol protocol, byte[] bytes) {
        return switch (protocol) {
            case CHAT_COMPLETIONS -> ChatCompletionsCodec.decodeAgent(bytes);
            case RESPONSES -> ResponsesCodec.decodeAgent(bytes);
            case ANTHROPIC_MESSAGES -> AnthropicMessagesCodec.decodeAgent(bytes);
        };
    }

    static Completion decodeCompletion(Protocol protocol, byte[] bytes) {
        return switch (protocol) {
            case CHAT_COMPLETIONS -> ChatCompletionsCodec.decodeCompletion(bytes);
            case RESPONSES -> ResponsesCodec.decodeCompletion(bytes);
            case ANTHROPIC_MESSAGES -> AnthropicMessagesCodec.decodeCompletion(bytes);
        };
    }

    static Result decodeCheck(Protocol protocol, byte[] bytes) {
        return switch (protocol) {
            case CHAT_COMPLETIONS -> ChatCompletionsCodec.decodeCheck(bytes);
            case RESPONSES -> ResponsesCodec.decodeCheck(bytes);
            case ANTHROPIC_MESSAGES -> AnthropicMessagesCodec.decodeCheck(bytes);
        };
    }

    static List<ModelEntry> decodeModels(Protocol protocol, int status, byte[] bytes) {
        if (status < 200 || status >= 300) {
            throw AiHttpErrors.httpError(status, bytes);
        }
        if (bytes.length > 1_048_576) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        try {
            var root = JSON.readTree(bytes);
            var data = root.path("data");
            if (!data.isArray()) {
                throw problem(502, "AI_PROTOCOL_UNSUPPORTED");
            }
            var models = new LinkedHashMap<String, ModelEntry>();
            for (var item : data) {
                var id = item.path("id");
                if (!id.isString() || id.asString().isBlank() || id.asString().length() > 255) {
                    continue;
                }
                String name = id.asString();
                var label = protocol == Protocol.ANTHROPIC_MESSAGES ? item.path("display_name") : item.path("name");
                if (label.isString() && !label.asString().isBlank() && label.asString().length() <= 255) {
                    name = label.asString();
                }
                models.putIfAbsent(id.asString(), new ModelEntry(id.asString(), name));
            }
            return models.values().stream().sorted(Comparator.comparing(ModelEntry::id)).toList();
        } catch (ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    static ApiProblem httpError(int status, byte[] bytes) {
        return AiHttpErrors.httpError(status, bytes);
    }
}
