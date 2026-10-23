package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.ResultSet;
import javax.sql.DataSource;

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
    void developmentDocumentationIncludesAccountPaths() throws Exception {
        var document = get("/v3/api-docs");
        assertEquals(200, document.statusCode());
        assertEquals("迹 API", json(document).get("info").get("title").asString());
        assertTrue(json(document).path("paths").has("/api/v1/auth/login"));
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
    void flywayInitializesAccountAndMembershipTables() throws Exception {
        var tables = new java.util.HashSet<String>();
        try (Connection connection = dataSource.getConnection();
             ResultSet rows = connection.createStatement().executeQuery(
                 "select tablename from pg_tables where schemaname = 'public'")) {
            while (rows.next()) tables.add(rows.getString(1));
        }
        assertEquals(java.util.Set.of("flyway_schema_history", "app_user", "login_session", "membership_subscription"), tables);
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

    @Test
    void roleMigrationPreservesExistingV1UsersAndRejectsUnknownRoles() throws Exception {
        String schema = "migration_" + java.util.UUID.randomUUID().toString().replace("-", "");
        var v1 = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("1").load();
        v1.migrate();
        try (var connection = dataSource.getConnection(); var statement = connection.createStatement()) {
            String id = java.util.UUID.randomUUID().toString();
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,created_at) values ('" + id + "','existing','existing','test-only',now())");
            org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load().migrate();
            try (var rows = statement.executeQuery("select role from " + schema + ".app_user where id='" + id + "'")) {
                assertTrue(rows.next());
                assertEquals("USER", rows.getString(1));
            }
            assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("update " + schema + ".app_user set role='UNKNOWN'"));
        }
    }
}
