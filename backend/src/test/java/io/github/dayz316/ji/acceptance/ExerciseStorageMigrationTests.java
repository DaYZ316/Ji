package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class ExerciseStorageMigrationTests extends InfrastructureTestSupport {
    @Autowired
    DataSource dataSource;

    @Test
    void upgradeMovesPersonalContentWithoutChangingIdentitiesFavoritesOrCredits() throws Exception {
        String schema = "training_split_" + UUID.randomUUID().toString().replace("-", "");
        Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("19").load().migrate();
        UUID owner = UUID.randomUUID(), custom = UUID.randomUUID(), media = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + owner + "','split_user','split_user','hash',now())");
                sql.executeUpdate("insert into exercise(id,name,normalized_name,origin,owner_id,status,category,record_type,instructions,source_name,created_at,updated_at) values ('" + custom + "','旧个人动作','旧个人动作',1,'" + owner + "',2,0,0,'私人教学','原始署名',now(),now())");
                sql.executeUpdate("insert into exercise_alias(id,exercise_id,name,normalized_name,locale) values(gen_random_uuid(),'" + custom + "','私人别名','私人别名','zh-CN')");
                sql.executeUpdate("insert into exercise_muscle(id,exercise_id,muscle,is_primary) values(gen_random_uuid(),'" + custom + "',0,true)");
                sql.executeUpdate("insert into exercise_equipment(id,exercise_id,equipment) values(gen_random_uuid(),'" + custom + "',1)");
                sql.executeUpdate("insert into exercise_media(id,exercise_id,position,path,caption,source_name,source_url,author,license,license_url) values('" + media + "','" + custom + "',0,'/exercise-media/wger-68.webp','原图','原来源','https://example.com/image','原作者','CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')");
                sql.executeUpdate("insert into exercise_media_translation(media_id,locale,caption,changes) values('" + media + "','zh-CN','私人图注','人工修改')");
                sql.executeUpdate("insert into exercise_translation(exercise_id,locale,name,instructions) values('" + custom + "','zh-CN','原个人译名','原个人译文')");
                sql.executeUpdate("insert into exercise_favorite(id,user_id,exercise_id,created_at) values(gen_random_uuid(),'" + owner + "','" + custom + "',now())");
                sql.execute("create temporary table official_before as select to_jsonb(e) as row from exercise e where origin=0");
                for (String relation : new String[]{"alias", "muscle", "equipment", "media"}) {
                    sql.execute("create temporary table before_" + relation + " as select * from exercise_" + relation + " where exercise_id='" + custom + "'");
                }
                var upgraded = Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("21").load();
                upgraded.migrate();
                try (var rows = sql.executeQuery("select id,origin,owner_id,name,instructions,source_name,status,copied_from_id from personal_exercise where id='" + custom + "'")) {
                    assertTrue(rows.next());
                    assertEquals(custom, rows.getObject(1));
                    assertEquals(1, rows.getInt(2));
                    assertEquals(owner, rows.getObject(3));
                    assertEquals("旧个人动作", rows.getString(4));
                    assertEquals("私人教学", rows.getString(5));
                    assertEquals("原始署名", rows.getString(6));
                    assertEquals(2, rows.getInt(7));
                    assertNull(rows.getObject(8));
                }
                for (String relation : new String[]{"alias", "muscle", "equipment", "media"}) {
                    try (var rows = sql.executeQuery("select * from before_" + relation + " except select * from personal_exercise_" + relation)) {
                        assertFalse(rows.next(), relation);
                    }
                    try (var rows = sql.executeQuery("select count(*) from exercise_" + relation + " where exercise_id='" + custom + "'")) {
                        rows.next();
                        assertEquals(0, rows.getInt(1));
                    }
                }
                try (var rows = sql.executeQuery("select row from official_before except select to_jsonb(e)-'copied_from_id'-'official_source_id'-'copied_from_name' from exercise e")) {
                    assertFalse(rows.next());
                }
                try (var rows = sql.executeQuery("select count(*) from exercise where origin<>0")) {
                    rows.next();
                    assertEquals(0, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_catalog where id='" + custom + "'")) {
                    rows.next();
                    assertEquals(1, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise_favorite f join exercise_identity i on i.id=f.exercise_id where f.user_id='" + owner + "' and i.owner_id='" + owner + "'")) {
                    rows.next();
                    assertEquals(1, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select name,instructions from personal_exercise_translation where exercise_id='" + custom + "'")) {
                    rows.next();
                    assertEquals("原个人译名", rows.getString(1));
                    assertEquals("原个人译文", rows.getString(2));
                }
                try (var rows = sql.executeQuery("select caption,changes from personal_exercise_media_translation where media_id='" + media + "'")) {
                    rows.next();
                    assertEquals("私人图注", rows.getString(1));
                    assertEquals("人工修改", rows.getString(2));
                }
                upgraded.migrate();
                connection.setAutoCommit(false);
                try (var stream = getClass().getResourceAsStream("/exercises/source-reimport.sql")) {
                    sql.execute(new String(stream.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
                }
                connection.commit();
                try (var rows = sql.executeQuery("select count(*) from personal_exercise where id='" + custom + "' and instructions='私人教学'")) {
                    rows.next();
                    assertEquals(1, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("select count(*) from exercise e left join exercise_identity i on i.id=e.id where i.id is null")) {
                    rows.next();
                    assertEquals(0, rows.getInt(1));
                }
            } finally {
                connection.rollback();
                connection.setAutoCommit(true);
                connection.setSchema(original);
            }
        }
    }
}
