package io.github.dayz316.ji.support;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"spring.config.import=", "app.auth.cleanup.enabled=false", "app.ai.cleanup.enabled=false", "app.ai.tasks.enabled=false", "app.identity.profile-cache.enabled=false", "AI_CHAT_STREAM_ENABLED=false", "app.security.rate-limit.enabled=false"})
public abstract class InfrastructureTestSupport {

    protected static final PostgreSQLContainer DATABASE = new PostgreSQLContainer("postgres:18-alpine")
        .withDatabaseName("ji_test")
        .withUrlParam("socketTimeout", "2");

    static {
        DATABASE.start();
    }

    protected final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    protected final JsonMapper jsonMapper = JsonMapper.builder().build();
    @LocalServerPort
    protected int port;

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        registry.add("app.auth.signing-key", () -> "dGVzdC1vbmx5LXJhbmRvbS1rZXktMzItYnl0ZXMtbG9uZyE=");
        registry.add("app.auth.github.client-id", () -> "");
        registry.add("app.auth.github.client-secret", () -> "");
        registry.add("app.auth.github.callback-url", () -> "");
        registry.add("app.auth.google.client-id", () -> "");
        registry.add("app.auth.google.client-secret", () -> "");
        registry.add("app.auth.google.callback-url", () -> "");
        registry.add("spring.datasource.url", DATABASE::getJdbcUrl);
        registry.add("spring.datasource.username", DATABASE::getUsername);
        registry.add("spring.datasource.password", DATABASE::getPassword);
    }

    protected HttpResponse<String> get(String path) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
            .timeout(Duration.ofSeconds(15)).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    protected JsonNode json(HttpResponse<String> response) {
        return jsonMapper.readTree(response.body());
    }
}
