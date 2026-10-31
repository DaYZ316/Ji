package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;

class AiUpstreamTests {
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
        var upstream=new AiUpstream();
        assertDoesNotThrow(()->upstream.validate("http://127.0.0.1:11434/v1",System.nanoTime()+1_000_000_000L,true));
        assertThrows(ApiProblem.class,()->upstream.validate("http://127.0.0.1:11435/v1",System.nanoTime()+1_000_000_000L,true));
        assertThrows(ApiProblem.class,()->upstream.validate("http://127.0.0.1:11434/v1",System.nanoTime()+1_000_000_000L));
        assertEquals("AI_ENDPOINT_INVALID",assertThrows(ApiProblem.class,()->upstream.validate("https://127.0.0.1",System.nanoTime()+1_000_000_000L)).code);
        assertEquals("AI_UPSTREAM_TIMEOUT",assertThrows(ApiProblem.class,()->upstream.call("https://example.com","secret","model",true,0)).code);
    }
}
