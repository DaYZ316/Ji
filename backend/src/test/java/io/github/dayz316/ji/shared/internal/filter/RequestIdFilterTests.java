package io.github.dayz316.ji.shared.internal.filter;

import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.*;

class RequestIdFilterTests {
    @Test
    void acceptsOnlyBoundedSafeClientIdsAndEchoesThem() throws Exception {
        var filter = new RequestIdFilter();
        var request = new MockHttpServletRequest("GET", "/api/v1/users/me");
        request.addHeader(RequestIdFilter.HEADER, "client-1._ok");
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        assertEquals("client-1._ok", response.getHeader(RequestIdFilter.HEADER));
        assertEquals("client-1._ok", request.getAttribute(RequestIdFilter.ATTRIBUTE));
        assertNull(MDC.get("requestId"));
    }

    @Test
    void replacesInvalidOrOversizedIdsWithoutReflectingThem() throws Exception {
        var filter = new RequestIdFilter();
        for (String invalid : new String[]{"bad id", "x".repeat(65), "line\nbreak", ""}) {
            var request = new MockHttpServletRequest("GET", "/api/v1/users/me");
            request.addHeader(RequestIdFilter.HEADER, invalid);
            var response = new MockHttpServletResponse();
            filter.doFilter(request, response, new MockFilterChain());
            String generated = response.getHeader(RequestIdFilter.HEADER);
            assertNotNull(generated);
            assertNotEquals(invalid, generated);
            assertTrue(generated.matches("[0-9a-f-]{36}"));
        }
    }

    @Test
    void wrapsExecutorTasksWithTheRequestIdAndClearsItAfterwards() throws Exception {
        var filter = new RequestIdFilter();
        var request = new MockHttpServletRequest("GET", "/api/v1/ai/events");
        request.addHeader(RequestIdFilter.HEADER, "request-42");
        var response = new MockHttpServletResponse();
        final String[] seen = new String[1];
        filter.doFilter(request, response, (req, res) ->
            RequestIdFilter.wrap(() -> seen[0] = RequestIdFilter.current()).run());
        assertEquals("request-42", seen[0]);
        assertNull(MDC.get("requestId"));
    }
}
