package io.github.dayz316.ji.ai.internal.service;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.*;

import static io.github.dayz316.ji.ai.internal.service.ResearchModels.*;

/**
 * Fixed provider endpoints; never fetches model supplied URLs on the application network.
 */
@Component
class TavilyClient {
    private final JsonMapper json;
    private final HttpClient http;

    @org.springframework.beans.factory.annotation.Autowired
    TavilyClient(JsonMapper json) {
        this(json, HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).followRedirects(HttpClient.Redirect.NEVER).build());
    }

    TavilyClient(JsonMapper json, HttpClient http) {
        this.json = json;
        this.http = http;
    }

    static String query(Search search) {
        String topic = switch (search.topic()) {
            case LOAD_SETS_REPS -> "resistance training load sets repetitions systematic review guideline";
            case REST_INTERVALS -> "resistance training inter set rest intervals systematic review";
            case INTENSITY_CALIBRATION ->
                "resistance training repetitions in reserve perceived exertion load calibration systematic review";
            case EXERCISE_TECHNIQUE -> "resistance exercise technique instruction public video transcript";
            case PROGRESSION -> "resistance training progression load adjustment guideline systematic review";
        };
        return topic + " " + (search.population() == null ? Population.HEALTHY_ADULTS : search.population()).name().toLowerCase(Locale.ROOT).replace('_', ' ')
            + (search.muscle() == null ? "" : " " + search.muscle().name().toLowerCase(Locale.ROOT));
    }

    static boolean publicUrl(String value) {
        try {
            var uri = URI.create(value);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || uri.getUserInfo() != null || uri.getPort() != -1 && uri.getPort() != 443 || value.length() > 2048) {
                return false;
            }
            host = host.toLowerCase(Locale.ROOT);
            // Only public DNS names. Reject numeric/IPv6, local names and metadata endpoints even if returned by a provider.
            return host.matches("[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.[a-z]{2,}") && !host.endsWith(".local") && !host.endsWith(".internal") && !host.endsWith(".localhost");
        } catch (RuntimeException ex) {
            return false;
        }
    }

    static Source source(Candidate candidate, JsonNode result, String now) {
        String text = result.path("raw_content").asString("").strip();
        if (text.length() > 12000) {
            text = text.substring(0, 12000);
        }
        String host = URI.create(candidate.url()).getHost().toLowerCase(Locale.ROOT);
        boolean video = "youtu.be".equals(host) || "youtube.com".equals(host) || host.endsWith(".youtube.com") || "bilibili.com".equals(host) || host.endsWith(".bilibili.com");
        String scope = "pubmed.ncbi.nlm.nih.gov".equals(host) ? "ABSTRACT" : "CONTENT_EXTRACT";
        if (video) {
            // Titles/descriptions are not evidence of video contents. Only explicit caption cues qualify.
            if (text.contains("-->") && text.matches("(?s).*\\d{2}:\\d{2}[:.]\\d{2}.*")) {
                scope = "TRANSCRIPT";
            } else {
                scope = "METADATA_ONLY";
            }
        }
        String status = text.isBlank() ? "UNREADABLE" : "METADATA_ONLY".equals(scope) ? "METADATA_ONLY" : "READ";
        if (text.isBlank()) {
            scope = "UNREADABLE";
        }
        return new Source(candidate.id(), hash(text), result.path("title").asString(candidate.title()), candidate.url(), result.path("author").asString(""), result.path("publishedDate").asString(""), now, scope, status, text);
    }

    JsonNode request(String endpoint, String key, Object body, Duration timeout) {
        if (!Set.of("search", "extract").contains(endpoint)) {
            throw new IllegalArgumentException();
        }
        try {
            var request = HttpRequest.newBuilder(URI.create("https://api.tavily.com/" + endpoint)).timeout(timeout)
                .header("Authorization", "Bearer " + key).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
            var pending = http.sendAsync(request, info -> new LimitedBody());
            HttpResponse<byte[]> response;
            try {
                response = pending.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
            } catch (TimeoutException ex) {
                pending.cancel(true);
                throw new ProviderFailure("RESEARCH_TIMEOUT");
            } catch (InterruptedException ex) {
                pending.cancel(true);
                throw ex;
            }
            if (response.statusCode() == 429 || response.statusCode() == 432 || response.statusCode() == 433) {
                throw new ProviderFailure("RESEARCH_PROVIDER_QUOTA");
            }
            if (response.statusCode() == 402) {
                throw new ProviderFailure("RESEARCH_PROVIDER_CREDITS");
            }
            if (response.statusCode() == 401 || response.statusCode() == 403) {
                throw new ProviderFailure("RESEARCH_UNCONFIGURED");
            }
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ProviderFailure("RESEARCH_PROVIDER_FAILED");
            }
            return json.readTree(response.body());
        } catch (ExecutionException ex) {
            if (ex.getCause() instanceof ProviderFailure p) {
                throw p;
            }
            throw new ProviderFailure(ex.getCause() instanceof HttpTimeoutException ? "RESEARCH_TIMEOUT" : "RESEARCH_PROVIDER_FAILED");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ProviderFailure("RESEARCH_INTERRUPTED");
        } catch (tools.jackson.core.JacksonException ex) {
            throw new ProviderFailure("RESEARCH_PROVIDER_FAILED");
        }
    }

    static final class LimitedBody implements HttpResponse.BodySubscriber<byte[]> {
        private final CompletableFuture<byte[]> result = new CompletableFuture<>();
        private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        private Flow.Subscription subscription;

        @Override
        public CompletionStage<byte[]> getBody() {
            return result;
        }

        @Override
        public void onSubscribe(Flow.Subscription subscription) {
            this.subscription = subscription;
            subscription.request(1);
        }

        @Override
        public void onNext(List<ByteBuffer> items) {
            for (var item : items) {
                if (bytes.size() + item.remaining() > 1_048_576) {
                    subscription.cancel();
                    result.completeExceptionally(new ProviderFailure("RESEARCH_RESPONSE_LIMIT"));
                    return;
                }
                var chunk = new byte[item.remaining()];
                item.get(chunk);
                bytes.writeBytes(chunk);
            }
            subscription.request(1);
        }

        @Override
        public void onError(Throwable error) {
            result.completeExceptionally(error);
        }

        @Override
        public void onComplete() {
            result.complete(bytes.toByteArray());
        }
    }

    static final class ProviderFailure extends RuntimeException {
        final String code;

        ProviderFailure(String code) {
            super(code);
            this.code = code;
        }
    }
}
