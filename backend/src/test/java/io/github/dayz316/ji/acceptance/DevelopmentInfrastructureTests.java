package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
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
        assertEquals(java.util.Set.of("flyway_schema_history", "app_user", "login_session", "membership_subscription", "membership_redemption_code", "user_profile", "user_status_change", "oauth_identity", "oauth_flow", "exercise", "exercise_alias", "exercise_muscle", "exercise_equipment", "exercise_media", "exercise_favorite", "exercise_translation", "exercise_media_translation", "exercise_source", "ai_connection", "ai_selection", "ai_daily_usage", "ai_daily_budget", "ai_point_grant", "ai_point_redemption_code", "exercise_identity", "personal_exercise", "personal_exercise_alias", "personal_exercise_muscle", "personal_exercise_equipment", "personal_exercise_media", "personal_exercise_translation", "personal_exercise_media_translation", "training_plan", "training_plan_exercise", "training_plan_set", "training_weekly_schedule", "training_weekly_schedule_day", "workout", "workout_exercise", "workout_set", "workout_rest", "workout_pause", "training_operation", "ai_task", "ai_task_operation", "ai_task_entry", "ai_artifact_revision", "ai_memory", "ai_agent_preference", "ai_edit_proposal", "ai_tool_call", "ai_chat_event", "ai_notification", "ai_research_cache", "ai_research_daily_usage", "ai_connection_usage", "ai_official_channel", "ai_official_selection", "nutrition_profile", "personal_meal_template", "personal_meal_template_item", "meal_entry", "meal_entry_item", "nutrition_operation", "body_weight_entry", "nutrition_weekly_report", "training_mesocycle", "training_mesocycle_week", "training_weekly_progression", "training_preference", "ai_workout_report", "ai_task_image"), tables);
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
                assertEquals(0, rows.getInt(1));
            }
            assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("update " + schema + ".app_user set role='UNKNOWN'"));
        }
    }

    @Test
    void onboardingMigrationPreservesExistingAccountsAndDefaultsNewAccounts() throws Exception {
        String schema = "migration_" + java.util.UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("9").load().migrate();
        try (var connection = dataSource.getConnection(); var statement = connection.createStatement()) {
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,created_at) values (gen_random_uuid(),'existing','existing','test-only',now())");
            org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load().migrate();
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,created_at) values (gen_random_uuid(),'new_user','new_user','test-only',now())");
            try (var rows = statement.executeQuery("select username,onboarding_step from " + schema + ".app_user order by username")) {
                assertTrue(rows.next());
                assertEquals("existing", rows.getString(1));
                assertEquals(2, rows.getInt(2));
                assertTrue(rows.next());
                assertEquals("new_user", rows.getString(1));
                assertEquals(0, rows.getInt(2));
            }
            assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("update " + schema + ".app_user set onboarding_step='UNKNOWN'"));
        }
    }

    @Test
    void oauthMigrationPreservesLegacyGithubAccountsAndEnforcesGenericIdentityUniqueness() throws Exception {
        String schema = "migration_" + java.util.UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("4").load().migrate();
        String id = java.util.UUID.randomUUID().toString();
        try (var connection = dataSource.getConnection(); var statement = connection.createStatement()) {
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,github_id,nickname,created_at) values ('" + id + "','legacy_oauth','legacy_oauth',null,12345,'保留昵称',now())");
            org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load().migrate();
            try (var rows = statement.executeQuery("select u.password_hash,u.nickname,i.provider,i.subject from " + schema + ".app_user u join " + schema + ".oauth_identity i on i.user_id=u.id where u.id='" + id + "'")) {
                assertTrue(rows.next());
                assertNull(rows.getString(1));
                assertEquals("保留昵称", rows.getString(2));
                assertEquals("github", rows.getString(3));
                assertEquals("12345", rows.getString(4));
            }
            assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("insert into " + schema + ".oauth_identity(id,user_id,provider,subject,display_name,created_at) values (gen_random_uuid(),'" + id + "','github','other','duplicate-platform',now())"));
            String second = java.util.UUID.randomUUID().toString();
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,created_at) values ('" + second + "','second_user','second_user','preserved-password',now())");
            assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("insert into " + schema + ".oauth_identity(id,user_id,provider,subject,display_name,created_at) values (gen_random_uuid(),'" + second + "','github','12345','duplicate-owner',now())"));
            statement.executeUpdate("insert into " + schema + ".oauth_identity(id,user_id,provider,subject,display_name,created_at) values (gen_random_uuid(),'" + id + "','future-provider','string-subject','another-platform',now())");
        }
    }

    @Test
    void profileMigrationPreservesV2AccountsAndEnforcesProfileConstraints() throws Exception {
        String schema = "migration_" + java.util.UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("2").load().migrate();
        String id = java.util.UUID.randomUUID().toString();
        try (var connection = dataSource.getConnection(); var statement = connection.createStatement()) {
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,created_at,role) values ('" + id + "','existing','existing','preserved-hash',now(),'ADMIN')");
            statement.executeUpdate("insert into " + schema + ".login_session(id,user_id,refresh_hash,created_at,expires_at) values (gen_random_uuid(),'" + id + "','test-only-hash',now(),now()+interval '30 days')");
            statement.executeUpdate("insert into " + schema + ".membership_subscription(id,user_id,tier,starts_at,created_at,reason) values (gen_random_uuid(),'" + id + "','MEMBER',now(),now(),'保留测试')");
            org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load().migrate();
            try (var rows = statement.executeQuery("select role,status,nickname,password_hash from " + schema + ".app_user where id='" + id + "'")) {
                assertTrue(rows.next());
                assertEquals(1, rows.getInt(1));
                assertEquals(0, rows.getInt(2));
                assertNull(rows.getString(3));
                assertEquals("preserved-hash", rows.getString(4));
            }
            for (String table : java.util.List.of("login_session", "membership_subscription")) {
                try (var rows = statement.executeQuery("select count(*) from " + schema + "." + table)) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getInt(1));
                }
            }
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".user_profile")) {
                assertTrue(rows.next());
                assertEquals(0, rows.getInt(1));
            }
            assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("update " + schema + ".app_user set status='UNKNOWN'"));
            assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("update " + schema + ".app_user set nickname=repeat('a',33)"));
            statement.executeUpdate("insert into " + schema + ".user_profile(user_id,height_cm,weight_kg,updated_at) values ('" + id + "',300,1000,now())");
            for (String invalid : java.util.List.of("height_cm=0", "height_cm=300.1", "weight_kg=0", "weight_kg=1000.01", "gender='UNKNOWN'"))
                assertThrows(java.sql.SQLException.class, () -> statement.executeUpdate("update " + schema + ".user_profile set " + invalid));
        }
    }
}
