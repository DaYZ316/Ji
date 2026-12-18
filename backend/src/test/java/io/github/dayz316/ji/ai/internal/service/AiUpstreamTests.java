package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.TestConfig;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

class AiUpstreamTests {
    private static AiUpstream upstream(boolean allowLocal) {
        return new AiUpstream(TestConfig.upstream(allowLocal), Executors.newVirtualThreadPerTaskExecutor());
    }

    private static java.util.Map<String, Object> message(String role, String content) {
        var row = new java.util.LinkedHashMap<String, Object>();
        row.put("role", role);
        row.put("content", content);
        return row;
    }

    private static java.util.Map<String, Object> toolResult(String id, String content) {
        var row = message("tool", content);
        row.put("tool_call_id", id);
        return row;
    }

    private static java.util.Map<String, Object> assistantCall(String id, String name, String arguments) {
        var row = message("assistant", "");
        row.put("tool_calls", java.util.List.of(java.util.Map.of("id", id, "type", "function",
            "function", java.util.Map.of("name", name, "arguments", arguments))));
        return row;
    }

    private static java.util.List<Object> tools() {
        return java.util.List.of(java.util.Map.of("type", "function", "function", java.util.Map.of(
            "name", "profile_get", "description", "读取资料", "parameters", java.util.Map.of("type", "object"))));
    }

    @Test
    void streamingTextArrivesBeforeTheServerFinishesAndUnsupportedStreamsAreNotRetried() throws Exception {
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        var received = new java.util.concurrent.CountDownLatch(1);
        var attempts = new java.util.concurrent.atomic.AtomicInteger();
        server.createContext("/v1/chat/completions", exchange -> {
            attempts.incrementAndGet();
            var request = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            assertTrue(request.contains("\"stream\":true"));
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream");
            exchange.sendResponseHeaders(200, 0);
            try (var out = exchange.getResponseBody()) {
                out.write("data: {\"choices\":[{\"delta\":{\"content\":\"你好\"},\"finish_reason\":null}]}\n\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
                try {
                    assertTrue(received.await(3, java.util.concurrent.TimeUnit.SECONDS));
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
                out.write("data: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            }
        });
        server.start();
        var upstream = upstream(true);
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            var result = upstream.agentStream(url, "test-key", "test-model", java.util.List.of(), java.util.List.of(), System.nanoTime() + 5_000_000_000L, text -> received.countDown());
            assertEquals("你好", result.content());
            assertEquals(1, attempts.get());
            server.removeContext("/v1/chat/completions");
            server.createContext("/v1/chat/completions", exchange -> {
                attempts.incrementAndGet();
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, 2);
                try (var out = exchange.getResponseBody()) {
                    out.write("{}".getBytes(StandardCharsets.UTF_8));
                }
            });
            assertEquals("AI_STREAM_UNSUPPORTED", assertThrows(ApiProblem.class, () -> upstream.agentStream(url, "test-key", "test-model", java.util.List.of(), java.util.List.of(), System.nanoTime() + 5_000_000_000L, t -> {
            })).code);
            assertEquals(2, attempts.get());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void toolOnlyCompletionsPreserveCorrelationAndUsageAndRejectMalformedCalls() {
        var content = "{\"choices\":[{\"finish_reason\":\"tool_calls\",\"message\":{\"content\":null,\"tool_calls\":[{\"id\":\"call-1\",\"type\":\"function\",\"function\":{\"name\":\"profile_get\",\"arguments\":\"{}\"}}]}}],\"usage\":{\"prompt_tokens\":11,\"completion_tokens\":4}}";
        var reply = AiUpstream.decodeAgent(200, content.getBytes(StandardCharsets.UTF_8));
        assertEquals("", reply.content());
        assertEquals("call-1", reply.toolCalls().getFirst().id());
        assertEquals(11L, reply.input());
        assertThrows(ApiProblem.class, () -> AiUpstream.decodeAgent(200, content.replace("\\\"{}\\\"", "\\\"[]\\\"").replace("\"arguments\":\"{}\"", "\"arguments\":\"[]\"").getBytes(StandardCharsets.UTF_8)));
        assertEquals("AI_REQUEST_INVALID", assertThrows(ApiProblem.class, () -> AiUpstream.decodeAgent(400, "upstream secret".getBytes(StandardCharsets.UTF_8))).code);
        assertThrows(ApiProblem.class, () -> AiUpstream.decodeAgent(200, new byte[1_048_577]));
        var text = AiUpstream.decodeAgent(200, "{\"choices\":[{\"message\":{\"content\":\"你好\",\"tool_calls\":null}}]}".getBytes(StandardCharsets.UTF_8));
        assertTrue(text.toolCalls().isEmpty());
    }

    @Test
    void planningRetainsContentAndRejectsTruncatedOrOversizedCompletions() {
        var reply = AiUpstream.decodeCompletion(200, "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"{\\\"questions\\\":[]}\"}}],\"usage\":{\"prompt_tokens\":7,\"completion_tokens\":3}}".getBytes(StandardCharsets.UTF_8));
        assertEquals("{\"questions\":[]}", reply.content());
        assertEquals(7L, reply.input());
        assertThrows(ApiProblem.class, () -> AiUpstream.decodeCompletion(200, "{\"choices\":[{\"finish_reason\":\"length\",\"message\":{\"content\":\"partial\"}}]}".getBytes(StandardCharsets.UTF_8)));
        assertThrows(ApiProblem.class, () -> AiUpstream.decodeCompletion(200, new byte[1_048_577]));
    }

    private AiUpstream.Result decode(int status, String json, boolean check) {
        return AiUpstream.decode(status, json.getBytes(StandardCharsets.UTF_8), check);
    }

    @Test
    void parsesModelsAndGenerationWithoutExposingResponseText() {
        assertEquals(java.util.List.of("a", "b"), decode(200, "{\"data\":[{\"id\":\"b\"},{\"id\":\"a\"},{\"id\":\"a\"}]}", false).models());
        var result = decode(200, "{\"choices\":[{\"message\":{\"content\":\"OK\"}}],\"usage\":{\"prompt_tokens\":3,\"completion_tokens\":1}}", true);
        assertEquals(3L, result.input());
        assertEquals(1L, result.output());
        assertNull(decode(200, "{\"choices\":[{\"message\":{\"content\":\"OK\"}}]}", true).input());
    }

    @Test
    void sanitizesAuthenticationRedirectAndProtocolErrors() {
        var auth = assertThrows(ApiProblem.class, () -> decode(401, "secret upstream response", false));
        assertEquals(502, auth.status);
        assertEquals("AI_UPSTREAM_AUTH_FAILED", auth.code);
        assertFalse(auth.getMessage().contains("secret"));
        assertThrows(ApiProblem.class, () -> decode(302, "", false));
        assertEquals("AI_PROTOCOL_UNSUPPORTED", assertThrows(ApiProblem.class, () -> decode(404, "", false)).code);
        assertEquals("AI_PROTOCOL_UNSUPPORTED", assertThrows(ApiProblem.class, () -> decode(200, "{}", false)).code);
        assertThrows(ApiProblem.class, () -> decode(200, "not json", true));
        assertThrows(ApiProblem.class, () -> AiUpstream.decode(200, new byte[1_048_577], false));
    }

    @Test
    void rejectsPrivateDnsAndExpiredRequestWithoutDispatch() {
        assertThrows(java.net.UnknownHostException.class, () -> AiUpstream.PUBLIC_DNS.resolve("127.0.0.1"));
        assertThrows(java.net.UnknownHostException.class, () -> AiUpstream.PUBLIC_DNS.resolve("::1"));
        var upstream = upstream(false);
        assertEquals("AI_ENDPOINT_INVALID", assertThrows(ApiProblem.class, () -> upstream.validate("https://127.0.0.1", System.nanoTime() + 1_000_000_000L)).code);
        assertEquals("AI_UPSTREAM_TIMEOUT", assertThrows(ApiProblem.class, () -> upstream.call("https://example.com", "secret", "model", true, 0)).code);
    }

    @Test
    void localAccessRequiresOptInAndExcludesPublicHttpAndMetadata() throws Exception {
        var denied = upstream(false);
        var upstream = upstream(true);
        long deadline = System.nanoTime() + 5_000_000_000L;
        assertThrows(ApiProblem.class, () -> denied.validate("http://127.0.0.1:11434/v1", deadline));
        assertThrows(ApiProblem.class, () -> denied.validate("https://127.0.0.1/v1", deadline));
        assertDoesNotThrow(() -> upstream.validate("http://127.0.0.1:11434/v1", deadline));
        assertDoesNotThrow(() -> upstream.validate("http://192.168.1.1/v1", deadline));
        assertThrows(ApiProblem.class, () -> upstream.validate("http://8.8.8.8/v1", deadline));
        assertThrows(ApiProblem.class, () -> upstream.validate("http://169.254.169.254/v1", deadline));

        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/models", exchange -> {
            byte[] body = "{\"data\":[{\"id\":\"local-model\"}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, body.length);
            try (var out = exchange.getResponseBody()) {
                out.write(body);
            }
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            assertEquals(java.util.List.of("local-model"), upstream.call(url, "ollama", "local-model", false, System.nanoTime() + 5_000_000_000L).models());
            assertThrows(ApiProblem.class, () -> denied.call(url, "ollama", "local-model", false, System.nanoTime() + 5_000_000_000L));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void iconLookupUsesTheEndpointFaviconAndItsHtmlLink() throws Exception {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 0};
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/favicon.ico", exchange -> {
            exchange.sendResponseHeaders(200, png.length);
            try (var out = exchange.getResponseBody()) {
                out.write(png);
            }
        });
        server.start();
        var upstream = upstream(true);
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            String icon = upstream.fetchIcon(url);
            assertNotNull(icon);
            assertTrue(icon.startsWith("data:image/png;base64,"));
            assertNull(upstream(false).fetchIcon(url));
        } finally {
            server.stop(0);
        }

        // Without favicon.ico the page's own icon link is followed.
        var page = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        page.createContext("/favicon.ico", exchange -> {
            exchange.sendResponseHeaders(404, -1);
        });
        page.createContext("/logo.png", exchange -> {
            exchange.sendResponseHeaders(200, png.length);
            try (var out = exchange.getResponseBody()) {
                out.write(png);
            }
        });
        page.createContext("/", exchange -> {
            byte[] html = "<html><head><link rel=\"icon\" href=\"/logo.png\"></head></html>".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "text/html; charset=utf-8");
            exchange.sendResponseHeaders(200, html.length);
            try (var out = exchange.getResponseBody()) {
                out.write(html);
            }
        });
        page.start();
        try {
            String url = "http://127.0.0.1:" + page.getAddress().getPort() + "/v1";
            String icon = upstream.fetchIcon(url);
            assertNotNull(icon);
            assertTrue(icon.startsWith("data:image/png;base64,"));
        } finally {
            page.stop(0);
        }
    }

    @Test
    void iconLookupFollowsAllowlistedRedirectsOnly() throws Exception {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 0};
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/favicon.ico", exchange -> {
            exchange.getResponseHeaders().set("Location", "/art/logo.png");
            exchange.sendResponseHeaders(302, -1);
        });
        server.createContext("/art/logo.png", exchange -> {
            exchange.sendResponseHeaders(200, png.length);
            try (var out = exchange.getResponseBody()) {
                out.write(png);
            }
        });
        server.start();
        var upstream = upstream(true);
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            assertTrue(upstream.fetchIcon(url).startsWith("data:image/png;base64,"));
        } finally {
            server.stop(0);
        }

        // A redirect outside the allowed address policy is not followed.
        var escape = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        escape.createContext("/favicon.ico", exchange -> {
            exchange.getResponseHeaders().set("Location", "http://8.8.8.8/favicon.ico");
            exchange.sendResponseHeaders(302, -1);
        });
        escape.start();
        try {
            String url = "http://127.0.0.1:" + escape.getAddress().getPort() + "/v1";
            assertNull(upstream.fetchIcon(url));
        } finally {
            escape.stop(0);
        }
    }

    @Test
    void iconHostAndFormatHelpersStayWithinPNGSites() {
        assertEquals("aliyuncs.com", AiUpstream.parentHost("llm-7epvehwcka8ijyxw-cn-beijing.maas.aliyuncs.com"));
        assertEquals("openai.com", AiUpstream.parentHost("api.openai.com"));
        assertEquals("example.com.cn", AiUpstream.parentHost("api.example.com.cn"));
        assertNull(AiUpstream.parentHost("example.com"));
        assertNull(AiUpstream.parentHost("127.0.0.1"));
        assertNull(AiUpstream.iconDataUri("not an image".getBytes(StandardCharsets.UTF_8)));
        assertEquals("data:image/png;base64,", AiUpstream.iconDataUri(new byte[]{(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 0}).substring(0, 22));
    }

    @Test
    void responsesProtocolEncodesTheTranscriptAndParsesNativeToolCalls() throws Exception {
        var body = new java.util.concurrent.atomic.AtomicReference<String>();
        var authorization = new java.util.concurrent.atomic.AtomicReference<String>();
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/responses", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] reply = ("{\"status\":\"completed\",\"output\":["
                + "{\"type\":\"message\",\"content\":[{\"type\":\"output_text\",\"text\":\"完成\"}]},"
                + "{\"type\":\"function_call\",\"id\":\"fc_1\",\"call_id\":\"call-2\",\"name\":\"plan_get\",\"arguments\":\"{\\\"id\\\":\\\"x\\\"}\"}"
                + "],\"usage\":{\"input_tokens\":12,\"output_tokens\":5}}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, reply.length);
            try (var out = exchange.getResponseBody()) {
                out.write(reply);
            }
        });
        server.start();
        try {
            var upstream = upstream(true);
            var messages = java.util.List.of(message("system", "rules"), message("user", "hello"),
                assistantCall("call-1", "profile_get", "{}"),
                toolResult("call-1", "{\"ok\":true}"));
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            var result = upstream.agentComplete(url, "test-key", "test-model", AiModels.Protocol.RESPONSES, messages, tools(),
                System.nanoTime() + 5_000_000_000L);
            assertEquals("Bearer test-key", authorization.get());
            assertTrue(body.get().contains("\"instructions\":\"rules\""));
            assertTrue(body.get().contains("\"store\":false"));
            assertTrue(body.get().contains("\"type\":\"function_call_output\""));
            assertTrue(body.get().contains("\"call_id\":\"call-1\""));
            assertTrue(body.get().contains("\"name\":\"profile_get\""));
            assertFalse(body.get().contains("\"input_schema\""));
            assertTrue(body.get().contains("\"max_output_tokens\":8192"));
            assertEquals("完成", result.content());
            assertEquals("call-2", result.toolCalls().getFirst().id());
            assertEquals("plan_get", result.toolCalls().getFirst().function().name());
            assertEquals(12L, result.input());
            assertEquals(5L, result.output());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void responsesStreamingHandlesTextAndFragmentedToolArguments() throws Exception {
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/responses", exchange -> {
            new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream");
            exchange.sendResponseHeaders(200, 0);
            String events = """
                event: response.output_item.added
                data: {"type":"response.output_item.added","item":{"id":"item_1","type":"function_call","call_id":"call_9","name":"profile_get"}}

                event: response.output_text.delta
                data: {"type":"response.output_text.delta","delta":"你"}

                event: response.function_call_arguments.delta
                data: {"type":"response.function_call_arguments.delta","item_id":"item_1","delta":"{\\"a\\":"}

                event: response.function_call_arguments.delta
                data: {"type":"response.function_call_arguments.delta","item_id":"item_1","delta":"1}"}

                event: response.output_item.done
                data: {"type":"response.output_item.done","item":{"id":"item_1","type":"function_call","call_id":"call_9","name":"profile_get","arguments":"{\\"a\\":1}"}}

                event: response.completed
                data: {"type":"response.completed","response":{"status":"completed","usage":{"input_tokens":3,"output_tokens":2}}}

                """;
            try (var out = exchange.getResponseBody()) {
                out.write(events.getBytes(StandardCharsets.UTF_8));
            }
        });
        server.start();
        try {
            var upstream = upstream(true);
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            var text = new StringBuilder();
            var result = upstream.agentStream(url, "key", "model", AiModels.Protocol.RESPONSES,
                java.util.List.of(), java.util.List.of(), System.nanoTime() + 5_000_000_000L, text::append);
            assertEquals("你", text.toString());
            assertEquals("call_9", result.toolCalls().getFirst().id());
            assertEquals("{\"a\":1}", result.toolCalls().getFirst().function().arguments());
            assertEquals(3L, result.input());
            assertEquals(2L, result.output());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void anthropicMessagesUseNativeHeadersBlocksAndTools() throws Exception {
        var body = new java.util.concurrent.atomic.AtomicReference<String>();
        var key = new java.util.concurrent.atomic.AtomicReference<String>();
        var version = new java.util.concurrent.atomic.AtomicReference<String>();
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/messages", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            key.set(exchange.getRequestHeaders().getFirst("x-api-key"));
            version.set(exchange.getRequestHeaders().getFirst("anthropic-version"));
            byte[] reply = ("{\"type\":\"message\",\"role\":\"assistant\",\"content\":["
                + "{\"type\":\"text\",\"text\":\"完成\"},"
                + "{\"type\":\"tool_use\",\"id\":\"toolu_1\",\"name\":\"plan_get\",\"input\":{\"id\":\"x\"}}"
                + "],\"stop_reason\":\"tool_use\",\"usage\":{\"input_tokens\":8,\"output_tokens\":4}}")
                .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, reply.length);
            try (var out = exchange.getResponseBody()) {
                out.write(reply);
            }
        });
        server.start();
        try {
            var upstream = upstream(true);
            var messages = java.util.List.of(message("system", "rules"), message("user", "hello"),
                assistantCall("call-1", "profile_get", "{}"),
                toolResult("call-1", "{\"ok\":true}"));
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            var result = upstream.agentComplete(url, "test-key", "model", AiModels.Protocol.ANTHROPIC_MESSAGES, messages, tools(),
                System.nanoTime() + 5_000_000_000L);
            assertEquals("test-key", key.get());
            assertEquals("2023-06-01", version.get());
            assertTrue(body.get().contains("\"system\":\"rules\""));
            assertTrue(body.get().contains("\"type\":\"tool_result\""));
            assertTrue(body.get().contains("\"tool_use_id\":\"call-1\""));
            assertTrue(body.get().contains("\"input_schema\""));
            assertTrue(body.get().contains("\"name\":\"profile_get\""));
            assertEquals("完成", result.content());
            assertEquals("toolu_1", result.toolCalls().getFirst().id());
            assertEquals("{\"id\":\"x\"}", result.toolCalls().getFirst().function().arguments());
            assertEquals(8L, result.input());
            assertEquals(4L, result.output());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void anthropicStreamingHandlesToolInputFragmentsAndUsage() throws Exception {
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/messages", exchange -> {
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream");
            exchange.sendResponseHeaders(200, 0);
            String events = """
                event: message_start
                data: {"type":"message_start","message":{"usage":{"input_tokens":4}}}

                event: content_block_start
                data: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":"toolu_2","name":"plan_get"}}

                event: content_block_delta
                data: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"{\\"id\\":"}}

                event: content_block_delta
                data: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"\\"x\\"}"}}

                event: content_block_stop
                data: {"type":"content_block_stop","index":0}

                event: message_delta
                data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":6}}

                event: message_stop
                data: {"type":"message_stop"}

                """;
            try (var out = exchange.getResponseBody()) {
                out.write(events.getBytes(StandardCharsets.UTF_8));
            }
        });
        server.start();
        try {
            var upstream = upstream(true);
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            var result = upstream.agentStream(url, "key", "model", AiModels.Protocol.ANTHROPIC_MESSAGES,
                java.util.List.of(), java.util.List.of(), System.nanoTime() + 5_000_000_000L, t -> {
                });
            assertEquals("toolu_2", result.toolCalls().getFirst().id());
            assertEquals("{\"id\":\"x\"}", result.toolCalls().getFirst().function().arguments());
            assertEquals(4L, result.input());
            assertEquals(6L, result.output());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void catalogsUseASeparateAddressAndEachProtocolsAuthentication() throws Exception {
        var chatCalls = new java.util.concurrent.atomic.AtomicInteger();
        var authorization = new java.util.concurrent.atomic.AtomicReference<String>();
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/inference/go/openai/v1/chat/completions", exchange -> {
            chatCalls.incrementAndGet();
            exchange.sendResponseHeaders(500, -1);
        });
        server.createContext("/inference/go/v1/models", exchange -> {
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] reply = "{\"data\":[{\"id\":\"deepseek-v4.1-flash\",\"name\":\"DeepSeek V4.1 Flash\"}]}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, reply.length);
            try (var out = exchange.getResponseBody()) {
                out.write(reply);
            }
        });
        server.start();
        try {
            var upstream = upstream(true);
            String base = "http://127.0.0.1:" + server.getAddress().getPort() + "/inference/go/openai/v1";
            String catalog = "http://127.0.0.1:" + server.getAddress().getPort() + "/inference/go/v1/models";
            var models = upstream.catalog(catalog, "go-key", AiModels.Protocol.CHAT_COMPLETIONS, System.nanoTime() + 5_000_000_000L);
            assertEquals("Bearer go-key", authorization.get());
            assertEquals("deepseek-v4.1-flash", models.getFirst().id());
            assertEquals("DeepSeek V4.1 Flash", models.getFirst().name());
            assertEquals(0, chatCalls.get());
            assertTrue(AiUpstream.endpoint(base, AiModels.Protocol.CHAT_COMPLETIONS).endsWith("/chat/completions"));
        } finally {
            server.stop(0);
        }

        var key = new java.util.concurrent.atomic.AtomicReference<String>();
        var version = new java.util.concurrent.atomic.AtomicReference<String>();
        var anthropic = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        anthropic.createContext("/v1/models", exchange -> {
            key.set(exchange.getRequestHeaders().getFirst("x-api-key"));
            version.set(exchange.getRequestHeaders().getFirst("anthropic-version"));
            byte[] reply = "{\"data\":[{\"id\":\"claude-x\",\"display_name\":\"Claude X\"}]}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, reply.length);
            try (var out = exchange.getResponseBody()) {
                out.write(reply);
            }
        });
        anthropic.start();
        try {
            var upstream = upstream(true);
            String catalog = "http://127.0.0.1:" + anthropic.getAddress().getPort() + "/v1/models";
            var models = upstream.catalog(catalog, "anthropic-key", AiModels.Protocol.ANTHROPIC_MESSAGES, System.nanoTime() + 5_000_000_000L);
            assertEquals("anthropic-key", key.get());
            assertEquals("2023-06-01", version.get());
            assertEquals("Claude X", models.getFirst().name());
        } finally {
            anthropic.stop(0);
        }
    }

    @Test
    void clientErrorsAreClassifiedWithoutReturningUpstreamText() {
        assertEquals("AI_MODEL_UNAVAILABLE", AiUpstream.httpError(400,
            "{\"error\":{\"message\":\"The model `x` does not exist\",\"type\":\"invalid_request_error\",\"code\":\"model_not_found\"}}"
                .getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_UPSTREAM_PERMISSION_DENIED", AiUpstream.httpError(403, "{}".getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_REQUEST_INVALID", AiUpstream.httpError(400,
            "{\"error\":{\"type\":\"invalid_request_error\",\"message\":\"max_tokens is too large\"}}"
                .getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_TOOLS_UNSUPPORTED", AiUpstream.httpError(400,
            "{\"error\":{\"type\":\"invalid_request_error\",\"param\":\"tools\",\"message\":\"tools are not supported\"}}"
                .getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_STREAM_UNSUPPORTED", AiUpstream.httpError(422,
            "{\"error\":{\"message\":\"stream is not supported\"}}".getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_UPSTREAM_AUTH_FAILED", AiUpstream.httpError(400,
            "{\"error\":{\"type\":\"authentication_error\",\"message\":\"bad key\"}}".getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_PROTOCOL_UNSUPPORTED", AiUpstream.httpError(404, "{}".getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_UPSTREAM_RATE_LIMITED", AiUpstream.httpError(429, "{}".getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_UPSTREAM_RATE_LIMITED", AiUpstream.httpError(429,
            "{\"error\":{\"type\":\"rate_limit_error\",\"code\":\"rate_limit_exceeded\",\"message\":\"Rate limit quota reached\"}}"
                .getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_UPSTREAM_RATE_LIMITED", AiUpstream.httpError(529, "{}".getBytes(StandardCharsets.UTF_8)).code);
        assertEquals("AI_UPSTREAM_PERMISSION_DENIED", AiUpstream.httpError(429,
            "{\"error\":{\"type\":\"insufficient_quota\",\"code\":\"insufficient_quota\",\"message\":\"You exceeded your current quota\"}}"
                .getBytes(StandardCharsets.UTF_8)).code);
        var problem = AiUpstream.httpError(400, "{\"error\":{\"message\":\"secret upstream text\"}}".getBytes(StandardCharsets.UTF_8));
        assertFalse(problem.getMessage().contains("secret"));
    }

    @Test
    void truncationAndEmptyRepliesAreRejectedForEveryProtocol() {
        assertEquals("AI_RESPONSE_INVALID", assertThrows(ApiProblem.class, () -> AiUpstream.decodeAgent(AiModels.Protocol.RESPONSES, 200,
            "{\"status\":\"incomplete\",\"incomplete_details\":{\"reason\":\"max_output_tokens\"},\"output\":[]}".getBytes(StandardCharsets.UTF_8))).code);
        assertEquals("AI_RESPONSE_INVALID", assertThrows(ApiProblem.class, () -> AiUpstream.decodeAgent(AiModels.Protocol.ANTHROPIC_MESSAGES, 200,
            "{\"content\":[{\"type\":\"text\",\"text\":\"partial\"}],\"stop_reason\":\"max_tokens\"}".getBytes(StandardCharsets.UTF_8))).code);
        assertEquals("AI_TOOLS_UNSUPPORTED", assertThrows(ApiProblem.class, () -> AiUpstream.decodeAgent(AiModels.Protocol.ANTHROPIC_MESSAGES, 200,
            "{\"content\":[],\"stop_reason\":\"end_turn\"}".getBytes(StandardCharsets.UTF_8))).code);
        assertEquals("AI_MODEL_UNAVAILABLE", assertThrows(ApiProblem.class, () -> AiUpstream.decode(AiModels.Protocol.ANTHROPIC_MESSAGES, 200,
            "{\"content\":[{\"type\":\"text\",\"text\":\" \"}],\"stop_reason\":\"end_turn\"}".getBytes(StandardCharsets.UTF_8), true)).code);
        var check = AiUpstream.decode(AiModels.Protocol.RESPONSES, 200,
            "{\"status\":\"completed\",\"output\":[{\"type\":\"message\",\"content\":[{\"type\":\"output_text\",\"text\":\"OK\"}]}],\"usage\":{\"input_tokens\":2,\"output_tokens\":1}}"
                .getBytes(StandardCharsets.UTF_8), true);
        assertEquals(2L, check.input());
        assertEquals(1L, check.output());
    }

    @Test
    void codecsEncodeMultimodalUserImagesAndKeepTextOnlyStrings() throws Exception {
        var imageMap = java.util.Map.of("mediaType", "image/png", "data", "AQID");
        var userWithImage = new java.util.LinkedHashMap<String, Object>();
        userWithImage.put("role", "user");
        userWithImage.put("content", "identify meal");
        userWithImage.put("images", java.util.List.of(imageMap));
        var assistantWithImage = new java.util.LinkedHashMap<String, Object>();
        assistantWithImage.put("role", "assistant");
        assistantWithImage.put("content", "previous");
        assistantWithImage.put("images", java.util.List.of(imageMap));
        var textOnlyUser = message("user", "plain text");

        var chatBody = AiProtocolCodec.body(AiModels.Protocol.CHAT_COMPLETIONS, "gpt-4o",
            java.util.List.of(message("system", "rules"), userWithImage, textOnlyUser), java.util.List.of(), false, 512);
        String chatJson = AiCodecSupport.JSON.writeValueAsString(chatBody);
        assertTrue(chatJson.contains("\"type\":\"image_url\""));
        assertTrue(chatJson.contains("\"url\":\"data:image/png;base64,AQID\""));
        assertTrue(chatJson.contains("\"content\":\"plain text\""));

        var respBody = AiProtocolCodec.body(AiModels.Protocol.RESPONSES, "gpt-4o",
            java.util.List.of(message("system", "rules"), userWithImage, textOnlyUser), java.util.List.of(), false, 512);
        String respJson = AiCodecSupport.JSON.writeValueAsString(respBody);
        assertTrue(respJson.contains("\"type\":\"input_text\""));
        assertTrue(respJson.contains("\"type\":\"input_image\""));
        assertTrue(respJson.contains("\"image_url\":\"data:image/png;base64,AQID\""));
        assertTrue(respJson.contains("\"content\":\"plain text\""));

        var anthBody = AiProtocolCodec.body(AiModels.Protocol.ANTHROPIC_MESSAGES, "claude",
            java.util.List.of(message("system", "rules"), userWithImage, assistantWithImage),
            java.util.List.of(), false, 512);
        String anthJson = AiCodecSupport.JSON.writeValueAsString(anthBody);
        assertTrue(anthJson.contains("\"type\":\"image\""));
        assertTrue(anthJson.contains("\"media_type\":\"image/png\""));
        assertTrue(anthJson.contains("\"data\":\"AQID\""));
        // Assistant role must omit image blocks in Anthropic Messages codec.
        var anthMessages = AiCodecSupport.JSON.readTree(anthJson).get("messages");
        assertEquals(2, anthMessages.size());
        assertFalse(anthMessages.get(1).toString().contains("\"image\""));
        assertEquals(1, anthMessages.get(1).get("content").size());
        assertEquals("text", anthMessages.get(1).get("content").get(0).get("type").asString());
        assertEquals("previous", anthMessages.get(1).get("content").get(0).get("text").asString());
    }

    @Test
    void interruptingAgentStreamAbortsSocketImmediatelyAndReleasesCapacity() throws Exception {
        var firstDelta = new java.util.concurrent.CountDownLatch(1);
        var releaseStall = new java.util.concurrent.CountDownLatch(1);
        var requests = new java.util.concurrent.atomic.AtomicInteger();
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/v1/chat/completions", exchange -> {
            int call = requests.incrementAndGet();
            exchange.getRequestBody().readAllBytes();
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream");
            exchange.sendResponseHeaders(200, 0);
            try (var out = exchange.getResponseBody()) {
                if (call == 1) {
                    out.write("data: {\"choices\":[{\"delta\":{\"content\":\"部分\"},\"finish_reason\":null}]}\n\n".getBytes(StandardCharsets.UTF_8));
                    out.flush();
                    try {
                        releaseStall.await(10, java.util.concurrent.TimeUnit.SECONDS);
                    } catch (InterruptedException ex) {
                        Thread.currentThread().interrupt();
                    }
                } else {
                    out.write("data: {\"choices\":[{\"delta\":{\"content\":\"正常\"},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }
            }
        });
        server.start();
        try (var workers = Executors.newVirtualThreadPerTaskExecutor();
             var caller = Executors.newSingleThreadExecutor()) {
            var props = new io.github.dayz316.ji.ai.internal.config.AiProperties.Upstream(
                true, 1, java.time.Duration.ofSeconds(5), java.time.Duration.ofSeconds(30));
            var upstream = new AiUpstream(props, workers);
            String base = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            var workerThread = new java.util.concurrent.atomic.AtomicReference<Thread>();
            var finished = new java.util.concurrent.CountDownLatch(1);
            var failure = new java.util.concurrent.atomic.AtomicReference<Throwable>();
            caller.submit(() -> {
                workerThread.set(Thread.currentThread());
                try {
                    upstream.agentStream(base, "key", "gpt-4o", java.util.List.of(message("user", "hi")),
                        tools(), System.nanoTime() + 10_000_000_000L, delta -> firstDelta.countDown());
                } catch (Throwable ex) {
                    failure.set(ex);
                } finally {
                    finished.countDown();
                }
            });

            assertTrue(firstDelta.await(3, java.util.concurrent.TimeUnit.SECONDS));
            long start = System.nanoTime();
            workerThread.get().interrupt();
            assertTrue(finished.await(2, java.util.concurrent.TimeUnit.SECONDS), "Interrupted stream must abort without waiting for socket timeout");
            assertInstanceOf(ApiProblem.class, failure.get());
            assertTrue(System.nanoTime() - start < 2_000_000_000L);

            // Capacity is released when the aborted worker finishes unwinding, which can trail the caller.
            long retryUntil = System.nanoTime() + 2_000_000_000L;
            AiUpstream.AgentCompletion second = null;
            while (second == null) {
                try {
                    second = upstream.agentStream(base, "key", "gpt-4o", java.util.List.of(message("user", "next")),
                        tools(), System.nanoTime() + 5_000_000_000L, delta -> {});
                } catch (ApiProblem ex) {
                    if (!"AI_UPSTREAM_BUSY".equals(ex.code) || System.nanoTime() > retryUntil) {
                        throw ex;
                    }
                    Thread.sleep(20);
                }
            }
            assertEquals("正常", second.content());
        } finally {
            releaseStall.countDown();
            server.stop(0);
        }
    }

    @Test
    void probeVisionRecognizesRedImageAcrossProtocolsAndFailsSafe() throws Exception {
        var chatReply = new java.util.concurrent.atomic.AtomicReference<>("red");
        var anthropicStatus = new java.util.concurrent.atomic.AtomicInteger(200);
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            assertTrue(body.contains("\"image_url\""));
            byte[] reply = ("{\"choices\":[{\"message\":{\"content\":\"" + chatReply.get() + "\"}}]}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, reply.length);
            try (var out = exchange.getResponseBody()) {
                out.write(reply);
            }
        });
        server.createContext("/v1/responses", exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            assertTrue(body.contains("\"input_image\""));
            byte[] reply = "{\"output\":[{\"type\":\"message\",\"content\":[{\"type\":\"output_text\",\"text\":\"红色\"}]}]}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, reply.length);
            try (var out = exchange.getResponseBody()) {
                out.write(reply);
            }
        });
        server.createContext("/v1/messages", exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            assertTrue(body.contains("\"type\":\"image\""));
            assertTrue(body.contains("\"media_type\":\"image/png\""));
            int status = anthropicStatus.get();
            byte[] reply = status == 200
                ? "{\"content\":[{\"type\":\"text\",\"text\":\"Red\"}]}".getBytes(StandardCharsets.UTF_8)
                : "{\"error\":{\"type\":\"invalid_request_error\",\"message\":\"images not supported\"}}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, reply.length);
            try (var out = exchange.getResponseBody()) {
                out.write(reply);
            }
        });
        server.start();
        try {
            var upstream = upstream(true);
            String base = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            long deadline = System.nanoTime() + 5_000_000_000L;
            assertTrue(upstream.probeVision(base, "k", "gpt-4o", AiModels.Protocol.CHAT_COMPLETIONS, deadline, null));
            assertTrue(upstream.probeVision(base, "k", "gpt-4.1", AiModels.Protocol.RESPONSES, deadline, null));
            assertTrue(upstream.probeVision(base, "k", "claude-3-7", AiModels.Protocol.ANTHROPIC_MESSAGES, deadline, null));

            chatReply.set("sorry I cannot view images");
            assertFalse(upstream.probeVision(base, "k", "text-only", AiModels.Protocol.CHAT_COMPLETIONS, deadline, null));

            anthropicStatus.set(400);
            assertFalse(upstream.probeVision(base, "k", "text-claude", AiModels.Protocol.ANTHROPIC_MESSAGES, deadline, null));
        } finally {
            server.stop(0);
        }
    }
}
