package io.github.dayz316.ji.ai.internal.service;

import tools.jackson.databind.json.JsonMapper;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.Consumer;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Parses OpenAI-compatible SSE, including function arguments split across arbitrary chunks.
 */
final class AgentStreamDecoder {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    static AiUpstream.AgentCompletion read(InputStream body, Consumer<String> text) throws IOException {
        var reader = boundedReader(body);
        var calls = new TreeMap<Integer, Call>();
        var content = new StringBuilder();
        var data = new StringBuilder();
        var reasoning = new AgentReasoning.Trace(text);
        Long input = null, output = null;
        boolean done = false, finished = false;
        String line;
        while ((line = reader.readLine()) != null) {
            if (!line.isEmpty()) {
                if (line.startsWith("data:")) {
                    if (!data.isEmpty()) {
                        data.append('\n');
                    }
                    data.append(line.substring(5).stripLeading());
                }
                continue;
            }
            if (data.isEmpty()) {
                continue;
            }
            String chunk = data.toString();
            data.setLength(0);
            if ("[DONE]".equals(chunk)) {
                done = true;
                break;
            }
            try {
                var root = JSON.readTree(chunk);
                if (root.has("error")) {
                    throw problem(502, "AI_UPSTREAM_FAILED");
                }
                var usage = root.path("usage");
                if (usage.path("prompt_tokens").isIntegralNumber()) {
                    input = usage.path("prompt_tokens").asLong();
                }
                if (usage.path("completion_tokens").isIntegralNumber()) {
                    output = usage.path("completion_tokens").asLong();
                }
                var choices = root.path("choices");
                if (!choices.isArray()) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                if (choices.isEmpty()) {
                    continue;
                }
                var choice = choices.get(0);
                var delta = choice.path("delta");
                if (finished) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                if (!delta.isObject() || (delta.has("tool_calls") && !delta.path("tool_calls").isNull() && !delta.path("tool_calls").isArray())) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                if (delta.path("reasoning_content").isString()) {
                    reasoning.append(delta.path("reasoning_content").asString(), "THINKING");
                }
                if (delta.path("content").isString()) {
                    if (!delta.path("content").asString().isEmpty()) {
                        reasoning.finish();
                    }
                    String value = delta.path("content").asString();
                    content.append(value);
                    if (!value.isEmpty()) {
                        text.accept(value);
                    }
                }
                for (var part : delta.path("tool_calls")) {
                    reasoning.finish();
                    var index = part.path("index");
                    if (!index.isIntegralNumber() || index.asInt() < 0 || index.asInt() >= 24) {
                        throw problem(502, "AI_RESPONSE_INVALID");
                    }
                    var call = calls.computeIfAbsent(index.asInt(), i -> new Call());
                    if (part.path("id").isString()) {
                        call.id.append(part.path("id").asString());
                    }
                    if (part.path("type").isString()) {
                        call.type = part.path("type").asString();
                    }
                    if (part.path("function").path("name").isString()) {
                        call.name.append(part.path("function").path("name").asString());
                    }
                    if (part.path("function").path("arguments").isString()) {
                        call.arguments.append(part.path("function").path("arguments").asString());
                    }
                }
                if (!choice.path("finish_reason").isNull() && !choice.path("finish_reason").isMissingNode()) {
                    String reason = choice.path("finish_reason").asString();
                    if (!Set.of("stop", "tool_calls").contains(reason)) {
                        throw problem(502, "AI_RESPONSE_INVALID");
                    }
                    finished = true;
                }
            } catch (io.github.dayz316.ji.shared.api.ApiProblem ex) {
                throw ex;
            } catch (RuntimeException ex) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
        }
        if (!done || !finished) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        var wire = new ArrayList<>();
        for (var call : calls.values()) {
            var item = new LinkedHashMap<String, Object>();
            item.put("id", call.id.toString());
            item.put("type", call.type);
            item.put("function", Map.of("name", call.name.toString(), "arguments", call.arguments.toString()));
            wire.add(item);
        }
        var usage = new LinkedHashMap<String, Object>();
        usage.put("prompt_tokens", input);
        usage.put("completion_tokens", output);
        var result = AiUpstream.decodeAgent(200, JSON.writeValueAsBytes(Map.of("choices", List.of(Map.of("message", Map.of("content", content.toString(), "tool_calls", wire))), "usage", usage)));
        reasoning.finish();
        AiUpstream.Reasoning reasoningValue = reasoning.value();
        return new AiUpstream.AgentCompletion(result.content(), result.toolCalls(), result.input(), result.output(), reasoningValue,
            reasoningValue == null ? Map.of() : Map.of("reasoning_content", reasoningValue.text()));
    }

    private static BufferedReader boundedReader(InputStream body) {
        var bounded = new FilterInputStream(body) {
            int count;

            private void add(int size) {
                count += Math.max(0, size);
                if (count > 1_048_576) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
            }

            @Override
            public int read() throws IOException {
                int value = in.read();
                add(value < 0 ? 0 : 1);
                return value;
            }

            @Override
            public int read(byte[] b, int off, int len) throws IOException {
                int n = in.read(b, off, len);
                add(n);
                return n;
            }
        };
        return new BufferedReader(new InputStreamReader(bounded, StandardCharsets.UTF_8));
    }

    private static final class Call {
        final StringBuilder id = new StringBuilder(), name = new StringBuilder(), arguments = new StringBuilder();
        String type;
    }
}
