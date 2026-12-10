package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class ExerciseLibraryTests extends InfrastructureTestSupport {
    @Autowired
    IdentityAdministration administration;
    @Autowired
    javax.sql.DataSource dataSource;
    @Autowired
    io.github.dayz316.ji.training.api.ExerciseCatalog catalog;

    static Map<String, Object> input(String name) {
        var result = new HashMap<String, Object>();
        result.put("name", name);
        result.put("englishName", "");
        result.put("aliases", List.of());
        result.put("primaryMuscles", List.of("CHEST"));
        result.put("secondaryMuscles", List.of());
        result.put("equipment", List.of("DUMBBELL"));
        result.put("category", "STRENGTH");
        result.put("recordType", "WEIGHT_REPS");
        return result;
    }

    @Test
    void mediaUpgradePreservesExistingMediaPersonalDataAndIsRepeatable() throws Exception {
        String schema = "media_fill_" + UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("18").load().migrate();
        UUID owner = UUID.randomUUID(), custom = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String originalSchema = connection.getSchema();
            connection.setSchema(schema);
            try {
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + owner + "','media_user','media_user','hash',now())");
                sql.executeUpdate("insert into exercise(id,name,normalized_name,origin,owner_id,status,category,record_type,created_at,updated_at) values ('" + custom + "','私人动作','私人动作',1,'" + owner + "',1,0,0,now(),now())");
                sql.executeUpdate("insert into exercise_media(id,exercise_id,position,path,caption,source_name,source_url,author,license,license_url) select gen_random_uuid(),exercise_id,0,'/exercise-media/wger-68.webp','人工示范','人工来源','https://example.com/image','人工作者','CC BY 4.0','https://creativecommons.org/licenses/by/4.0/' from exercise_source where source_id='Barbell_Bench_Press_-_Medium_Grip'");
                sql.executeUpdate("insert into exercise_media select gen_random_uuid(),'" + custom + "',position,path,caption,source_name,source_url,author,license,license_url,changes from exercise_media");
                sql.executeUpdate("insert into exercise_favorite(id,user_id,exercise_id,created_at) select gen_random_uuid(),'" + owner + "',exercise_id,now() from exercise_source where source_id='Barbell_Bench_Press_-_Medium_Grip'");
                sql.executeUpdate("update exercise_source set revision=repeat('0',40) where source_id='3_4_Sit-Up'");
                for (String table : List.of("exercise", "exercise_translation", "exercise_source", "exercise_favorite", "exercise_media")) {
                    sql.execute("create temporary table media_before_" + table + " as select * from " + table);
                }
                var upgraded = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("19").load();
                upgraded.migrate();
                try (var rows = sql.executeQuery("select count(*) from exercise_media where path like '/exercise-media/free-exercise-db/%'")) {
                    rows.next();
                    assertEquals(1742, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_media where exercise_id='" + custom + "'")) {
                    rows.next();
                    assertEquals(1, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_media m join exercise_source s on s.exercise_id=m.exercise_id where s.source_id in ('Kettlebell_Halo','Kettlebell_Halo_With_Overhead_Extension','Kettlebell_Overhead_Triceps_Extension','3_4_Sit-Up')")) {
                    rows.next();
                    assertEquals(0, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select position,path,source_url,license from exercise_media m join exercise_source s on s.exercise_id=m.exercise_id where s.source_id='Alternate_Incline_Dumbbell_Curl' order by position")) {
                    for (int position = 0; position < 2; position++) {
                        assertTrue(rows.next());
                        assertEquals(position, rows.getInt(1));
                        assertEquals("/exercise-media/free-exercise-db/Alternate_Incline_Dumbbell_Curl-" + position + ".webp", rows.getString(2));
                        assertTrue(rows.getString(3).endsWith("/Alternate_Incline_Dumbbell_Curl/" + position + ".jpg"));
                        assertEquals("Unlicense", rows.getString(4));
                    }
                    assertFalse(rows.next());
                }
                for (String table : List.of("exercise", "exercise_translation", "exercise_source", "exercise_favorite", "exercise_media")) {
                    try (var rows = sql.executeQuery("select * from media_before_" + table + " except select * from " + table)) {
                        assertFalse(rows.next(), table);
                    }
                    if (!table.equals("exercise_media")) {
                        try (var rows = sql.executeQuery("select * from " + table + " except select * from media_before_" + table)) {
                            assertFalse(rows.next(), table);
                        }
                    }
                }
                sql.execute("create temporary table media_after as select * from exercise_media");
                connection.setAutoCommit(false);
                try (var stream = getClass().getResourceAsStream("/db/migration/V19__补齐开源动作演示图片.sql")) {
                    sql.execute(new String(stream.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
                }
                connection.commit();
                try (var rows = sql.executeQuery("select * from exercise_media except select * from media_after")) {
                    assertFalse(rows.next());
                }
                try (var rows = sql.executeQuery("select * from media_after except select * from exercise_media")) {
                    assertFalse(rows.next());
                }
                upgraded.migrate();
            } finally {
                connection.rollback();
                connection.setAutoCommit(true);
                connection.setSchema(originalSchema);
            }
        }
    }

    @Test
    void sourceImportAndRepeatPreserveOldIdsFavoritesCustomDataAndAdministratorEdits() throws Exception {
        String schema = "source_import_" + UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("14").load().migrate();
        UUID owner = UUID.randomUUID(), custom = UUID.randomUUID();
        Set<String> originalIds = new HashSet<>();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String originalSchema = connection.getSchema();
            connection.setSchema(schema);
            try {
                try (var rows = sql.executeQuery("select id::text from exercise")) {
                    while (rows.next()) originalIds.add(rows.getString(1));
                }
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + owner + "','import_user','import_user','hash',now())");
                sql.executeUpdate("insert into exercise(id,name,normalized_name,origin,owner_id,status,category,record_type,created_at,updated_at) values ('" + custom + "','私人卧推','私人卧推',1,'" + owner + "',1,0,0,now(),now())");
                sql.executeUpdate("update exercise set tips='管理员修订须保留' where english_name='Bench Press'");
                sql.executeUpdate("update exercise_translation set instructions='Reviewed English instructions' where locale='en' and exercise_id=(select id from exercise where english_name='Bench Press')");
                sql.executeUpdate("insert into exercise_favorite(id,user_id,exercise_id,created_at) select gen_random_uuid(),'" + owner + "',id,now() from exercise where english_name='Bench Press'");
                var upgraded = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("16").load();
                upgraded.migrate();
                try (var rows = sql.executeQuery("select count(*) from exercise_source")) {
                    rows.next();
                    assertEquals(876, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select id::text from exercise")) {
                    Set<String> after = new HashSet<>();
                    while (rows.next()) after.add(rows.getString(1));
                    assertTrue(after.containsAll(originalIds));
                    assertEquals(1560, after.size());
                }
                try (var rows = sql.executeQuery("select name,origin,owner_id from exercise where id='" + custom + "'")) {
                    rows.next();
                    assertEquals("私人卧推", rows.getString(1));
                    assertEquals(1, rows.getInt(2));
                    assertEquals(owner, rows.getObject(3));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_favorite favorite join exercise_source source on source.exercise_id=favorite.exercise_id where favorite.user_id='" + owner + "'")) {
                    rows.next();
                    assertEquals(1, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select tips from exercise_translation where locale='zh-CN' and exercise_id=(select id from exercise where english_name='Bench Press')")) {
                    rows.next();
                    assertEquals("管理员修订须保留", rows.getString(1));
                }
                String repeat;
                try (var stream = getClass().getResourceAsStream("/db/migration/V16__导入开源动作文本.sql")) {
                    repeat = new String(stream.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
                }
                connection.setAutoCommit(false);
                sql.execute(repeat);
                connection.commit();
                try (var rows = sql.executeQuery("select count(*) from exercise")) {
                    rows.next();
                    assertEquals(1560, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select instructions from exercise_translation where locale='en' and exercise_id=(select id from exercise where english_name='Bench Press')")) {
                    rows.next();
                    assertEquals("Reviewed English instructions", rows.getString(1));
                }
            } finally {
                connection.rollback();
                connection.setAutoCommit(true);
                connection.setSchema(originalSchema);
            }
        }
    }

    @Test
    void legacyCleanupDeletesUnusedSeedsAndProtectsFavoritesCopiesManualEditsAndSourceIds() throws Exception {
        String schema = "legacy_cleanup_" + UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("16").load().migrate();
        UUID owner = UUID.randomUUID(), custom = UUID.randomUUID(), admin = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String originalSchema = connection.getSchema();
            connection.setSchema(schema);
            try {
                String retired, edited, adopted;
                try (var rows = sql.executeQuery("select e.id::text from exercise e where not exists(select 1 from exercise_source s where s.exercise_id=e.id) and exists(select 1 from exercise_media m where m.exercise_id=e.id) order by e.id limit 1")) {
                    assertTrue(rows.next());
                    retired = rows.getString(1);
                }
                try (var rows = sql.executeQuery("select e.id::text from exercise e where not exists(select 1 from exercise_source s where s.exercise_id=e.id) and e.id<>'" + retired + "' order by e.id limit 1")) {
                    assertTrue(rows.next());
                    edited = rows.getString(1);
                }
                try (var rows = sql.executeQuery("select exercise_id::text from exercise_source where source_id='Barbell_Bench_Press_-_Medium_Grip'")) {
                    assertTrue(rows.next());
                    adopted = rows.getString(1);
                }
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + owner + "','cleanup_user','cleanup_user','hash',now())");
                sql.executeUpdate("insert into exercise_favorite(id,user_id,exercise_id,created_at) values (gen_random_uuid(),'" + owner + "','" + retired + "',now()),(gen_random_uuid(),'" + owner + "','" + adopted + "',now())");
                sql.executeUpdate("update exercise_translation set tips='人工校订内容' where exercise_id in ('" + edited + "','" + adopted + "') and locale='zh-CN'");
                sql.executeUpdate("insert into exercise(id,name,normalized_name,origin,owner_id,status,category,record_type,instructions,created_at,updated_at) select '" + custom + "',name,normalized_name,1,'" + owner + "',1,category,record_type,instructions,now(),now() from exercise where id='" + retired + "'");
                sql.executeUpdate("insert into exercise_media(id,exercise_id,position,path,caption,source_name,source_url,author,license,license_url,changes) select gen_random_uuid(),'" + custom + "',position,path,caption,source_name,source_url,author,license,license_url,changes from exercise_media where exercise_id='" + retired + "'");
                sql.executeUpdate("insert into exercise(id,name,normalized_name,origin,status,category,record_type,instructions,created_at,updated_at) values ('" + admin + "','后台自建','后台自建',0,1,0,0,'后台说明',now(),now())");
                var upgraded = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("17").load();
                upgraded.migrate();
                try (var rows = sql.executeQuery("select count(*) from exercise")) {
                    rows.next();
                    assertEquals(880, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise where status=2")) {
                    rows.next();
                    assertEquals(2, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_favorite where user_id='" + owner + "'")) {
                    rows.next();
                    assertEquals(2, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select name,instructions,tips from exercise_translation where exercise_id='" + adopted + "' and locale='zh-CN'")) {
                    assertTrue(rows.next());
                    assertEquals("", rows.getString(1));
                    assertEquals("", rows.getString(2));
                    assertEquals("人工校订内容", rows.getString(3));
                }
                try (var rows = sql.executeQuery("select tips from exercise_translation where exercise_id='" + edited + "' and locale='zh-CN'")) {
                    assertTrue(rows.next());
                    assertEquals("人工校订内容", rows.getString(1));
                }
                try (var rows = sql.executeQuery("select instructions from exercise where id='" + custom + "'")) {
                    assertTrue(rows.next());
                    assertFalse(rows.getString(1).isBlank());
                }
                try (var rows = sql.executeQuery("select instructions from exercise where id='" + admin + "'")) {
                    assertTrue(rows.next());
                    assertEquals("后台说明", rows.getString(1));
                }
                try (var rows = sql.executeQuery("select distinct exercise_id from exercise_media")) {
                    assertTrue(rows.next());
                    assertEquals(custom, rows.getObject(1));
                    assertFalse(rows.next());
                }
                connection.setAutoCommit(false);
                try (var stream = getClass().getResourceAsStream("/exercises/source-reimport.sql")) {
                    sql.execute(new String(stream.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
                }
                connection.commit();
                try (var stream = getClass().getResourceAsStream("/db/migration/V17__清理旧动作与旧译文.sql")) {
                    sql.execute(new String(stream.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
                }
                connection.commit();
                upgraded.migrate();
                try (var rows = sql.executeQuery("select count(*) from exercise_source")) {
                    rows.next();
                    assertEquals(876, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise")) {
                    rows.next();
                    assertEquals(880, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select name,instructions from exercise where id='" + adopted + "'")) {
                    assertTrue(rows.next());
                    assertEquals("Barbell Bench Press - Medium Grip", rows.getString(1));
                    assertTrue(rows.getString(2).startsWith("Lie back on a flat bench"));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_translation t join exercise_source s on s.exercise_id=t.exercise_id where t.locale='zh-CN' and (t.name<>'' or t.instructions<>'')")) {
                    rows.next();
                    assertEquals(0, rows.getInt(1));
                }
            } finally {
                connection.rollback();
                connection.setAutoCommit(true);
                connection.setSchema(originalSchema);
            }
        }
    }

    @Test
    void chineseTranslationUpgradeFillsEmptyFieldsAndPreservesEditsFavoritesAndCustomData() throws Exception {
        String schema = "chinese_fill_" + UUID.randomUUID().toString().replace("-", "");
        org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("17").load().migrate();
        UUID owner = UUID.randomUUID(), custom = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String originalSchema = connection.getSchema();
            connection.setSchema(schema);
            try {
                String adopted;
                try (var rows = sql.executeQuery("select exercise_id::text from exercise_source where source_id='Barbell_Bench_Press_-_Medium_Grip'")) {
                    assertTrue(rows.next());
                    adopted = rows.getString(1);
                }
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + owner + "','chinese_fill_user','chinese_fill_user','hash',now())");
                sql.executeUpdate("insert into exercise(id,name,normalized_name,origin,owner_id,status,category,record_type,instructions,created_at,updated_at) values ('" + custom + "','我的自定义动作','我的自定义动作',1,'" + owner + "',1,0,0,'私人步骤',now(),now())");
                sql.executeUpdate("insert into exercise_translation(exercise_id,locale,name,instructions,tips,mistakes,changes) values ('" + adopted + "','zh-CN','人工卧推名','','人工要点','人工错误','人工来源'),('" + custom + "','zh-CN','私人名称','私人译文','','','')");
                sql.executeUpdate("insert into exercise_translation(exercise_id,locale,name,instructions) select exercise_id,'zh-CN','','人工步骤' from exercise_source where source_id='3_4_Sit-Up'");
                sql.executeUpdate("insert into exercise_favorite(id,user_id,exercise_id,created_at) values (gen_random_uuid(),'" + owner + "','" + adopted + "',now()),(gen_random_uuid(),'" + owner + "','" + custom + "',now())");
                sql.execute("create temporary table before_identity as select * from exercise");
                sql.execute("create temporary table before_sources as select * from exercise_source");
                sql.execute("create temporary table before_english as select * from exercise_translation where locale='en'");
                var upgraded = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("18").load();
                upgraded.migrate();
                try (var rows = sql.executeQuery("select count(*),count(*) filter(where t.name<>''),count(*) filter(where t.instructions<>'') from exercise_translation t join exercise_source s on s.exercise_id=t.exercise_id where t.locale='zh-CN'")) {
                    assertTrue(rows.next());
                    assertEquals(876, rows.getInt(1));
                    assertEquals(876, rows.getInt(2));
                    assertEquals(871, rows.getInt(3));
                }
                try (var rows = sql.executeQuery("select name,instructions,tips,mistakes,changes from exercise_translation where exercise_id='" + adopted + "' and locale='zh-CN'")) {
                    assertTrue(rows.next());
                    assertEquals("人工卧推名", rows.getString(1));
                    assertTrue(rows.getString(2).startsWith("仰卧在平板凳上"));
                    assertEquals("人工要点", rows.getString(3));
                    assertEquals("人工错误", rows.getString(4));
                    assertEquals("人工来源", rows.getString(5));
                }
                try (var rows = sql.executeQuery("select name,instructions from exercise_translation where exercise_id='" + custom + "' and locale='zh-CN'")) {
                    assertTrue(rows.next());
                    assertEquals("私人名称", rows.getString(1));
                    assertEquals("私人译文", rows.getString(2));
                }
                try (var rows = sql.executeQuery("select t.name,t.instructions from exercise_translation t join exercise_source s on s.exercise_id=t.exercise_id where s.source_id='3_4_Sit-Up' and t.locale='zh-CN'")) {
                    assertTrue(rows.next());
                    assertEquals("四分之三仰卧起坐", rows.getString(1));
                    assertEquals("人工步骤", rows.getString(2));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_favorite where user_id='" + owner + "'")) {
                    assertTrue(rows.next());
                    assertEquals(2, rows.getInt(1));
                }
                for (String comparison : List.of("select * from exercise except select * from before_identity", "select * from before_identity except select * from exercise", "select * from exercise_source except select * from before_sources", "select * from before_sources except select * from exercise_source", "select * from exercise_translation where locale='en' except select * from before_english", "select * from before_english except select * from exercise_translation where locale='en'")) {
                    try (var rows = sql.executeQuery(comparison)) {
                        assertFalse(rows.next(), comparison);
                    }
                }
                sql.execute("create temporary table after_translation as select * from exercise_translation");
                connection.setAutoCommit(false);
                try (var stream = getClass().getResourceAsStream("/db/migration/V18__补齐开源动作中文翻译.sql")) {
                    sql.execute(new String(stream.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
                }
                connection.commit();
                try (var rows = sql.executeQuery("select * from exercise_translation except select * from after_translation")) {
                    assertFalse(rows.next());
                }
                try (var rows = sql.executeQuery("select count(*) from exercise")) {
                    assertTrue(rows.next());
                    assertEquals(877, rows.getInt(1));
                }
                upgraded.migrate();
            } finally {
                connection.rollback();
                connection.setAutoCommit(true);
                connection.setSchema(originalSchema);
            }
        }
    }

    @Test
    void bilingualContentSearchFallbackAndAiReferencesKeepStableIds() throws Exception {
        var browser = new Browser();
        browser.register();
        var chinese = json(browser.send("GET", "/exercises?query=" + URLEncoder.encode("卧推", java.nio.charset.StandardCharsets.UTF_8), null, false));
        assertTrue(chinese.get("totalElements").asInt() > 1);
        var original = json(browser.send("GET", "/exercises?query=Bench%20Press", null, false)).get("items").get(0);
        String id = original.get("id").asString();
        browser.locale = "en-US";
        var response = browser.send("GET", "/exercises/" + id, null, false);
        assertEquals("en", response.headers().firstValue("Content-Language").orElseThrow());
        var english = json(response);
        assertEquals("Barbell Bench Press - Medium Grip", english.get("name").asString());
        assertTrue(english.get("instructions").asString().startsWith("Lie back on a flat bench"));
        assertEquals("free-exercise-db", english.get("source").asString());
        assertEquals(id, json(browser.send("GET", "/exercises?query=Barbell%20Bench%20Press%20-%20Medium%20Grip", null, false)).get("items").get(0).get("id").asString());
        assertEquals(204, browser.send("PUT", "/users/me/language", Map.of("locale", "en-US"), true).statusCode());
        assertEquals("en-US", json(browser.send("GET", "/users/me", null, false)).get("locale").asString());
        assertEquals(400, browser.send("PUT", "/users/me/language", Map.of("locale", "fr"), true).statusCode());
        browser.locale = "zh-CN";
        var translated = json(browser.send("GET", "/exercises?query=3%2F4%20Sit-Up", null, false)).get("items").get(0);
        assertEquals("四分之三仰卧起坐", translated.get("name").asString());
        assertTrue(json(browser.send("GET", "/exercises/" + translated.get("id").asString(), null, false)).get("instructions").asString().startsWith("躺在地板上"));
        assertEquals(translated.get("id").asString(), json(browser.send("GET", "/exercises?query=" + URLEncoder.encode("四分之三仰卧起坐", java.nio.charset.StandardCharsets.UTF_8), null, false)).get("items").get(0).get("id").asString());
        UUID stableId = UUID.fromString(id);
        org.springframework.context.i18n.LocaleContextHolder.setLocale(Locale.ENGLISH);
        try {
            assertEquals(stableId, catalog.match(browser.id, "杠铃卧推").orElseThrow().id());
            assertEquals(stableId, catalog.match(browser.id, "平板卧推").orElseThrow().id());
            assertEquals(stableId, catalog.match(browser.id, "Barbell Bench Press - Medium Grip").orElseThrow().id());
            assertEquals(stableId, catalog.reference(browser.id, stableId).id());
            assertTrue(catalog.match(browser.id, "Unverified invented exercise").isEmpty());
            assertFalse(catalog.candidates(browser.id, "bench press", 0, 10).isEmpty());
            assertEquals(201, browser.send("POST", "/exercises", input("歧义动作测试"), true).statusCode());
            assertEquals(201, browser.send("POST", "/exercises", input("歧义动作测试"), true).statusCode());
            assertTrue(catalog.match(browser.id, "歧义动作测试").isEmpty());
        } finally {
            org.springframework.context.i18n.LocaleContextHolder.resetLocaleContext();
        }
    }

    @Test
    void administratorTranslationsAreSearchableWithoutChangingCanonicalIdentity() throws Exception {
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        var canonical = input("本地化审核动作");
        canonical.put("englishName", "Localized review exercise");
        canonical.put("instructions", "中文步骤");
        canonical.put("tips", "中文要点");
        canonical.put("mistakes", "中文错误");
        var english = Map.of("name", "Reviewed translation", "instructions", "Reviewed English steps", "tips", "Keep control", "mistakes", "Avoid swinging");
        var credit = Map.of("sourceName", "测试作者", "sourceUrl", "https://example.com/exercise", "author", "作者", "license", "CC BY 4.0", "licenseUrl", "https://creativecommons.org/licenses/by/4.0/", "changes", "测试说明");
        var created = admin.send("POST", "/admin/exercises", Map.of("exercise", canonical, "credit", credit, "media", List.of(), "translations", Map.of("en", english)), true);
        assertEquals(201, created.statusCode(), created.body());
        String id = json(created).get("id").asString();
        assertEquals(200, admin.send("PUT", "/admin/exercises/" + id + "/status", Map.of("status", "ACTIVE"), true).statusCode());
        admin.locale = "en-US";
        var localized = json(admin.send("GET", "/exercises/" + id, null, false));
        assertEquals("Reviewed translation", localized.get("name").asString());
        assertEquals("Reviewed English steps", localized.get("instructions").asString());
        assertEquals(id, json(admin.send("GET", "/exercises?query=Reviewed%20translation", null, false)).get("items").get(0).get("id").asString());
        assertEquals("本地化审核动作", json(admin.send("GET", "/admin/exercises/" + id, null, false)).get("name").asString());
        admin.locale = "zh-CN";
        assertEquals("中文步骤", json(admin.send("GET", "/exercises/" + id, null, false)).get("instructions").asString());
    }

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
            var upgraded = org.flywaydb.core.Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("13").load();
            upgraded.migrate();
            try (var rows = statement.executeQuery("select t.tips, e.tips from " + schema + ".exercise_translation t join " + schema + ".exercise e on e.id=t.exercise_id where e.english_name='Bench Press' and t.locale='zh-CN'")) {
                assertTrue(rows.next());
                assertEquals("后台已修订", rows.getString(1));
                assertEquals("后台已修订", rows.getString(2));
            }
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise_translation where exercise_id='" + personal + "'")) {
                assertTrue(rows.next());
                assertEquals(0, rows.getInt(1));
            }
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise_translation where locale='en' and instructions=''")) {
                assertTrue(rows.next());
                assertEquals(705, rows.getInt(1));
            }
            upgraded.migrate();
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise_translation")) {
                assertTrue(rows.next());
                assertEquals(1410, rows.getInt(1));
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
                assertTrue(rows.next());
                assertEquals("unchanged-hash", rows.getString(1));
                assertEquals("保留资料", rows.getString(2));
            }
            statement.executeUpdate("update " + schema + ".exercise set tips='后台已修订' where english_name='Barbell Bench Press - Medium Grip'");
            migrated.migrate();
            try (var rows = statement.executeQuery("select tips from " + schema + ".exercise where english_name='Barbell Bench Press - Medium Grip'")) {
                assertTrue(rows.next());
                assertEquals("后台已修订", rows.getString(1));
            }
            try (var rows = statement.executeQuery("select count(*) from " + schema + ".exercise")) {
                assertTrue(rows.next());
                assertEquals(876, rows.getInt(1));
            }
        }
    }

    @Test
    void catalogueSearchRankingFiltersAndRealCsrfPaths() throws Exception {
        var browser = new Browser();
        browser.register();
        assertEquals(401, get("/api/v1/exercises").statusCode());
        var all = browser.send("GET", "/exercises", null, false);
        assertEquals(200, all.statusCode(), all.body());
        assertTrue(json(all).get("totalElements").asInt() >= 500);
        assertEquals(10, json(all).get("items").size());
        var en = browser.send("GET", "/exercises?query=BENCH%20PRESS", null, false);
        assertEquals("杠铃平板卧推（中握距）", json(en).get("items").get(0).get("name").asString());
        assertEquals("/exercise-media/free-exercise-db/Barbell_Bench_Press_-_Medium_Grip-0.webp", json(en).get("items").get(0).get("thumbnail").asString());
        var frames = json(en).get("items").get(0).get("frames");
        assertEquals(2, frames.size());
        assertEquals("/exercise-media/free-exercise-db/Barbell_Bench_Press_-_Medium_Grip-1.webp", frames.get(1).asString());
        String benchId = json(en).get("items").get(0).get("id").asString();
        var bench = json(browser.send("GET", "/exercises/" + benchId, null, false));
        assertFalse(bench.get("credit").get("changes").asString().contains("no media imported"));
        var media = bench.get("media");
        assertEquals(2, media.size());
        assertEquals("Unlicense", media.get(0).get("credit").get("license").asString());
        var alias = browser.send("GET", "/exercises?query=" + URLEncoder.encode("坐姿下拉", java.nio.charset.StandardCharsets.UTF_8), null, false);
        assertEquals("宽握背阔肌下拉", json(alias).get("items").get(0).get("name").asString());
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
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();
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
        var invalid = input("肌群重复");
        invalid.put("secondaryMuscles", List.of("CHEST"));
        assertEquals(400, a.send("POST", "/exercises", invalid, true).statusCode());
        var system = json(a.send("GET", "/exercises?query=Bench%20Press", null, false)).get("items").get(0).get("id").asString();
        assertEquals(404, a.send("PUT", "/exercises/" + system, input("篡改系统"), true).statusCode());
        var copy = input("我的卧推");
        copy.put("copiedFromId", system);
        copy.put("ownerId", b.id.toString());
        copy.put("origin", "SYSTEM");
        var copied = a.send("POST", "/exercises", copy, true);
        if (copied.statusCode() == 400) {
            copy.remove("ownerId");
            copy.remove("origin");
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
        assertEquals(401, get("/api/v1/admin/flyway/installed:1").statusCode());
        var user = new Browser();
        user.register();
        assertEquals(403, user.send("GET", "/admin/flyway", null, false).statusCode());
        assertEquals(403, user.send("GET", "/admin/flyway/installed:1", null, false).statusCode());
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        var response = admin.send("GET", "/admin/flyway", null, false);
        assertEquals(200, response.statusCode(), response.body());
        assertTrue(response.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
        var snapshot = json(response);
        assertEquals("public", snapshot.get("schema").asString());
        assertEquals("VALID", snapshot.get("validation").asString());
        assertEquals(0, snapshot.get("pendingCount").asInt());
        assertTrue(snapshot.get("allCount").asInt() >= 14);
        assertTrue(snapshot.get("totalElements").asInt() >= 14);
        assertTrue(snapshot.get("states").size() > 0);
        assertEquals(10, snapshot.get("migrations").size());
        assertFalse(snapshot.get("migrations").get(0).has("sql"));
        assertTrue(snapshot.get("migrations").toString().contains("V1__初始化账号与会员.sql"));

        var detail = admin.send("GET", "/admin/flyway/installed:1", null, false);
        assertEquals(200, detail.statusCode(), detail.body());
        assertTrue(json(detail).get("sql").asText().contains("create table app_user"));
        assertEquals(404, admin.send("GET", "/admin/flyway/installed:999999", null, false).statusCode());
        assertEquals(403, admin.send("POST", "/admin/flyway", null, true).statusCode());
    }

    @Test
    void adminDraftPublishWithdrawAndRepublishPreserveFavorites() throws Exception {
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        var user = new Browser();
        user.register();
        assertEquals(403, user.send("GET", "/admin/exercises", null, false).statusCode());
        assertEquals(403, user.send("POST", "/admin/exercises", Map.of("exercise", input("禁止"), "media", List.of()), true).statusCode());
        var draft = admin.send("POST", "/admin/exercises", Map.of("exercise", input("系统审核"), "media", List.of()), true);
        assertEquals(201, draft.statusCode(), draft.body());
        String id = json(draft).get("id").asString();
        assertEquals("DRAFT", json(draft).get("status").asString());
        assertEquals(404, user.send("GET", "/exercises/" + id, null, false).statusCode());
        assertEquals(400, admin.send("PUT", "/admin/exercises/" + id + "/status", Map.of("status", "ACTIVE"), true).statusCode());
        var complete = input("系统审核完成");
        complete.put("englishName", "Reviewed exercise");
        complete.put("instructions", "准备并完成动作");
        complete.put("tips", "稳定控制");
        complete.put("mistakes", "避免甩动");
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

    @Test
    void indexRequiresAuthenticationIsolatesCustomExercisesAndEvictsOfficialCache() throws Exception {
        assertEquals(401, get("/api/v1/exercises/index").statusCode());

        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);

        var userA = new Browser();
        userA.register();
        var userB = new Browser();
        userB.register();

        var customAInput = input("A专属动作");
        customAInput.put("englishName", "User A Custom Exercise");
        customAInput.put("aliases", List.of("A别名"));
        var customAResp = userA.send("POST", "/exercises", customAInput, true);
        assertEquals(201, customAResp.statusCode(), customAResp.body());
        String customAId = json(customAResp).get("id").asString();

        var customBResp = userB.send("POST", "/exercises", input("B专属动作"), true);
        assertEquals(201, customBResp.statusCode(), customBResp.body());
        String customBId = json(customBResp).get("id").asString();

        var archivedAResp = userA.send("POST", "/exercises", input("A已归档动作"), true);
        assertEquals(201, archivedAResp.statusCode(), archivedAResp.body());
        String archivedAId = json(archivedAResp).get("id").asString();
        assertEquals(200, userA.send("PUT", "/exercises/" + archivedAId + "/status", Map.of("status", "ARCHIVED"), true).statusCode());

        var draftPayload = input("系统草稿索引测试");
        draftPayload.put("englishName", "Index Draft Exercise");
        draftPayload.put("instructions", "准备");
        draftPayload.put("tips", "稳住");
        draftPayload.put("mistakes", "别晃");
        var draftResp = admin.send("POST", "/admin/exercises", Map.of("exercise", draftPayload, "media", List.of()), true);
        assertEquals(201, draftResp.statusCode(), draftResp.body());
        String officialId = json(draftResp).get("id").asString();

        var indexAResp = userA.send("GET", "/exercises/index", null, false);
        assertEquals(200, indexAResp.statusCode(), indexAResp.body());
        var indexA = json(indexAResp);
        assertTrue(indexA.isArray());
        assertTrue(indexA.size() >= 876);

        String benchId = null;
        boolean foundCustomA = false;
        boolean foundCustomB = false;
        boolean foundArchivedA = false;
        boolean foundDraft = false;
        for (var item : indexA) {
            String itemId = item.get("id").asString();
            if (itemId.equals(customAId)) {
                foundCustomA = true;
                assertEquals("CUSTOM", item.get("origin").asString());
                assertTrue(item.get("names").toString().contains("A专属动作"));
                assertTrue(item.get("names").toString().contains("User A Custom Exercise"));
                assertTrue(item.get("aliases").toString().contains("A别名"));
            }
            if (itemId.equals(customBId)) foundCustomB = true;
            if (itemId.equals(archivedAId)) foundArchivedA = true;
            if (itemId.equals(officialId)) foundDraft = true;
            if ("SYSTEM".equals(item.get("origin").asString())
                && item.get("names").toString().contains("杠铃平板卧推（中握距）")) {
                benchId = itemId;
                assertTrue(item.get("names").toString().contains("Barbell Bench Press - Medium Grip"));
            }
        }
        assertNotNull(benchId);
        assertTrue(foundCustomA);
        assertFalse(foundCustomB);
        assertFalse(foundArchivedA);
        assertFalse(foundDraft);

        var credit = Map.of(
            "sourceName", "索引测试",
            "sourceUrl", "https://example.com/index",
            "author", "测试作者",
            "license", "CC BY 4.0",
            "licenseUrl", "https://creativecommons.org/licenses/by/4.0/",
            "changes", "新增测试"
        );
        var publishedPayload = input("索引发布后动作");
        publishedPayload.put("englishName", "Published Index Exercise");
        publishedPayload.put("instructions", "准备");
        publishedPayload.put("tips", "稳住");
        publishedPayload.put("mistakes", "别晃");
        assertEquals(200, admin.send("PUT", "/admin/exercises/" + officialId, Map.of("exercise", publishedPayload, "credit", credit, "media", List.of()), true).statusCode());
        assertEquals(200, admin.send("PUT", "/admin/exercises/" + officialId + "/status", Map.of("status", "ACTIVE"), true).statusCode());

        var afterPublish = json(userA.send("GET", "/exercises/index", null, false));
        boolean foundPublished = false;
        for (var item : afterPublish) {
            if (officialId.equals(item.get("id").asString())) {
                foundPublished = true;
                assertTrue(item.get("names").toString().contains("索引发布后动作"));
            }
        }
        assertTrue(foundPublished);

        assertEquals(200, admin.send("PUT", "/admin/exercises/" + officialId + "/status", Map.of("status", "ARCHIVED"), true).statusCode());
        var afterArchive = json(userA.send("GET", "/exercises/index", null, false));
        for (var item : afterArchive) {
            assertNotEquals(officialId, item.get("id").asString());
        }
    }

    URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + "/api/v1" + path);
    }

    class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        String access;
        UUID id;
        String locale = "zh-CN";

        void register() throws Exception {
            String name = "ex_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            var response = send("POST", "/auth/register", Map.of("username", name, "password", "exercise-password-123"), true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
            id = UUID.fromString(json(send("GET", "/users/me", null, false)).get("id").asString());
        }

        HttpResponse<String> send(String method, String path, Object body, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(15)).header("Accept-Language", locale);
            if (access != null) builder.header("Authorization", "Bearer " + access);
            if (csrf) {
                var token = json(send("GET", "/auth/csrf", null, false));
                builder.header(token.get("headerName").asString(), token.get("token").asString());
            }
            if (body != null) builder.header("Content-Type", "application/json");
            return http.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
