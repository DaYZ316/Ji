package io.github.dayz316.ji.administration.internal.controller;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/flyway")
public class AdminFlywayController {
    private final Flyway flyway;
    private final DataSource dataSource;

    public AdminFlywayController(Flyway flyway, DataSource dataSource) {
        this.flyway = flyway;
        this.dataSource = dataSource;
    }

    @GetMapping
    public ResponseEntity<Snapshot> snapshot() throws SQLException {
        var info = flyway.info();
        var current = info.current();
        String schema = flyway.getConfiguration().getDefaultSchema();
        if (schema == null) {
            try (var connection = dataSource.getConnection()) {
                schema = connection.getSchema();
            }
        }
        var migrations = Arrays.stream(info.all()).map(AdminFlywayController::migration).toList();
        var result = new Snapshot(schema, current == null || current.getVersion() == null
            ? null : current.getVersion().toString(), info.pending().length,
            flyway.validateWithResult().validationSuccessful ? "VALID" : "INVALID",
            Instant.now(), migrations);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }

    private static Migration migration(MigrationInfo info) {
        String script = info.getScript();
        Integer rank = info.getInstalledRank();
        String id = rank == null ? "pending:" + script : "installed:" + rank;
        return new Migration(id, info.getVersion() == null ? null : info.getVersion().toString(),
            info.getDescription(), script, info.getState().getDisplayName(),
            info.getInstalledOn() == null ? null : info.getInstalledOn().toInstant(), info.getInstalledBy(),
            info.getExecutionTime(), info.getChecksum(), sql(script));
    }

    private static String sql(String script) {
        if (script == null || !script.endsWith(".sql") || script.contains("/") || script.contains("\\")
            || script.contains("..")) return null;
        try (var stream = AdminFlywayController.class.getResourceAsStream("/db/migration/" + script)) {
            return stream == null ? null : new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException("Unable to read bundled migration", e);
        }
    }

    public record Snapshot(String schema, String currentVersion, int pendingCount, String validation,
                           Instant checkedAt, List<Migration> migrations) {}
    public record Migration(String id, String version, String description, String script, String state,
                            Instant installedOn, String installedBy, Integer executionTimeMs,
                            Integer checksum, String sql) {}
}
