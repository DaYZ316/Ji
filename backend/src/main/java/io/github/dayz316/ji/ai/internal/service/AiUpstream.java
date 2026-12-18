package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.service.AiModels.Protocol;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.apache.hc.client5.http.DnsResolver;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.function.Consumer;
import java.util.zip.CRC32;
import java.util.zip.Deflater;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Orchestration facade for model discovery, checks, generation and agent calls. Wire formats live
 * in protocol codecs, outbound HTTP in {@link AiHttpTransport}, and icons in {@link AiIconService}.
 */
@Component
public class AiUpstream {
    public static final DnsResolver PUBLIC_DNS = AiAddressPolicy.PUBLIC_DNS;
    private static final int MAX_BODY = 1_048_576;
    private static final String VISION_PROBE_PNG_BASE64 = createSolidRedPngBase64(32, 32);
    private static final String VISION_PROBE_PROMPT =
        "What is the main color of this image? Reply with one word only (for example: red, blue, green).";
    private final AiHttpTransport transport;
    private final AiIconService icons;
    private final AiAddressPolicy addresses;

    @Autowired
    public AiUpstream(AiHttpTransport transport, AiIconService icons, AiAddressPolicy addresses) {
        this.transport = transport;
        this.icons = icons;
        this.addresses = addresses;
    }

    /**
     * Test/support constructor: no hidden executor or HTTP client; the caller owns the executor.
     */
    public AiUpstream(AiProperties.Upstream properties, ExecutorService workers) {
        var full = new AiProperties(null, properties, null, null, null, null, null, null, null);
        this.addresses = new AiAddressPolicy(full);
        this.transport = new AiHttpTransport(workers, properties, addresses);
        this.icons = new AiIconService(addresses, workers);
    }

    private static List<Map<String, Object>> plainMessages(List<Message> messages) {
        return messages.stream().map(message -> {
            var body = new java.util.LinkedHashMap<String, Object>();
            body.put("role", message.role());
            body.put("content", message.content());
            if (message.images() != null && !message.images().isEmpty()) {
                body.put("images", message.images().stream()
                    .map(image -> Map.<String, Object>of("mediaType", image.mediaType(), "data", image.base64Data()))
                    .toList());
            }
            return (Map<String, Object>) body;
        }).toList();
    }

    static String endpoint(String baseUrl, Protocol protocol) {
        String base = AiPresets.apiBaseUrl(baseUrl);
        return base + switch (protocol) {
            case CHAT_COMPLETIONS -> "/chat/completions";
            case RESPONSES -> "/responses";
            case ANTHROPIC_MESSAGES -> "/messages";
        };
    }

    static AgentCompletion decodeAgent(int status, byte[] bytes) {
        return decodeAgent(Protocol.CHAT_COMPLETIONS, status, bytes);
    }

    static AgentCompletion decodeAgent(Protocol protocol, int status, byte[] bytes) {
        return AiProtocolCodec.decodeAgent(protocol, validated(status, bytes));
    }

    static Completion decodeCompletion(int status, byte[] bytes) {
        return decodeCompletion(Protocol.CHAT_COMPLETIONS, status, bytes);
    }

    static Completion decodeCompletion(Protocol protocol, int status, byte[] bytes) {
        return AiProtocolCodec.decodeCompletion(protocol, validated(status, bytes));
    }

    static Result decode(int status, byte[] bytes, boolean check) {
        return decode(Protocol.CHAT_COMPLETIONS, status, bytes, check);
    }

    static Result decode(Protocol protocol, int status, byte[] bytes, boolean check) {
        if (!check) {
            return new Result(AiProtocolCodec.decodeModels(protocol, status, bytes).stream().map(ModelEntry::id).toList(), null, null);
        }
        return AiProtocolCodec.decodeCheck(protocol, validated(status, bytes));
    }

    private static byte[] validated(int status, byte[] bytes) {
        if (status < 200 || status >= 300) {
            throw AiHttpErrors.httpError(status, bytes);
        }
        if (bytes.length > MAX_BODY) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        return bytes;
    }

    static ApiProblem httpError(int status, byte[] bytes) {
        return AiHttpErrors.httpError(status, bytes);
    }

    static ApiProblem classify(String type, String code, String param, String message) {
        return AiHttpErrors.classify(type, code, param, message);
    }

    static ApiProblem streamError(JsonNode error) {
        return AiHttpErrors.streamError(error);
    }

    static boolean incomplete(JsonNode root) {
        return ResponsesCodec.incomplete(root);
    }

    static void ensureCompletedResponse(JsonNode root) {
        ResponsesCodec.ensureCompletedResponse(root);
    }

    static String responseText(JsonNode root) {
        return ResponsesCodec.responseText(root);
    }

    static List<ToolCall> responseCalls(JsonNode root) {
        return ResponsesCodec.responseCalls(root);
    }

    static void ensureAnthropicCompleted(JsonNode root) {
        AnthropicMessagesCodec.ensureAnthropicCompleted(root);
    }

    static String anthropicText(JsonNode root) {
        return AnthropicMessagesCodec.anthropicText(root);
    }

    static List<Object> responsesTools(List<Object> tools) {
        return ResponsesCodec.responsesTools(tools);
    }

    static void responsesInput(List<Map<String, Object>> messages, StringBuilder instructions, List<Object> input) {
        ResponsesCodec.responsesInput(messages, instructions, input);
    }

    static List<Object> anthropicMessages(List<Map<String, Object>> messages, StringBuilder system) {
        return AnthropicMessagesCodec.anthropicMessages(messages, system);
    }

    static List<Object> anthropicTools(List<Object> tools) {
        return AnthropicMessagesCodec.anthropicTools(tools);
    }

    static void validateCall(String id, String type, String name, String arguments, java.util.Set<String> ids) {
        AiCodecSupport.validateCall(id, type, name, arguments, ids);
    }

    static Long tokens(JsonNode node) {
        return AiCodecSupport.tokens(node);
    }

    static String parentHost(String host) {
        return AiIconService.parentHost(host);
    }

    static String iconDataUri(byte[] bytes) {
        return AiIconService.iconDataUri(bytes);
    }

    public AgentCompletion agentStream(String baseUrl, String key, String model, List<Map<String, Object>> messages,
                                       List<Object> tools, long deadline, Consumer<String> text) {
        return agentStream(baseUrl, key, model, Protocol.CHAT_COMPLETIONS, messages, tools, deadline, text);
    }

    public AgentCompletion agentStream(String baseUrl, String key, String model, Protocol protocol,
                                       List<Map<String, Object>> messages, List<Object> tools, long deadline,
                                       Consumer<String> text) {
        return agentStream(baseUrl, key, model, protocol, messages, tools, deadline, text, null);
    }

    public AgentCompletion agentStream(String baseUrl, String key, String model, Protocol protocol,
                                       List<Map<String, Object>> messages, List<Object> tools, long deadline,
                                       Consumer<String> text, String sessionId) {
        if (deadline <= System.nanoTime()) {
            throw problem(504, "AI_UPSTREAM_TIMEOUT");
        }
        var uri = uri(endpoint(baseUrl, protocol));
        var body = AiProtocolCodec.body(protocol, AiPresets.model(baseUrl, model), messages, tools, true, 8192);
        return transport.stream(uri, key, protocol, sessionId, body, deadline,
            stream -> AiProtocolStreams.read(protocol, stream, text));
    }

    public AgentCompletion agentComplete(String baseUrl, String key, String model, List<Map<String, Object>> messages,
                                         List<Object> tools, long deadline) {
        return agentComplete(baseUrl, key, model, Protocol.CHAT_COMPLETIONS, messages, tools, deadline);
    }

    public AgentCompletion agentComplete(String baseUrl, String key, String model, Protocol protocol,
                                         List<Map<String, Object>> messages, List<Object> tools, long deadline) {
        return agentComplete(baseUrl, key, model, protocol, messages, tools, deadline, null);
    }

    public AgentCompletion agentComplete(String baseUrl, String key, String model, Protocol protocol,
                                         List<Map<String, Object>> messages, List<Object> tools, long deadline,
                                         String sessionId) {
        var uri = uri(endpoint(baseUrl, protocol));
        var body = AiProtocolCodec.body(protocol, AiPresets.model(baseUrl, model), messages, tools, false, 8192);
        return transport.post(uri, key, protocol, sessionId, body, deadline, MAX_BODY,
            bytes -> AiProtocolCodec.decodeAgent(protocol, bytes));
    }

    public Completion complete(String baseUrl, String key, String model, List<Message> messages, long deadline) {
        return complete(baseUrl, key, model, Protocol.CHAT_COMPLETIONS, messages, deadline);
    }

    public Completion complete(String baseUrl, String key, String model, Protocol protocol, List<Message> messages,
                               long deadline) {
        return complete(baseUrl, key, model, protocol, messages, deadline, null);
    }

    public Completion complete(String baseUrl, String key, String model, Protocol protocol, List<Message> messages,
                               long deadline, String sessionId) {
        var uri = uri(endpoint(baseUrl, protocol));
        var body = AiProtocolCodec.body(protocol, AiPresets.model(baseUrl, model), plainMessages(messages), null, false, 8192);
        return transport.post(uri, key, protocol, sessionId, body, deadline, MAX_BODY,
            bytes -> AiProtocolCodec.decodeCompletion(protocol, bytes));
    }

    public List<ModelEntry> catalog(String catalogUrl, String key, Protocol protocol, long deadline) {
        var uri = uri(catalogUrl);
        return transport.get(uri, key, protocol, deadline, MAX_BODY,
            bytes -> AiProtocolCodec.decodeModels(protocol, 200, bytes));
    }

    /**
     * Fixed supplier quota endpoints; the caller has already matched the provider by host and path.
     */
    public QuotaResponse quota(String url, String key, Auth auth, long deadline) {
        var uri = uri(url);
        String header = null;
        String value = null;
        if ("api.kimi.com".equalsIgnoreCase(uri.getHost()) || "api.kimi.ai".equalsIgnoreCase(uri.getHost())) {
            header = "X-Msh-Platform";
            value = "kimi_code_cli";
        }
        var response = transport.rawGet(uri, auth == Auth.RAW ? key : "Bearer " + key, header, value, deadline);
        return new QuotaResponse(response.status(), response.body());
    }

    public Result call(String baseUrl, String key, String model, boolean check, long deadline) {
        return call(baseUrl, key, model, Protocol.CHAT_COMPLETIONS, check, deadline);
    }

    public Result call(String baseUrl, String key, String model, Protocol protocol, boolean check, long deadline) {
        return call(baseUrl, key, model, protocol, check, deadline, null);
    }

    public Result call(String baseUrl, String key, String model, Protocol protocol, boolean check, long deadline,
                       String sessionId) {
        if (!check) {
            var models = catalog(AiPresets.catalogUrl(baseUrl), key, protocol, deadline)
                .stream().map(ModelEntry::id).toList();
            return new Result(models, null, null);
        }
        var uri = uri(endpoint(baseUrl, protocol));
        var body = AiProtocolCodec.body(protocol, AiPresets.model(baseUrl, model),
            plainMessages(List.of(new Message("user", "Reply with OK."))), null, false,
            "http".equalsIgnoreCase(uri.getScheme()) ? 512 : 32);
        return transport.post(uri, key, protocol, sessionId, body, deadline, MAX_BODY,
            bytes -> AiProtocolCodec.decodeCheck(protocol, bytes));
    }

    /**
     * Probes whether the target model actually accepts and understands image inputs by sending a
     * 32x32 solid red PNG across the configured protocol. Any rejection, timeout, or non-vision
     * fallback answer yields {@code false} rather than failing channel persistence.
     */
    public boolean probeVision(String baseUrl, String key, String model, Protocol protocol, long deadline,
                               String sessionId) {
        if (deadline <= System.nanoTime()) {
            return false;
        }
        try {
            var uri = uri(endpoint(baseUrl, protocol));
            var messages = plainMessages(List.of(new Message("user", VISION_PROBE_PROMPT,
                List.of(new ImagePart("image/png", VISION_PROBE_PNG_BASE64)))));
            var body = AiProtocolCodec.body(protocol, AiPresets.model(baseUrl, model), messages, null, false, 128);
            String reply = transport.post(uri, key, protocol, sessionId, body, deadline, MAX_BODY,
                bytes -> decodeVisionProbeText(protocol, bytes));
            return reply != null && (reply.toLowerCase(Locale.ROOT).contains("red") || reply.contains("红"));
        } catch (RuntimeException ex) {
            if (Thread.currentThread().isInterrupted()) {
                Thread.currentThread().interrupt();
            }
            return false;
        }
    }

    private static String decodeVisionProbeText(Protocol protocol, byte[] bytes) {
        var root = AiCodecSupport.JSON.readTree(bytes);
        return switch (protocol) {
            case CHAT_COMPLETIONS -> {
                var content = root.path("choices").path(0).path("message").path("content");
                if (content.isString()) {
                    yield content.asString("");
                }
                if (content.isArray()) {
                    var sb = new StringBuilder();
                    for (var part : content) {
                        if (part.path("text").isString()) {
                            sb.append(part.path("text").asString(""));
                        }
                    }
                    yield sb.toString();
                }
                yield "";
            }
            case RESPONSES -> ResponsesCodec.responseText(root);
            case ANTHROPIC_MESSAGES -> AnthropicMessagesCodec.anthropicText(root);
        };
    }

    private static String createSolidRedPngBase64(int width, int height) {
        try {
            byte[] raw = new byte[height * (1 + width * 3)];
            int pos = 0;
            for (int y = 0; y < height; y++) {
                raw[pos++] = 0;
                for (int x = 0; x < width; x++) {
                    raw[pos++] = (byte) 0xFF;
                    raw[pos++] = 0;
                    raw[pos++] = 0;
                }
            }
            byte[] compressed = deflate(raw);
            var out = new ByteArrayOutputStream();
            out.write(new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A});
            var ihdr = new ByteArrayOutputStream(13);
            var ihdrOut = new DataOutputStream(ihdr);
            ihdrOut.writeInt(width);
            ihdrOut.writeInt(height);
            ihdrOut.writeByte(8);
            ihdrOut.writeByte(2);
            ihdrOut.writeByte(0);
            ihdrOut.writeByte(0);
            ihdrOut.writeByte(0);
            writePngChunk(out, "IHDR", ihdr.toByteArray());
            writePngChunk(out, "IDAT", compressed);
            writePngChunk(out, "IEND", new byte[0]);
            return Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    private static byte[] deflate(byte[] input) {
        var deflater = new Deflater();
        deflater.setInput(input);
        deflater.finish();
        var out = new ByteArrayOutputStream();
        byte[] buf = new byte[256];
        while (!deflater.finished()) {
            int n = deflater.deflate(buf);
            out.write(buf, 0, n);
        }
        deflater.end();
        return out.toByteArray();
    }

    private static void writePngChunk(ByteArrayOutputStream out, String type, byte[] data) throws IOException {
        var dos = new DataOutputStream(out);
        byte[] typeBytes = type.getBytes(StandardCharsets.US_ASCII);
        dos.writeInt(data.length);
        dos.write(typeBytes);
        dos.write(data);
        var crc = new CRC32();
        crc.update(typeBytes);
        crc.update(data);
        dos.writeInt((int) crc.getValue());
    }

    public void validate(String baseUrl, long deadline) {
        final URI uri;
        try {
            uri = addresses.parse(baseUrl);
        } catch (IllegalArgumentException ex) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
        transport.validate(uri, deadline);
    }

    /**
     * Looks up the provider's own logo; failures leave the connection without one.
     */
    public String fetchIcon(String baseUrl) {
        return icons.fetchIcon(baseUrl);
    }

    private URI uri(String value) {
        try {
            return addresses.parse(value);
        } catch (IllegalArgumentException ex) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
    }

    public enum Auth {BEARER, RAW}

    public record Result(List<String> models, Long input, Long output) {
    }

    public record QuotaResponse(int status, byte[] body) {
    }

    public record Message(String role, String content, List<ImagePart> images) {
        public Message(String role, String content) {
            this(role, content, List.of());
        }
    }

    public record ImagePart(String mediaType, String base64Data) {
    }

    public record Completion(String content, Long input, Long output) {
    }

    public record FunctionCall(String name, String arguments) {
    }

    public record ToolCall(String id, String type, FunctionCall function) {
    }

    public record Reasoning(String text, String kind, String state) {
    }

    public record AgentCompletion(String content, List<ToolCall> toolCalls, Long input, Long output,
                                  Reasoning reasoning, Map<String, Object> continuation) {
        public AgentCompletion(String content, List<ToolCall> toolCalls, Long input, Long output) {
            this(content, toolCalls, input, output, null, Map.of());
        }
    }

    public record ModelEntry(String id, String name) {
    }
}
