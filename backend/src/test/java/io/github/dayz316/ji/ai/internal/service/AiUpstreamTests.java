package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class AiUpstreamTests {
    @Test void streamingTextArrivesBeforeTheServerFinishesAndUnsupportedStreamsAreNotRetried() throws Exception {
        var server=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        var received=new java.util.concurrent.CountDownLatch(1); var attempts=new java.util.concurrent.atomic.AtomicInteger();
        server.createContext("/v1/chat/completions",exchange->{
            attempts.incrementAndGet(); var request=new String(exchange.getRequestBody().readAllBytes(),StandardCharsets.UTF_8);
            assertTrue(request.contains("\"stream\":true"));
            exchange.getResponseHeaders().set("Content-Type","text/event-stream"); exchange.sendResponseHeaders(200,0);
            try(var out=exchange.getResponseBody()) {
                out.write("data: {\"choices\":[{\"delta\":{\"content\":\"你好\"},\"finish_reason\":null}]}\n\n".getBytes(StandardCharsets.UTF_8)); out.flush();
                try { assertTrue(received.await(3,java.util.concurrent.TimeUnit.SECONDS)); } catch(InterruptedException ex) { Thread.currentThread().interrupt(); }
                out.write("data: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            }
        }); server.start();
        var upstream=new AiUpstream(new MockEnvironment().withProperty("AI_ALLOW_LOCAL_API","true"));
        try {
            String url="http://127.0.0.1:"+server.getAddress().getPort()+"/v1";
            var result=upstream.agentStream(url,"test-key","test-model",java.util.List.of(),java.util.List.of(),System.nanoTime()+5_000_000_000L,text->received.countDown());
            assertEquals("你好",result.content()); assertEquals(1,attempts.get());
            server.removeContext("/v1/chat/completions");
            server.createContext("/v1/chat/completions",exchange->{ attempts.incrementAndGet(); exchange.getResponseHeaders().set("Content-Type","application/json");
                exchange.sendResponseHeaders(200,2); try(var out=exchange.getResponseBody()) { out.write("{}".getBytes(StandardCharsets.UTF_8)); } });
            assertEquals("AI_STREAM_UNSUPPORTED",assertThrows(ApiProblem.class,()->upstream.agentStream(url,"test-key","test-model",java.util.List.of(),java.util.List.of(),System.nanoTime()+5_000_000_000L,t->{})).code);
            assertEquals(2,attempts.get());
        } finally { server.stop(0); }
    }
    @Test void toolOnlyCompletionsPreserveCorrelationAndUsageAndRejectMalformedCalls() {
        var content="{\"choices\":[{\"finish_reason\":\"tool_calls\",\"message\":{\"content\":null,\"tool_calls\":[{\"id\":\"call-1\",\"type\":\"function\",\"function\":{\"name\":\"profile_get\",\"arguments\":\"{}\"}}]}}],\"usage\":{\"prompt_tokens\":11,\"completion_tokens\":4}}";
        var reply=AiUpstream.decodeAgent(200,content.getBytes(StandardCharsets.UTF_8));
        assertEquals("",reply.content()); assertEquals("call-1",reply.toolCalls().getFirst().id()); assertEquals(11L,reply.input());
        assertThrows(ApiProblem.class,()->AiUpstream.decodeAgent(200,content.replace("\\\"{}\\\"","\\\"[]\\\"").replace("\"arguments\":\"{}\"","\"arguments\":\"[]\"").getBytes(StandardCharsets.UTF_8)));
        assertEquals("AI_TOOLS_UNSUPPORTED",assertThrows(ApiProblem.class,()->AiUpstream.decodeAgent(400,"upstream secret".getBytes(StandardCharsets.UTF_8))).code);
        assertThrows(ApiProblem.class,()->AiUpstream.decodeAgent(200,new byte[1_048_577]));
        var text=AiUpstream.decodeAgent(200,"{\"choices\":[{\"message\":{\"content\":\"你好\",\"tool_calls\":null}}]}".getBytes(StandardCharsets.UTF_8));
        assertTrue(text.toolCalls().isEmpty());
    }
    @Test void planningRetainsContentAndRejectsTruncatedOrOversizedCompletions() {
        var reply=AiUpstream.decodeCompletion(200,"{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"{\\\"questions\\\":[]}\"}}],\"usage\":{\"prompt_tokens\":7,\"completion_tokens\":3}}".getBytes(StandardCharsets.UTF_8));
        assertEquals("{\"questions\":[]}",reply.content()); assertEquals(7L,reply.input());
        assertThrows(ApiProblem.class,()->AiUpstream.decodeCompletion(200,"{\"choices\":[{\"finish_reason\":\"length\",\"message\":{\"content\":\"partial\"}}]}".getBytes(StandardCharsets.UTF_8)));
        assertThrows(ApiProblem.class,()->AiUpstream.decodeCompletion(200,new byte[1_048_577]));
    }
    private AiUpstream.Result decode(int status,String json,boolean check) {
        return AiUpstream.decode(status,json.getBytes(StandardCharsets.UTF_8),check);
    }
    @Test
    void parsesModelsAndGenerationWithoutExposingResponseText() {
        assertEquals(java.util.List.of("a","b"),decode(200,"{\"data\":[{\"id\":\"b\"},{\"id\":\"a\"},{\"id\":\"a\"}]}",false).models());
        var result=decode(200,"{\"choices\":[{\"message\":{\"content\":\"OK\"}}],\"usage\":{\"prompt_tokens\":3,\"completion_tokens\":1}}",true);
        assertEquals(3L,result.input()); assertEquals(1L,result.output());
        assertNull(decode(200,"{\"choices\":[{\"message\":{\"content\":\"OK\"}}]}",true).input());
    }
    @Test
    void sanitizesAuthenticationRedirectAndProtocolErrors() {
        var auth=assertThrows(ApiProblem.class,()->decode(401,"secret upstream response",false));
        assertEquals(502,auth.status); assertEquals("AI_UPSTREAM_AUTH_FAILED",auth.code);
        assertFalse(auth.getMessage().contains("secret"));
        assertThrows(ApiProblem.class,()->decode(302,"",false));
        assertEquals("AI_PROTOCOL_UNSUPPORTED",assertThrows(ApiProblem.class,()->decode(404,"",false)).code);
        assertEquals("AI_PROTOCOL_UNSUPPORTED",assertThrows(ApiProblem.class,()->decode(200,"{}",false)).code);
        assertThrows(ApiProblem.class,()->decode(200,"not json",true));
        assertThrows(ApiProblem.class,()->AiUpstream.decode(200,new byte[1_048_577],false));
    }
    @Test
    void rejectsPrivateDnsAndExpiredRequestWithoutDispatch() {
        assertThrows(java.net.UnknownHostException.class,()->AiUpstream.PUBLIC_DNS.resolve("127.0.0.1"));
        assertThrows(java.net.UnknownHostException.class,()->AiUpstream.PUBLIC_DNS.resolve("::1"));
        var upstream=new AiUpstream(new MockEnvironment());
        assertEquals("AI_ENDPOINT_INVALID",assertThrows(ApiProblem.class,()->upstream.validate("https://127.0.0.1",System.nanoTime()+1_000_000_000L)).code);
        assertEquals("AI_UPSTREAM_TIMEOUT",assertThrows(ApiProblem.class,()->upstream.call("https://example.com","secret","model",true,0)).code);
    }

    @Test
    void localAccessRequiresOptInAndExcludesPublicHttpAndMetadata() throws Exception {
        var env=new MockEnvironment();
        var upstream=new AiUpstream(env);
        long deadline=System.nanoTime()+5_000_000_000L;
        assertThrows(ApiProblem.class,()->upstream.validate("http://127.0.0.1:11434/v1",deadline));
        assertThrows(ApiProblem.class,()->upstream.validate("https://127.0.0.1/v1",deadline));
        env.setProperty("AI_ALLOW_LOCAL_API","true");
        assertDoesNotThrow(()->upstream.validate("http://127.0.0.1:11434/v1",deadline));
        assertDoesNotThrow(()->upstream.validate("http://192.168.1.1/v1",deadline));
        assertThrows(ApiProblem.class,()->upstream.validate("http://8.8.8.8/v1",deadline));
        assertThrows(ApiProblem.class,()->upstream.validate("http://169.254.169.254/v1",deadline));

        var server=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/v1/models",exchange -> {
            byte[] body="{\"data\":[{\"id\":\"local-model\"}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200,body.length);
            try(var out=exchange.getResponseBody()) { out.write(body); }
        });
        server.start();
        try {
            String url="http://127.0.0.1:"+server.getAddress().getPort()+"/v1";
            assertEquals(java.util.List.of("local-model"),upstream.call(url,"ollama","local-model",false,System.nanoTime()+5_000_000_000L).models());
            env.setProperty("AI_ALLOW_LOCAL_API","false");
            assertThrows(ApiProblem.class,()->upstream.call(url,"ollama","local-model",false,System.nanoTime()+5_000_000_000L));
        } finally { server.stop(0); }
    }

    @Test void iconLookupUsesTheEndpointFaviconAndItsHtmlLink() throws Exception {
        byte[] png={(byte)0x89,'P','N','G',13,10,26,10,0,0,0,0};
        var server=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/favicon.ico",exchange->{ exchange.sendResponseHeaders(200,png.length);
            try(var out=exchange.getResponseBody()) { out.write(png); } });
        server.start();
        var upstream=new AiUpstream(new MockEnvironment().withProperty("AI_ALLOW_LOCAL_API","true"));
        try {
            String url="http://127.0.0.1:"+server.getAddress().getPort()+"/v1";
            String icon=upstream.fetchIcon(url);
            assertNotNull(icon); assertTrue(icon.startsWith("data:image/png;base64,"));
            assertNull(new AiUpstream(new MockEnvironment()).fetchIcon(url));
        } finally { server.stop(0); }

        // Without favicon.ico the page's own icon link is followed.
        var page=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        page.createContext("/favicon.ico",exchange->{ exchange.sendResponseHeaders(404,-1); });
        page.createContext("/logo.png",exchange->{ exchange.sendResponseHeaders(200,png.length);
            try(var out=exchange.getResponseBody()) { out.write(png); } });
        page.createContext("/",exchange->{
            byte[] html="<html><head><link rel=\"icon\" href=\"/logo.png\"></head></html>".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type","text/html; charset=utf-8");
            exchange.sendResponseHeaders(200,html.length);
            try(var out=exchange.getResponseBody()) { out.write(html); } });
        page.start();
        try {
            String url="http://127.0.0.1:"+page.getAddress().getPort()+"/v1";
            String icon=upstream.fetchIcon(url);
            assertNotNull(icon); assertTrue(icon.startsWith("data:image/png;base64,"));
        } finally { page.stop(0); }
    }
    @Test void iconLookupFollowsAllowlistedRedirectsOnly() throws Exception {
        byte[] png={(byte)0x89,'P','N','G',13,10,26,10,0,0,0,0};
        var server=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/favicon.ico",exchange->{
            exchange.getResponseHeaders().set("Location","/art/logo.png"); exchange.sendResponseHeaders(302,-1); });
        server.createContext("/art/logo.png",exchange->{ exchange.sendResponseHeaders(200,png.length);
            try(var out=exchange.getResponseBody()) { out.write(png); } });
        server.start();
        var upstream=new AiUpstream(new MockEnvironment().withProperty("AI_ALLOW_LOCAL_API","true"));
        try {
            String url="http://127.0.0.1:"+server.getAddress().getPort()+"/v1";
            assertTrue(upstream.fetchIcon(url).startsWith("data:image/png;base64,"));
        } finally { server.stop(0); }

        // A redirect outside the allowed address policy is not followed.
        var escape=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        escape.createContext("/favicon.ico",exchange->{
            exchange.getResponseHeaders().set("Location","http://8.8.8.8/favicon.ico"); exchange.sendResponseHeaders(302,-1); });
        escape.start();
        try {
            String url="http://127.0.0.1:"+escape.getAddress().getPort()+"/v1";
            assertNull(upstream.fetchIcon(url));
        } finally { escape.stop(0); }
    }
    @Test void iconHostAndFormatHelpersStayWithinPNGSites() {
        assertEquals("aliyuncs.com",AiUpstream.parentHost("llm-7epvehwcka8ijyxw-cn-beijing.maas.aliyuncs.com"));
        assertEquals("openai.com",AiUpstream.parentHost("api.openai.com"));
        assertEquals("example.com.cn",AiUpstream.parentHost("api.example.com.cn"));
        assertNull(AiUpstream.parentHost("example.com"));
        assertNull(AiUpstream.parentHost("127.0.0.1"));
        assertNull(AiUpstream.iconDataUri("not an image".getBytes(StandardCharsets.UTF_8)));
        assertEquals("data:image/png;base64,",AiUpstream.iconDataUri(new byte[]{(byte)0x89,'P','N','G',13,10,26,10,0,0,0,0}).substring(0,22));
    }
}
