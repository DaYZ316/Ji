package io.github.dayz316.ji.administration.internal.controller;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.sql.DataSource;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/v1/admin/flyway")
public class AdminFlywayController {
    // Admin views tolerate a short stale window; refresh=true bypasses it.
    private static final Duration CACHE_TTL = Duration.ofSeconds(30);
    private static final int DEFAULT_PAGE_SIZE = 10;
    private static final int MAX_PAGE_SIZE = 100;

    private final Flyway flyway;
    private final DataSource dataSource;
    private final Clock clock;
    private final ConcurrentHashMap<String, Optional<String>> sqlCache = new ConcurrentHashMap<>();
    private volatile CacheEntry cache;

    @Autowired
    public AdminFlywayController(Flyway flyway, DataSource dataSource, Clock clock) {
        this.flyway = flyway;
        this.dataSource = dataSource;
        this.clock = clock;
    }

    public AdminFlywayController(Flyway flyway, DataSource dataSource) {
        this(flyway, dataSource, Clock.systemUTC());
    }

    private boolean isFresh(CacheEntry entry) {
        return entry != null && entry.checkedAt().plus(CACHE_TTL).isAfter(clock.instant());
    }

    private static Migration find(CacheEntry entry, String id) {
        return entry.migrations().stream().filter(migration -> migration.id().equals(id)).findFirst()
            .orElse(null);
    }

    private static String searchable(Migration migration) {
        return ((migration.version() == null ? "" : migration.version()) + " "
            + migration.description() + " " + migration.script()).toLowerCase(Locale.ROOT);
    }

    private static Migration migration(MigrationInfo info) {
        String script = info.getScript();
        Integer rank = info.getInstalledRank();
        String id = rank == null ? "pending:" + script : "installed:" + rank;
        return new Migration(id, info.getVersion() == null ? null : info.getVersion().toString(),
            info.getDescription(), script, info.getState().getDisplayName(),
            info.getInstalledOn() == null ? null : info.getInstalledOn().toInstant(), info.getInstalledBy(),
            info.getExecutionTime(), info.getChecksum());
    }

    private String sql(String script) {
        if (script == null || !script.endsWith(".sql") || script.contains("/") || script.contains("\\")
            || script.contains("..")) {
            return null;
        }
        return sqlCache.computeIfAbsent(script, key -> {
            try (var stream = AdminFlywayController.class.getResourceAsStream("/db/migration/" + key)) {
                return Optional.ofNullable(stream == null ? null : new String(stream.readAllBytes(), StandardCharsets.UTF_8));
            } catch (IOException e) {
                throw new IllegalStateException("Unable to read bundled migration", e);
            }
        }).orElse(null);
    }

    @GetMapping
    public ResponseEntity<Snapshot> snapshot(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(required = false) String query,
        @RequestParam(required = false) String status,
        @RequestParam(defaultValue = "false") boolean refresh) throws SQLException {
        var entry = cache(refresh);
        // Page in memory: the history is small, and info() is authoritative for pending,
        // missing and checksum-derived states that a plain history-table query would lose.
        var normalizedQuery = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        var filtered = entry.migrations().stream()
            .filter(migration -> status == null || status.isBlank()
                || migration.state().equals(status))
            .filter(migration -> normalizedQuery.isEmpty()
                || searchable(migration).contains(normalizedQuery))
            .toList();
        var safeSize = size <= 0 ? DEFAULT_PAGE_SIZE : Math.min(size, MAX_PAGE_SIZE);
        var totalElements = filtered.size();
        var totalPages = (totalElements + safeSize - 1) / safeSize;
        var safePage = totalPages == 0 ? 0 : Math.clamp(page, 0, totalPages - 1);
        var from = safePage * safeSize;
        var pageItems = filtered.subList(from, Math.min(from + safeSize, totalElements));
        var states = entry.migrations().stream().map(Migration::state).distinct().toList();
        var result = new Snapshot(entry.schema(), entry.currentVersion(), entry.pendingCount(),
            entry.validation(), entry.checkedAt(), states, entry.migrations().size(), safePage,
            safeSize, totalElements, totalPages, pageItems);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }

    @GetMapping("/{id}")
    public ResponseEntity<MigrationDetail> migration(@PathVariable String id) throws SQLException {
        var entry = cache(false);
        var summary = find(entry, id);
        if (summary == null) {
            summary = find(cache(true), id);
        }
        if (summary == null) {
            return ResponseEntity.notFound().build();
        }
        var detail = new MigrationDetail(summary.id(), summary.version(), summary.description(),
            summary.script(), summary.state(), summary.installedOn(), summary.installedBy(),
            summary.executionTimeMs(), summary.checksum(), sql(summary.script()));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(detail);
    }

    private CacheEntry cache(boolean refresh) throws SQLException {
        var current = cache;
        if (!refresh && isFresh(current)) {
            return current;
        }
        synchronized (this) {
            current = cache;
            if (!refresh && isFresh(current)) {
                return current;
            }
            var loaded = load();
            cache = loaded;
            return loaded;
        }
    }

    private CacheEntry load() throws SQLException {
        var info = flyway.info();
        var current = info.current();
        var validation = flyway.validateWithResult().validationSuccessful ? "VALID" : "INVALID";
        var schema = flyway.getConfiguration().getDefaultSchema();
        if (schema == null) {
            try (var connection = dataSource.getConnection()) {
                schema = connection.getSchema();
            }
        }
        var migrations = Arrays.stream(info.all()).map(AdminFlywayController::migration).toList();
        return new CacheEntry(clock.instant(), schema, current == null || current.getVersion() == null
            ? null : current.getVersion().toString(), info.pending().length, validation, migrations);
    }

    private record CacheEntry(Instant checkedAt, String schema, String currentVersion, int pendingCount,
                              String validation, List<Migration> migrations) {
    }

    public record Snapshot(String schema, String currentVersion, int pendingCount, String validation,
                           Instant checkedAt, List<String> states, int allCount, int page, int size,
                           int totalElements, int totalPages, List<Migration> migrations) {
    }

    public record Migration(String id, String version, String description, String script, String state,
                            Instant installedOn, String installedBy, Integer executionTimeMs,
                            Integer checksum) {
    }

    public record MigrationDetail(String id, String version, String description, String script,
                                  String state, Instant installedOn, String installedBy,
                                  Integer executionTimeMs, Integer checksum, String sql) {
    }
}
