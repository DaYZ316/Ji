package io.github.dayz316.ji.acceptance;

import com.zaxxer.hikari.HikariDataSource;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.apache.ibatis.session.SqlSessionFactory;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("prod")
class ProductionInfrastructureTests extends InfrastructureTestSupport {

    @Autowired
    DataSource dataSource;

    @Autowired
    SqlSessionFactory sqlSessionFactory;

    @Autowired
    UserMapper users;

    @Autowired
    Flyway flyway;

    @Test
    void productionInitializesBusinessTablesInItsOwnSchema() throws Exception {
        try (var connection = dataSource.getConnection();
             var statement = connection.createStatement()) {
            try (var rows = statement.executeQuery(
                "select tablename from pg_tables where schemaname = 'ji' order by tablename")) {
                var tables = new java.util.HashSet<String>();
                while (rows.next()) tables.add(rows.getString(1));
                assertEquals(java.util.Set.of("flyway_schema_history", "app_user", "login_session", "membership_subscription", "membership_redemption_code", "user_profile", "user_status_change", "oauth_identity", "oauth_flow", "exercise", "exercise_alias", "exercise_muscle", "exercise_equipment", "exercise_media", "exercise_favorite", "exercise_translation", "exercise_media_translation", "exercise_source", "ai_connection", "ai_selection", "ai_daily_usage", "ai_daily_budget", "ai_point_grant", "ai_point_redemption_code", "exercise_identity", "personal_exercise", "personal_exercise_alias", "personal_exercise_muscle", "personal_exercise_equipment", "personal_exercise_media", "personal_exercise_translation", "personal_exercise_media_translation", "training_plan", "training_plan_exercise", "training_plan_set", "training_weekly_schedule", "training_weekly_schedule_day", "workout", "workout_exercise", "workout_set", "workout_rest", "workout_pause", "training_operation", "ai_task", "ai_task_operation", "ai_task_entry", "ai_artifact_revision", "ai_memory", "ai_agent_preference", "ai_edit_proposal", "ai_tool_call", "ai_chat_event", "ai_notification", "ai_research_cache", "ai_research_daily_usage", "ai_connection_usage", "ai_official_channel", "ai_official_selection", "nutrition_profile", "personal_meal_template", "personal_meal_template_item", "meal_entry", "meal_entry_item", "nutrition_operation", "body_weight_entry", "nutrition_weekly_report", "training_mesocycle", "training_mesocycle_week", "training_weekly_progression", "training_preference", "ai_workout_report", "ai_task_image"), tables);
            }
        }
        assertEquals("ji", flyway.getConfiguration().getDefaultSchema());
        assertFalse(flyway.getConfiguration().isBaselineOnMigrate());
        var sql = sqlSessionFactory.getConfiguration().getMappedStatement(UserMapper.class.getName() + ".selectById")
            .getBoundSql(java.util.UUID.randomUUID()).getSql();
        assertTrue(sql.contains("ji.app_user"), sql);
        assertEquals(0, users.selectCount(null));
        var pool = dataSource.unwrap(HikariDataSource.class);
        assertEquals(5, pool.getMaximumPoolSize());
        assertEquals(1, pool.getMinimumIdle());
    }

    @Test
    void productionKeepsDocumentationAndOtherActuatorEndpointsPrivate() throws Exception {
        for (String path : new String[]{"/v3/api-docs", "/swagger-ui/index.html",
            "/swagger-ui.html", "/actuator/env", "/actuator/health/readiness"}) {
            assertEquals(401, get(path).statusCode(), path);
        }
        assertEquals(200, get("/actuator/health").statusCode());
        assertEquals(200, get("/actuator/health/liveness").statusCode());
        assertEquals(401, get("/api/v1/plans").statusCode());
    }
}
