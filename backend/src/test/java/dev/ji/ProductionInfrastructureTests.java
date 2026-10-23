package dev.ji;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.persistence.EntityManagerFactory;
import org.flywaydb.core.Flyway;

import javax.sql.DataSource;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("prod")
class ProductionInfrastructureTests extends InfrastructureTestSupport {

    @Autowired
    DataSource dataSource;

    @Autowired
    EntityManagerFactory entityManagerFactory;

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
                assertEquals(java.util.Set.of("flyway_schema_history", "app_user", "login_session", "membership_subscription"), tables);
            }
        }
        assertEquals("ji", flyway.getConfiguration().getDefaultSchema());
        assertFalse(flyway.getConfiguration().isBaselineOnMigrate());
        assertEquals("ji", entityManagerFactory.getProperties().get("hibernate.default_schema"));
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
