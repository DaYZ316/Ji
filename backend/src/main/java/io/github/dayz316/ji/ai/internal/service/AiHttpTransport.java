package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.service.AiModels.Protocol;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Metrics;
import io.micrometer.core.instrument.Timer;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.core5.io.CloseMode;
import org.apache.hc.core5.util.Timeout;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.io.InputStream;
import java.net.URI;
import java.time.Duration;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Function;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Owns the outbound HTTP lifecycle: named executor, capacity, deadlines, cancellation and the
 * address-aware resolver. Protocol codecs only see bounded response bytes or an SSE stream.
 */
@Component
public class AiHttpTransport {
    private static final String ANTHROPIC_VERSION = "2023-06-01";

    private final ExecutorService workers;
    private final Semaphore capacity;
    private final AiAddressPolicy addresses;
    private final Duration connectTimeout;
    private final Duration requestTimeout;
    private final MeterRegistry meters;

    @org.springframework.beans.factory.annotation.Autowired
    public AiHttpTransport(@Qualifier("aiUpstreamExecutor") ExecutorService workers,
                           AiProperties properties, AiAddressPolicy addresses, MeterRegistry meters) {
        this.workers = workers;
        this.capacity = new Semaphore(properties.upstream().maxConcurrency());
        this.addresses = addresses;
        this.connectTimeout = properties.upstream().connectTimeout();
        this.requestTimeout = properties.upstream().requestTimeout();
        this.meters = meters;
    }

    /**
     * Test/support constructor without a Spring meter registry.
     */
    public AiHttpTransport(ExecutorService workers, AiProperties.Upstream properties, AiAddressPolicy addresses) {
        this.workers = workers;
        this.capacity = new Semaphore(properties.maxConcurrency());
        this.addresses = addresses;
        this.connectTimeout = properties.connectTimeout();
        this.requestTimeout = properties.requestTimeout();
        this.meters = Metrics.globalRegistry;
    }

    private static <T> T decodeBytes(int status, byte[] bytes, Function<byte[], T> decoder) {
        if (status < 200 || status >= 300) {
            throw AiHttpErrors.httpError(status, bytes);
        }
        if (bytes.length > 1_048_576) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        return decoder.apply(bytes);
    }

    private static <T> T await(Future<T> future, long deadline) {
        return await(future, deadline, null);
    }

    private static <T> T await(Future<T> future, long deadline, CancelHandle handle) {
        try {
            return future.get(Math.max(1, deadline - System.nanoTime()), TimeUnit.NANOSECONDS);
        } catch (TimeoutException ex) {
            if (handle != null) {
                handle.cancel();
            }
            future.cancel(true);
            throw problem(504, "AI_UPSTREAM_TIMEOUT");
        } catch (InterruptedException ex) {
            if (handle != null) {
                handle.cancel();
            }
            future.cancel(true);
            Thread.currentThread().interrupt();
            throw problem(502, "AI_UPSTREAM_FAILED");
        } catch (ExecutionException ex) {
            if (ex.getCause() instanceof ApiProblem p) {
                throw p;
            }
            throw problem(502, "AI_UPSTREAM_FAILED");
        }
    }

    private static RestClient http(org.apache.hc.client5.http.impl.classic.CloseableHttpClient client) {
        return RestClient.builder()
            .requestFactory(new HttpComponentsClientHttpRequestFactory(client))
            .defaultHeader("User-Agent", "Ji/1").build();
    }

    private static RestClient.RequestBodySpec authorize(RestClient.RequestBodySpec request, Protocol protocol,
                                                        String key, String sessionId) {
        request = authorize(request, protocol, key);
        return sessionId == null ? request : request.header("x-opencode-session", sessionId);
    }

    private static RestClient.RequestBodySpec authorize(RestClient.RequestBodySpec request, Protocol protocol, String key) {
        return protocol == Protocol.ANTHROPIC_MESSAGES
            ? request.header("x-api-key", key).header("anthropic-version", ANTHROPIC_VERSION)
            : request.header("Authorization", "Bearer " + key);
    }

    private static RestClient.RequestHeadersSpec<?> authorize(RestClient.RequestHeadersSpec<?> request, Protocol protocol,
                                                              String key) {
        return protocol == Protocol.ANTHROPIC_MESSAGES
            ? request.header("x-api-key", key).header("anthropic-version", ANTHROPIC_VERSION)
            : request.header("Authorization", "Bearer " + key);
    }

    /**
     * Fixed supplier quota endpoints need their own authorization shape but the same capacity and resolver.
     */
    public RawResponse rawGet(URI uri, String authorization, String header, String value, long deadline) {
        var handle = new CancelHandle();
        return await(submit(() -> {
            if (handle.isCancelled()) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
            try (var client = client(uri, postSeconds(deadline))) {
                handle.attach(client);
                var request = http(client).get().uri(uri).header("Authorization", authorization)
                    .accept(MediaType.APPLICATION_JSON);
                if (header != null) {
                    request = request.header(header, value);
                }
                return request.exchange((req, response) -> new RawResponse(response.getStatusCode().value(),
                    response.getBody().readNBytes(1_048_577)));
            } catch (ApiProblem ex) {
                throw ex;
            } catch (Exception ex) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
        }), deadline, handle);
    }

    public <T> T get(URI uri, String key, Protocol protocol, long deadline, int maxBytes,
                     Function<byte[], T> decoder) {
        return measure(protocol, () -> getUnmeasured(uri, key, protocol, deadline, maxBytes, decoder));
    }

    private <T> T getUnmeasured(URI uri, String key, Protocol protocol, long deadline, int maxBytes,
                                Function<byte[], T> decoder) {
        var handle = new CancelHandle();
        return await(submit(() -> {
            if (handle.isCancelled()) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
            try (var client = client(uri, postSeconds(deadline))) {
                handle.attach(client);
                var request = http(client).get().uri(uri);
                request = authorize(request, protocol, key);
                return request.accept(MediaType.APPLICATION_JSON)
                    .exchange((req, response) -> decodeBytes(response.getStatusCode().value(),
                        response.getBody().readNBytes(maxBytes + 1), decoder));
            } catch (ApiProblem ex) {
                throw ex;
            } catch (Exception ex) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
        }), deadline, handle);
    }

    public <T> T post(URI uri, String key, Protocol protocol, String sessionId, Object body, long deadline,
                      int maxBytes, Function<byte[], T> decoder) {
        return measure(protocol, () -> postUnmeasured(uri, key, protocol, sessionId, body, deadline, maxBytes, decoder));
    }

    private <T> T postUnmeasured(URI uri, String key, Protocol protocol, String sessionId, Object body, long deadline,
                                 int maxBytes, Function<byte[], T> decoder) {
        var handle = new CancelHandle();
        return await(submit(() -> {
            if (handle.isCancelled()) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
            try (var client = client(uri, postSeconds(deadline))) {
                handle.attach(client);
                var request = http(client).post().uri(uri).contentType(MediaType.APPLICATION_JSON);
                request = authorize(request, protocol, key, sessionId);
                return request.body(body).accept(MediaType.APPLICATION_JSON)
                    .exchange((req, response) -> decodeBytes(response.getStatusCode().value(),
                        response.getBody().readNBytes(maxBytes + 1), decoder));
            } catch (ApiProblem ex) {
                throw ex;
            } catch (Exception ex) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
        }), deadline, handle);
    }

    public <T> T stream(URI uri, String key, Protocol protocol, String sessionId, Object body, long deadline,
                        StreamDecoder<T> decoder) {
        return measure(protocol, () -> streamUnmeasured(uri, key, protocol, sessionId, body, deadline, decoder));
    }

    private <T> T streamUnmeasured(URI uri, String key, Protocol protocol, String sessionId, Object body, long deadline,
                                   StreamDecoder<T> decoder) {
        var handle = new CancelHandle();
        return await(submit(() -> {
            if (handle.isCancelled()) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
            try (var client = streamClient(uri, deadline)) {
                handle.attach(client);
                var request = http(client).post().uri(uri).contentType(MediaType.APPLICATION_JSON);
                request = authorize(request, protocol, key, sessionId);
                return request.body(body).exchange((req, response) -> {
                    int status = response.getStatusCode().value();
                    if (status < 200 || status >= 300) {
                        throw AiHttpErrors.httpError(status, response.getBody().readNBytes(1_048_577));
                    }
                    var type = response.getHeaders().getContentType();
                    if (type == null || !MediaType.TEXT_EVENT_STREAM.isCompatibleWith(type)) {
                        throw problem(502, "AI_STREAM_UNSUPPORTED");
                    }
                    try {
                        return decoder.decode(response.getBody());
                    } catch (ApiProblem ex) {
                        throw ex;
                    } catch (Exception ex) {
                        throw problem(502, "AI_RESPONSE_INVALID");
                    }
                });
            } catch (ApiProblem ex) {
                throw ex;
            } catch (Exception ex) {
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
        }), deadline, handle);
    }

    public void validate(URI uri, long deadline) {
        var lookup = submit(() -> addresses.resolver(uri)
            .resolve(uri.getHost().replace("[", "").replace("]", "")));
        try {
            lookup.get(Math.max(1, deadline - System.nanoTime()), TimeUnit.NANOSECONDS);
        } catch (TimeoutException ex) {
            lookup.cancel(true);
            throw problem(504, "AI_UPSTREAM_TIMEOUT");
        } catch (InterruptedException ex) {
            lookup.cancel(true);
            Thread.currentThread().interrupt();
            throw problem(502, "AI_UPSTREAM_FAILED");
        } catch (ExecutionException ex) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
    }

    private <T> T measure(Protocol protocol, java.util.function.Supplier<T> call) {
        long started = System.nanoTime();
        try {
            T value = call.get();
            record(protocol, "success", started);
            return value;
        } catch (ApiProblem ex) {
            record(protocol, ex.code, started);
            throw ex;
        } catch (RuntimeException ex) {
            record(protocol, "failed", started);
            throw ex;
        }
    }

    private void record(Protocol protocol, String result, long started) {
        Timer.builder("ji.ai.upstream.duration")
            .tag("protocol", protocol.name()).tag("result", result)
            .register(meters)
            .record(System.nanoTime() - started, TimeUnit.NANOSECONDS);
    }

    private <T> Future<T> submit(Callable<T> task) {
        if (!capacity.tryAcquire()) {
            Counter.builder("ji.ai.upstream.busy").register(meters).increment();
            throw problem(503, "AI_UPSTREAM_BUSY").retryAfter(5);
        }
        try {
            return workers.submit(() -> {
                try {
                    return task.call();
                } finally {
                    capacity.release();
                }
            });
        } catch (RejectedExecutionException ex) {
            capacity.release();
            Counter.builder("ji.ai.upstream.busy").register(meters).increment();
            throw problem(503, "AI_UPSTREAM_BUSY").retryAfter(5);
        }
    }

    private int seconds(long deadline) {
        long remaining = Math.max(1, TimeUnit.NANOSECONDS.toSeconds(deadline - System.nanoTime()) + 1);
        return (int) Math.clamp(remaining, 1L, Math.max(1L, requestTimeout.toSeconds()));
    }

    private int postSeconds(long deadline) {
        long remaining = Math.max(1, TimeUnit.NANOSECONDS.toSeconds(deadline - System.nanoTime()) + 1);
        return (int) Math.clamp(remaining, 1L, Math.max(600L, requestTimeout.toSeconds()));
    }

    private org.apache.hc.client5.http.impl.classic.CloseableHttpClient streamClient(URI uri, long deadline) {
        int socketSeconds = (int) Math.max(1L, requestTimeout.toSeconds());
        long remaining = Math.max(1L, TimeUnit.NANOSECONDS.toSeconds(deadline - System.nanoTime()) + 1);
        int responseSeconds = (int) Math.clamp(remaining, 1L, 600L);
        var manager = PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(addresses.resolver(uri))
            .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofMilliseconds(connectTimeout.toMillis()))
                .setSocketTimeout(Timeout.ofSeconds(socketSeconds)).build()).build();
        var config = RequestConfig.custom().setResponseTimeout(Timeout.ofSeconds(responseSeconds))
            .setConnectionRequestTimeout(Timeout.ofMilliseconds(connectTimeout.toMillis())).build();
        return HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
            .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build();
    }

    private org.apache.hc.client5.http.impl.classic.CloseableHttpClient client(URI uri, int seconds) {
        var manager = PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(addresses.resolver(uri))
            .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofMilliseconds(connectTimeout.toMillis()))
                .setSocketTimeout(Timeout.ofSeconds(seconds)).build()).build();
        var config = RequestConfig.custom().setResponseTimeout(Timeout.ofSeconds(seconds))
            .setConnectionRequestTimeout(Timeout.ofMilliseconds(connectTimeout.toMillis())).build();
        return HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
            .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build();
    }

    @FunctionalInterface
    public interface StreamDecoder<T> {
        T decode(InputStream body) throws Exception;
    }

    public record RawResponse(int status, byte[] body) {
    }

    private static final class CancelHandle {
        private final AtomicBoolean cancelled = new AtomicBoolean();
        private volatile CloseableHttpClient client;

        void attach(CloseableHttpClient client) {
            this.client = client;
            if (cancelled.get()) {
                closeQuietly(client);
            }
        }

        void cancel() {
            cancelled.set(true);
            closeQuietly(client);
        }

        boolean isCancelled() {
            return cancelled.get();
        }

        private static void closeQuietly(CloseableHttpClient target) {
            if (target == null) {
                return;
            }
            try {
                target.close(CloseMode.IMMEDIATE);
            } catch (RuntimeException ignored) {
                // Best-effort abort of in-flight upstream socket.
            }
        }
    }
}
