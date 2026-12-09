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
            if (Thread.currentThread().isInterrupted()) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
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
            var state = consumeChunk(chunk, calls, content, reasoning, text, finished);
            if (state.input() != null) {
                input = state.input();
            }
            if (state.output() != null) {
                output = state.output();
            }
            finished = state.finished();
        }
        if (!done && !data.isEmpty()) {
            String chunk = data.toString();
            data.setLength(0);
            if ("[DONE]".equals(chunk)) {
                done = true;
            } else {
                var state = consumeChunk(chunk, calls, content, reasoning, text, finished);
                if (state.input() != null) {
                    input = state.input();
                }
                if (state.output() != null) {
                    output = state.output();
                }
                finished = state.finished();
            }
        }
        boolean hasOutput = !content.isEmpty() || !calls.isEmpty() || reasoning.value() != null;
        if (!done && !finished && !hasOutput) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        var wire = new ArrayList<>();
        for (var call : calls.values()) {
            var item = new LinkedHashMap<String, Object>();
            item.put("id", call.id.toString());
            item.put("type", call.type == null || call.type.isBlank() ? "function" : call.type);
            item.put("function", Map.of("name", call.name.toString(), "arguments", call.arguments.isEmpty() ? "{}" : call.arguments.toString()));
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

    private static ChunkState consumeChunk(String chunk, TreeMap<Integer, Call> calls, StringBuilder content,
                                           AgentReasoning.Trace reasoning, Consumer<String> text, boolean finished) {
        Long input = null, output = null;
        try {
            var root = JSON.readTree(chunk);
            if (root.has("error") && !root.path("error").isNull()) {
                throw AiUpstream.streamError(root.path("error").isObject() ? root.path("error") : root);
            }
            var usage = root.path("usage");
            if (usage.path("prompt_tokens").isIntegralNumber()) {
                input = usage.path("prompt_tokens").asLong();
            }
            if (usage.path("completion_tokens").isIntegralNumber()) {
                output = usage.path("completion_tokens").asLong();
            }
            var choices = root.path("choices");
            if (choices.isMissingNode() || choices.isNull()) {
                return new ChunkState(input, output, finished);
            }
            if (!choices.isArray()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            if (choices.isEmpty()) {
                return new ChunkState(input, output, finished);
            }
            var choice = choices.get(0);
            var delta = choice.path("delta");
            if (delta.isObject()) {
                if (delta.has("tool_calls") && !delta.path("tool_calls").isNull() && !delta.path("tool_calls").isArray()) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                if (delta.path("reasoning_content").isString()) {
                    reasoning.append(delta.path("reasoning_content").asString(), "THINKING");
                }
                if (delta.path("content").isString()) {
                    String value = delta.path("content").asString();
                    if (!value.isEmpty()) {
                        reasoning.finish();
                        content.append(value);
                        text.accept(value);
                    }
                }
                for (var part : delta.path("tool_calls")) {
                    reasoning.finish();
                    var index = part.path("index");
                    int idx = index.isIntegralNumber() ? index.asInt() : calls.size();
                    if (idx < 0 || idx >= 64) {
                        throw problem(502, "AI_RESPONSE_INVALID");
                    }
                    var call = calls.computeIfAbsent(idx, i -> new Call());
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
            }
            if (!choice.path("finish_reason").isNull() && !choice.path("finish_reason").isMissingNode()) {
                String reason = choice.path("finish_reason").asString("");
                if (!reason.isBlank()) {
                    finished = true;
                }
            }
            return new ChunkState(input, output, finished);
        } catch (io.github.dayz316.ji.shared.api.ApiProblem ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    private static BufferedReader boundedReader(InputStream body) {
        var bounded = new FilterInputStream(body) {
            int count;

            private void add(int size) {
                count += Math.max(0, size);
                if (count > 2_097_152) {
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

    private record ChunkState(Long input, Long output, boolean finished) {
    }

    private static final class Call {
        final StringBuilder id = new StringBuilder(), name = new StringBuilder(), arguments = new StringBuilder();
        String type = "function";
    }
}
