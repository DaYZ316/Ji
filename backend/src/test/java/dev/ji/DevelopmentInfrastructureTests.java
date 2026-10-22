package dev.ji;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.ResultSet;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class DevelopmentInfrastructureTests extends InfrastructureTestSupport {

    @Autowired
    DataSource dataSource;

    @Test
    void healthIncludesDatabaseWithoutLeakingDetails() throws Exception {
        var response = get("/actuator/health");
        assertEquals(200, response.statusCode());
        assertEquals("UP", json(response).get("status").asString());
        assertFalse(json(response).has("components"));
    }

    @Test
    void developmentDocumentationIsAvailableWithoutBusinessPaths() throws Exception {
        var document = get("/v3/api-docs");
        assertEquals(200, document.statusCode());
        assertEquals("迹 API", json(document).get("info").get("title").asString());
        assertTrue(json(document).path("paths").isMissingNode() || json(document).path("paths").isEmpty());
        assertEquals(200, get("/swagger-ui/index.html").statusCode());
    }

    @Test
    void anonymousApiRequestsAreRejectedWithProblemDetails() throws Exception {
        var response = get("/api/v1/plans");
        assertEquals(401, response.statusCode());
        assertTrue(response.headers().firstValue("Content-Type").orElseThrow()
                .startsWith("application/problem+json"));
        assertEquals(401, json(response).get("status").asInt());
        assertEquals("/api/v1/plans", json(response).get("instance").asString());
        assertTrue(response.headers().firstValue("Set-Cookie").isEmpty());

        var post = client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/plans"))
                .POST(HttpRequest.BodyPublishers.ofString("{}")).build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(403, post.statusCode());
        assertEquals(403, json(post).get("status").asInt());
    }

    @Test
    void flywayInitializesWithoutCreatingBusinessTables() throws Exception {
        int tableCount = 0;
        try (Connection connection = dataSource.getConnection();
             ResultSet rows = connection.createStatement().executeQuery(
                     "select tablename from pg_tables where schemaname = 'public'")) {
            while (rows.next()) {
                assertEquals("flyway_schema_history", rows.getString(1));
                tableCount++;
            }
        }
        assertEquals(1, tableCount, "Only Flyway's own history table should exist.");
    }

    @Test
    void databaseOutageMakesHealthUnavailableButKeepsLivenessUp() throws Exception {
        var docker = DATABASE.getDockerClient();
        String containerId = DATABASE.getContainerId();
        docker.pauseContainerCmd(containerId).exec();
        try {
            var health = get("/actuator/health");
            assertEquals(503, health.statusCode());
            assertEquals("DOWN", json(health).get("status").asString());
            assertEquals(200, get("/actuator/health/liveness").statusCode());
        } finally {
            docker.unpauseContainerCmd(containerId).exec();
            long deadline = System.nanoTime() + java.time.Duration.ofSeconds(30).toNanos();
            while (get("/actuator/health").statusCode() != 200) {
                if (System.nanoTime() > deadline) fail("Database health did not recover.");
                Thread.sleep(250);
            }
        }
    }
}
