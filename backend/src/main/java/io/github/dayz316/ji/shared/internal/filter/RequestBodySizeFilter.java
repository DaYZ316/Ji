package io.github.dayz316.ji.shared.internal.filter;

import io.github.dayz316.ji.shared.api.ProblemResponses;
import io.github.dayz316.ji.shared.internal.config.SecurityHardeningProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.jspecify.annotations.NonNull;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;

/**
 * Enforces per-endpoint request payload limits before JSON deserialization buffers unbounded bodies.
 */
@Component
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RequestBodySizeFilter extends OncePerRequestFilter {
    private static final String MEAL_PARSE_PATH = "/api/v1/ai/inline/meal-parse";
    private static final String MEAL_LOG_PATH = "/api/v1/ai/inline/meal-logs";
    private static final String AVATAR_PATH = "/api/v1/users/me/avatar";
    private static final String TASKS_PREFIX = "/api/v1/ai/tasks/";
    private static final String TURNS_SUFFIX = "/turns";

    private final SecurityHardeningProperties.BodyLimit settings;
    private final ProblemResponses problems;

    public RequestBodySizeFilter(SecurityHardeningProperties properties, ProblemResponses problems) {
        this.settings = properties.bodyLimit();
        this.problems = problems;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        if (!settings.enabled() || !isCheckedRequest(request)) {
            chain.doFilter(request, response);
            return;
        }
        long maxBytes = maxBytesFor(request.getRequestURI());
        long declaredLength = request.getContentLengthLong();
        if (declaredLength > maxBytes) {
            problems.write(request, response, 413, "PAYLOAD_TOO_LARGE", "problem.payloadTooLarge", 0);
            return;
        }
        try {
            chain.doFilter(new BoundedRequestWrapper(request, maxBytes), response);
        } catch (PayloadTooLargeException ex) {
            writeTooLargeIfPossible(request, response);
        } catch (ServletException ex) {
            if (hasPayloadTooLargeCause(ex)) {
                writeTooLargeIfPossible(request, response);
                return;
            }
            throw ex;
        }
    }

    private void writeTooLargeIfPossible(HttpServletRequest request, HttpServletResponse response) throws IOException {
        if (!response.isCommitted()) {
            problems.write(request, response, 413, "PAYLOAD_TOO_LARGE", "problem.payloadTooLarge", 0);
        }
    }

    private static boolean hasPayloadTooLargeCause(Throwable throwable) {
        Throwable current = throwable;
        while (current != null) {
            if (current instanceof PayloadTooLargeException) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }

    private static boolean isCheckedRequest(HttpServletRequest request) {
        String path = request.getRequestURI();
        if (path == null || !path.startsWith("/api/")) {
            return false;
        }
        String method = request.getMethod();
        return "POST".equalsIgnoreCase(method)
            || "PUT".equalsIgnoreCase(method)
            || "PATCH".equalsIgnoreCase(method)
            || "DELETE".equalsIgnoreCase(method);
    }

    private long maxBytesFor(String path) {
        if (MEAL_PARSE_PATH.equals(path) || MEAL_LOG_PATH.equals(path)) {
            return settings.mealParseMaxBytes();
        }
        if (AVATAR_PATH.equals(path)) {
            return settings.avatarMaxBytes();
        }
        if (isChatTurnPath(path)) {
            return settings.chatTurnMaxBytes();
        }
        return settings.defaultMaxBytes();
    }

    private static boolean isChatTurnPath(String path) {
        if (!path.startsWith(TASKS_PREFIX) || !path.endsWith(TURNS_SUFFIX)) {
            return false;
        }
        int idEnd = path.length() - TURNS_SUFFIX.length();
        if (idEnd <= TASKS_PREFIX.length()) {
            return false;
        }
        return path.indexOf('/', TASKS_PREFIX.length()) == idEnd;
    }

    private static final class BoundedRequestWrapper extends HttpServletRequestWrapper {
        private final long maxBytes;
        private ServletInputStream wrappedStream;
        private BufferedReader reader;

        BoundedRequestWrapper(HttpServletRequest request, long maxBytes) {
            super(request);
            this.maxBytes = maxBytes;
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (wrappedStream == null) {
                wrappedStream = new BoundedServletInputStream(super.getInputStream(), maxBytes);
            }
            return wrappedStream;
        }

        @Override
        public BufferedReader getReader() throws IOException {
            if (reader == null) {
                String encoding = getCharacterEncoding();
                Charset charset = encoding == null || encoding.isBlank()
                    ? StandardCharsets.UTF_8
                    : Charset.forName(encoding);
                reader = new BufferedReader(new InputStreamReader(getInputStream(), charset));
            }
            return reader;
        }
    }

    private static final class BoundedServletInputStream extends ServletInputStream {
        private final ServletInputStream delegate;
        private final long maxBytes;
        private long totalRead;

        BoundedServletInputStream(ServletInputStream delegate, long maxBytes) {
            this.delegate = delegate;
            this.maxBytes = maxBytes;
        }

        private void count(int delta) throws IOException {
            if (delta <= 0) {
                return;
            }
            totalRead += delta;
            if (totalRead > maxBytes) {
                throw new PayloadTooLargeException("Request body exceeds " + maxBytes + " bytes");
            }
        }

        @Override
        public int read() throws IOException {
            int value = delegate.read();
            if (value != -1) {
                count(1);
            }
            return value;
        }

        @Override
        public int read(byte @NonNull [] b, int off, int len) throws IOException {
            int n = delegate.read(b, off, len);
            if (n > 0) {
                count(n);
            }
            return n;
        }

        @Override
        public boolean isFinished() {
            return delegate.isFinished();
        }

        @Override
        public boolean isReady() {
            return delegate.isReady();
        }

        @Override
        public void setReadListener(ReadListener readListener) {
            delegate.setReadListener(readListener);
        }
    }
}
