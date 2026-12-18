package io.github.dayz316.ji.shared.internal.filter;

import io.github.dayz316.ji.shared.api.ProblemResponses;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties.BodyLimit;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties.RateLimit;
import org.junit.jupiter.api.Test;
import org.springframework.context.support.ResourceBundleMessageSource;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.json.ProblemDetailJacksonMixin;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

import static org.junit.jupiter.api.Assertions.*;

class RequestBodySizeFilterTests {
    private static final JsonMapper MAPPER = JsonMapper.builder()
        .addMixIn(ProblemDetail.class, ProblemDetailJacksonMixin.class)
        .build();

    @Test
    void rejectsOversizedDeclaredContentLengthBeforeChainRuns() throws Exception {
        var filter = new RequestBodySizeFilter(
            new SecurityHardeningProperties(RateLimit.defaults(), new BodyLimit(true, 1024, 4096, 2048)),
            problemResponses());
        var request = new MockHttpServletRequest("POST", "/api/v1/training-plans");
        request.setContent(new byte[1025]);
        var response = new MockHttpServletResponse();
        boolean[] called = new boolean[1];
        filter.doFilter(request, response, (req, res) -> called[0] = true);
        assertFalse(called[0]);
        assertEquals(413, response.getStatus());
        JsonNode body = MAPPER.readTree(response.getContentAsString(StandardCharsets.UTF_8));
        assertEquals("PAYLOAD_TOO_LARGE", body.get("code").asString());
    }

    @Test
    void enforcesStreamingLimitWhenContentLengthIsUnknown() throws Exception {
        var filter = new RequestBodySizeFilter(
            new SecurityHardeningProperties(RateLimit.defaults(), new BodyLimit(true, 1024, 4096, 2048)),
            problemResponses());
        var request = new MockHttpServletRequest("POST", "/api/v1/training-plans") {
            @Override
            public long getContentLengthLong() {
                return -1L;
            }
        };
        request.setContent(new byte[1500]);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, (req, res) -> req.getInputStream().readAllBytes());
        assertEquals(413, response.getStatus());
        JsonNode body = MAPPER.readTree(response.getContentAsString(StandardCharsets.UTF_8));
        assertEquals("PAYLOAD_TOO_LARGE", body.get("code").asString());
    }

    @Test
    void allowsLargerPayloadsOnMealParseUpToMealLimit() throws Exception {
        var filter = new RequestBodySizeFilter(
            new SecurityHardeningProperties(RateLimit.defaults(), new BodyLimit(true, 1024, 4096, 2048)),
            problemResponses());
        var allowedRequest = new MockHttpServletRequest("POST", "/api/v1/ai/inline/meal-parse");
        allowedRequest.setContent(new byte[2048]);
        var allowedResponse = new MockHttpServletResponse();
        filter.doFilter(allowedRequest, allowedResponse, (req, res) -> {
            assertEquals(2048, req.getInputStream().readAllBytes().length);
        });
        assertEquals(200, allowedResponse.getStatus());

        var rejectedRequest = new MockHttpServletRequest("POST", "/api/v1/ai/inline/meal-parse");
        rejectedRequest.setContent(new byte[4097]);
        var rejectedResponse = new MockHttpServletResponse();
        filter.doFilter(rejectedRequest, rejectedResponse, new MockFilterChain());
        assertEquals(413, rejectedResponse.getStatus());

        var allowedLogRequest = new MockHttpServletRequest("POST", "/api/v1/ai/inline/meal-logs");
        allowedLogRequest.setContent(new byte[2048]);
        var allowedLogResponse = new MockHttpServletResponse();
        filter.doFilter(allowedLogRequest, allowedLogResponse, (req, res) -> {
            assertEquals(2048, req.getInputStream().readAllBytes().length);
        });
        assertEquals(200, allowedLogResponse.getStatus());

        var rejectedLogRequest = new MockHttpServletRequest("POST", "/api/v1/ai/inline/meal-logs");
        rejectedLogRequest.setContent(new byte[4097]);
        var rejectedLogResponse = new MockHttpServletResponse();
        filter.doFilter(rejectedLogRequest, rejectedLogResponse, new MockFilterChain());
        assertEquals(413, rejectedLogResponse.getStatus());
    }

    @Test
    void allowsLargerPayloadsOnAvatarUploadUpToAvatarLimit() throws Exception {
        var filter = new RequestBodySizeFilter(
            new SecurityHardeningProperties(RateLimit.defaults(), new BodyLimit(true, 1024, 4096, 3072)),
            problemResponses());
        var allowedRequest = new MockHttpServletRequest("POST", "/api/v1/users/me/avatar");
        allowedRequest.setContent(new byte[2500]);
        var allowedResponse = new MockHttpServletResponse();
        filter.doFilter(allowedRequest, allowedResponse, (req, res) -> {
            assertEquals(2500, req.getInputStream().readAllBytes().length);
        });
        assertEquals(200, allowedResponse.getStatus());

        var rejectedRequest = new MockHttpServletRequest("POST", "/api/v1/users/me/avatar");
        rejectedRequest.setContent(new byte[3073]);
        var rejectedResponse = new MockHttpServletResponse();
        filter.doFilter(rejectedRequest, rejectedResponse, new MockFilterChain());
        assertEquals(413, rejectedResponse.getStatus());
    }

    @Test
    void allowsLargerPayloadsOnChatTurnsUpToChatTurnLimit() throws Exception {
        var filter = new RequestBodySizeFilter(
            new SecurityHardeningProperties(RateLimit.defaults(),
                new BodyLimit(true, 1024, 4096, 2048, 8192)),
            problemResponses());
        String path = "/api/v1/ai/tasks/11111111-1111-1111-1111-111111111111/turns";
        var allowedRequest = new MockHttpServletRequest("POST", path);
        allowedRequest.setContent(new byte[6000]);
        var allowedResponse = new MockHttpServletResponse();
        filter.doFilter(allowedRequest, allowedResponse, (req, res) -> {
            assertEquals(6000, req.getInputStream().readAllBytes().length);
        });
        assertEquals(200, allowedResponse.getStatus());

        var rejectedRequest = new MockHttpServletRequest("POST", path);
        rejectedRequest.setContent(new byte[8193]);
        var rejectedResponse = new MockHttpServletResponse();
        filter.doFilter(rejectedRequest, rejectedResponse, new MockFilterChain());
        assertEquals(413, rejectedResponse.getStatus());
        JsonNode body = MAPPER.readTree(rejectedResponse.getContentAsString(StandardCharsets.UTF_8));
        assertEquals("PAYLOAD_TOO_LARGE", body.get("code").asString());
    }

    @Test
    void skipsGetAndNonApiRequests() throws Exception {
        var filter = new RequestBodySizeFilter(
            new SecurityHardeningProperties(RateLimit.defaults(), new BodyLimit(true, 1024, 4096, 2048)),
            problemResponses());
        var getRequest = new MockHttpServletRequest("GET", "/api/v1/training-plans");
        getRequest.setContent(new byte[4096]);
        var getResponse = new MockHttpServletResponse();
        filter.doFilter(getRequest, getResponse, new MockFilterChain());
        assertEquals(200, getResponse.getStatus());

        var actuatorRequest = new MockHttpServletRequest("POST", "/actuator/health");
        actuatorRequest.setContent(new byte[4096]);
        var actuatorResponse = new MockHttpServletResponse();
        filter.doFilter(actuatorRequest, actuatorResponse, new MockFilterChain());
        assertEquals(200, actuatorResponse.getStatus());
    }

    private static ProblemResponses problemResponses() {
        var messages = new ResourceBundleMessageSource();
        messages.setBasename("messages");
        messages.setDefaultEncoding("UTF-8");
        messages.setFallbackToSystemLocale(false);
        var locales = new AcceptHeaderLocaleResolver();
        locales.setSupportedLocales(List.of(Locale.SIMPLIFIED_CHINESE, Locale.CHINESE, Locale.ENGLISH));
        locales.setDefaultLocale(Locale.SIMPLIFIED_CHINESE);
        return new ProblemResponses(messages, locales, MAPPER);
    }
}
