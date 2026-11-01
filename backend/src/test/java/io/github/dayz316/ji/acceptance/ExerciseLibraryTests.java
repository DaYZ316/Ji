package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import java.net.*;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class ExerciseLibraryTests extends InfrastructureTestSupport {
    @Autowired IdentityAdministration administration;
    @Autowired javax.sql.DataSource dataSource;

    @Test
    void translationMigrationPreservesCurrentSystemEditsAndPersonalData() throws Exception {
        String schema = "exercise_i18n_" + UUID.randomUUID().toString().replace("-", "");
        var baseline = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("12").load();
        baseline.migrate();
        UUID user = UUID.randomUUID();
        UUID personal = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var statement = connection.createStatement()) {
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,nickname,created_at) values ('" + user + "','i18n_legacy','i18n_legacy','unchanged-hash','保留资料',now())");
            statement.executeUpdate("insert into " + schema + ".exercise(id,name,normalized_name,origin,owner_id,status,category,record_type,created_at,updated_at) values ('" + personal + "','个人动作','个人动作',1,'" + user + "',1,0,0,now(),now())");
            statement.executeUpdate("update " + schema + ".exercise set tips='后台已修订' where english_name='Bench Press'");
            var upgraded = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load();
            upgraded.migrate();
            try (var rows = statement.executeQuery("select t.tips, e.tips from " + schema + ".exercise_translation t join " + schema + ".exercise e on e.id=t.exercise_id where e.english_name='Bench Press' and t.locale='zh-CN'")) {
                assertTrue(rows.next()); assertEquals("后台已修订", rows.getString(1)); assertEquals("后台已修订", rows.getString(2));
            }
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise_translation where exercise_id='" + personal + "'")) {
                assertTrue(rows.next()); assertEquals(0, rows.getInt(1));
            }
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise_translation where locale='en' and instructions=''")) {
                assertTrue(rows.next()); assertEquals(705, rows.getInt(1));
            }
            upgraded.migrate();
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise_translation")) {
                assertTrue(rows.next()); assertEquals(1410, rows.getInt(1));
            }
        }
    }

    @Test
    void migrationFromAccountOnlySchemaPreservesUsersAndDoesNotReseedEdits() throws Exception {
        String schema = "exercise_migration_" + UUID.randomUUID().toString().replace("-", "");
        var baseline = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("5").load();
        baseline.migrate();
        UUID user = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var statement = connection.createStatement()) {
            statement.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,nickname,created_at) values ('" + user + "','exercise_legacy','exercise_legacy','unchanged-hash','保留资料',now())");
            var migrated = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load();
            migrated.migrate();
            try (var rows = statement.executeQuery("select password_hash,nickname from " + schema + ".app_user where id='" + user + "'")) {
                assertTrue(rows.next()); assertEquals("unchanged-hash", rows.getString(1)); assertEquals("保留资料", rows.getString(2));
            }
            statement.executeUpdate("update " + schema + ".exercise set tips='后台已修订' where english_name='Bench Press'");
            migrated.migrate();
            try (var rows = statement.executeQuery("select tips from " + schema + ".exercise where english_name='Bench Press'")) {
                assertTrue(rows.next()); assertEquals("后台已修订", rows.getString(1));
            }
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise")) { assertTrue(rows.next()); assertEquals(705, rows.getInt(1)); }
        }
    }

    @Test
    void catalogueSearchRankingFiltersAndRealCsrfPaths() throws Exception {
        var browser = new Browser(); browser.register();
        assertEquals(401, get("/api/v1/exercises").statusCode());
        var all = browser.send("GET", "/exercises", null, false);
        assertEquals(200, all.statusCode(), all.body());
        assertTrue(json(all).get("totalElements").asInt() >= 500);
        assertEquals(30, json(all).get("items").size());
        var en = browser.send("GET", "/exercises?query=BENCH%20PRESS", null, false);
        assertEquals("杠铃卧推", json(en).get("items").get(0).get("name").asString());
        var alias = browser.send("GET", "/exercises?query=" + URLEncoder.encode("坐姿下拉", java.nio.charset.StandardCharsets.UTF_8), null, false);
        assertEquals("宽握高位下拉", json(alias).get("items").get(0).get("name").asString());
        var filtered = browser.send("GET", "/exercises?muscle=CHEST&equipment=DUMBBELL&category=STRENGTH&recordType=WEIGHT_REPS", null, false);
        assertEquals(200, filtered.statusCode());
        for (var item : json(filtered).get("items")) {
            assertTrue(item.get("primaryMuscles").toString().contains("CHEST"));
            assertTrue(item.get("equipment").toString().contains("DUMBBELL"));
        }
        for (String query : List.of("page=-1", "size=101", "muscle=UNKNOWN", "page=2147483647&size=100"))
            assertEquals(400, browser.send("GET", "/exercises?" + query, null, false).statusCode());
        assertEquals(0, json(browser.send("GET", "/exercises?query=%25%27%20OR%201%3D1", null, false)).get("totalElements").asInt());
        assertEquals(0, json(browser.send("GET", "/exercises?page=10000", null, false)).get("items").size());
        assertEquals(403, browser.send("POST", "/exercises", input("CSRF拒绝"), false).statusCode());
        assertEquals(200, browser.send("GET", "/auth/csrf", null, false).statusCode());
        var cookie = browser.cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals("ji_csrf")).findFirst().orElseThrow();
        assertEquals("/api/v1", cookie.getPath());
        assertEquals(201, browser.send("POST", "/exercises", input("CSRF路径通过"), true).statusCode());
    }

    @Test
    void personalOwnershipFavoritesCopyAndArchiveAreIsolated() throws Exception {
        var a = new Browser(); a.register(); var b = new Browser(); b.register();
        var created = a.send("POST", "/exercises", input("个人动作"), true);
        assertEquals(201, created.statusCode(), created.body());
        String id = json(created).get("id").asString();
        assertEquals("CUSTOM", json(created).get("origin").asString());
        assertEquals(404, b.send("GET", "/exercises/" + id, null, false).statusCode());
        assertEquals(404, b.send("PUT", "/exercises/" + id, input("越权"), true).statusCode());
        assertEquals(404, b.send("PUT", "/exercises/" + id + "/favorite", null, true).statusCode());
        assertEquals(404, b.send("PUT", "/exercises/" + id + "/status", Map.of("status", "ARCHIVED"), true).statusCode());
        assertEquals(204, a.send("PUT", "/exercises/" + id + "/favorite", null, true).statusCode());
        assertEquals(204, a.send("PUT", "/exercises/" + id + "/favorite", null, true).statusCode());
        assertEquals(1, json(a.send("GET", "/exercises?view=FAVORITES", null, false)).get("totalElements").asInt());
        assertEquals(0, json(b.send("GET", "/exercises?view=FAVORITES", null, false)).get("totalElements").asInt());
        assertEquals(200, a.send("PUT", "/exercises/" + id + "/status", Map.of("status", "ARCHIVED"), true).statusCode());
        assertEquals(0, json(a.send("GET", "/exercises?view=MINE", null, false)).get("totalElements").asInt());
        assertEquals(1, json(a.send("GET", "/exercises?view=MINE&archived=true", null, false)).get("totalElements").asInt());
        assertEquals(200, a.send("GET", "/exercises/" + id, null, false).statusCode());
        a.send("PUT", "/exercises/" + id + "/status", Map.of("status", "ACTIVE"), true);
        assertEquals(1, json(a.send("GET", "/exercises?view=FAVORITES", null, false)).get("totalElements").asInt());
        a.send("DELETE", "/exercises/" + id + "/favorite", null, true);
        assertEquals(0, json(a.send("GET", "/exercises?view=FAVORITES", null, false)).get("totalElements").asInt());
        var invalid = input("肌群重复"); invalid.put("secondaryMuscles", List.of("CHEST"));
        assertEquals(400, a.send("POST", "/exercises", invalid, true).statusCode());
        var system = json(a.send("GET", "/exercises?query=Bench%20Press", null, false)).get("items").get(0).get("id").asString();
        assertEquals(404, a.send("PUT", "/exercises/" + system, input("篡改系统"), true).statusCode());
        var copy = input("我的卧推"); copy.put("copiedFromId", system); copy.put("ownerId", b.id.toString()); copy.put("origin", "SYSTEM");
        var copied = a.send("POST", "/exercises", copy, true);
        if (copied.statusCode() == 400) {
            copy.remove("ownerId"); copy.remove("origin");
            copied = a.send("POST", "/exercises", copy, true);
        }
        assertEquals(201, copied.statusCode());
        assertEquals("CUSTOM", json(copied).get("origin").asString());
        assertFalse(json(copied).get("credit").get("sourceName").asString().isBlank());
        assertEquals(404, b.send("GET", "/exercises/" + json(copied).get("id").asString(), null, false).statusCode());
    }

    @Test
    void migrationBrowserRequiresAdminAndReturnsReadOnlyHistory() throws Exception {
        assertEquals(401, get("/api/v1/admin/flyway").statusCode());
        var user = new Browser(); user.register();
        assertEquals(403, user.send("GET", "/admin/flyway", null, false).statusCode());
        var admin = new Browser(); admin.register(); administration.promote(admin.id);
        var response = admin.send("GET", "/admin/flyway", null, false);
        assertEquals(200, response.statusCode(), response.body());
        assertTrue(response.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
        var snapshot = json(response);
        assertEquals("public", snapshot.get("schema").asString());
        assertEquals("VALID", snapshot.get("validation").asString());
        assertEquals(0, snapshot.get("pendingCount").asInt());
        assertTrue(snapshot.get("migrations").size() >= 14);
        assertTrue(snapshot.get("migrations").toString().contains("V1__初始化账号与会员.sql"));
        assertEquals(403, admin.send("POST", "/admin/flyway", null, true).statusCode());
    }

    @Test
    void adminDraftPublishWithdrawAndRepublishPreserveFavorites() throws Exception {
        var admin = new Browser(); admin.register(); administration.promote(admin.id);
        var user = new Browser(); user.register();
        assertEquals(403, user.send("GET", "/admin/exercises", null, false).statusCode());
        assertEquals(403, user.send("POST", "/admin/exercises", Map.of("exercise", input("禁止"), "media", List.of()), true).statusCode());
        var draft = admin.send("POST", "/admin/exercises", Map.of("exercise", input("系统审核"), "media", List.of()), true);
        assertEquals(201, draft.statusCode(), draft.body());
        String id = json(draft).get("id").asString();
        assertEquals("DRAFT", json(draft).get("status").asString());
        assertEquals(404, user.send("GET", "/exercises/" + id, null, false).statusCode());
        assertEquals(400, admin.send("PUT", "/admin/exercises/" + id + "/status", Map.of("status", "ACTIVE"), true).statusCode());
        var complete = input("系统审核完成"); complete.put("englishName", "Reviewed exercise"); complete.put("instructions", "准备并完成动作"); complete.put("tips", "稳定控制"); complete.put("mistakes", "避免甩动");
        var credit = Map.of("sourceName", "测试作者", "sourceUrl", "https://example.com/exercise", "author", "作者", "license", "CC BY 4.0", "licenseUrl", "https://creativecommons.org/licenses/by/4.0/", "changes", "测试说明");
        assertEquals(200, admin.send("PUT", "/admin/exercises/" + id, Map.of("exercise", complete, "credit", credit, "media", List.of()), true).statusCode());
        assertEquals(200, admin.send("PUT", "/admin/exercises/" + id + "/status", Map.of("status", "ACTIVE"), true).statusCode());
        assertEquals(204, user.send("PUT", "/exercises/" + id + "/favorite", null, true).statusCode());
        admin.send("PUT", "/admin/exercises/" + id + "/status", Map.of("status", "ARCHIVED"), true);
        assertEquals(404, user.send("GET", "/exercises/" + id, null, false).statusCode());
        assertEquals(0, json(user.send("GET", "/exercises?view=FAVORITES", null, false)).get("totalElements").asInt());
        admin.send("PUT", "/admin/exercises/" + id + "/status", Map.of("status", "ACTIVE"), true);
        assertEquals(1, json(user.send("GET", "/exercises?view=FAVORITES", null, false)).get("totalElements").asInt());
        var invalidMedia = Map.of("path", "/exercise-media/missing.webp", "caption", "缺失素材", "credit", credit);
        assertEquals(400, admin.send("PUT", "/admin/exercises/" + id, Map.of("exercise", complete, "credit", credit, "media", List.of(invalidMedia)), true).statusCode());
    }

    static Map<String, Object> input(String name) {
        var result = new HashMap<String, Object>();
        result.put("name", name); result.put("englishName", ""); result.put("aliases", List.of());
        result.put("primaryMuscles", List.of("CHEST")); result.put("secondaryMuscles", List.of());
        result.put("equipment", List.of("DUMBBELL")); result.put("category", "STRENGTH"); result.put("recordType", "WEIGHT_REPS");
        return result;
    }
    URI uri(String path) { return URI.create("http://127.0.0.1:" + port + "/api/v1" + path); }
    class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        String access; UUID id;
        void register() throws Exception {
            String name = "ex_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            var response = send("POST", "/auth/register", Map.of("username", name, "password", "exercise-password-123"), true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
            id = UUID.fromString(json(send("GET", "/users/me", null, false)).get("id").asString());
        }
        HttpResponse<String> send(String method, String path, Object body, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(15)).header("Accept-Language", "zh-CN");
            if (access != null) builder.header("Authorization", "Bearer " + access);
            if (csrf) { var token = json(send("GET", "/auth/csrf", null, false)); builder.header(token.get("headerName").asString(), token.get("token").asString()); }
            if (body != null) builder.header("Content-Type", "application/json");
            return http.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
