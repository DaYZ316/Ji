package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class DatabaseIntegrityTests extends InfrastructureTestSupport {
    @Autowired
    DataSource dataSource;

    private Flyway migration(String schema, String target) {
        return Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target(target).load();
    }

    @Test
    void freshDatabaseIncludesV11ConstraintsAndCleanupIndexes() throws Exception {
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            try (var rows = sql.executeQuery("SELECT version FROM public.flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1")) {
                assertTrue(rows.next());
                assertEquals("54", rows.getString(1));
            }
            try (var rows = sql.executeQuery("SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='ai_point_grant'")) {
                assertTrue(rows.next());
                assertEquals(1, rows.getInt(1));
            }
            try (var rows = sql.executeQuery("SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND conrelid='public.membership_subscription'::regclass AND conname='membership_subscription_tier_code_check' AND convalidated")) {
                assertTrue(rows.next());
                assertEquals(1, rows.getInt(1));
            }
            try (var rows = sql.executeQuery("SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND ((table_name='training_plan_set' AND column_name IN ('set_type','rpe')) OR (table_name='workout_set' AND column_name IN ('set_type','rpe')))")) {
                assertTrue(rows.next());
                assertEquals(4, rows.getInt(1));
            }
            try (var rows = sql.executeQuery("SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='ai_daily_usage' AND column_name='points'")) {
                assertTrue(rows.next());
                assertEquals(1, rows.getInt(1));
            }
            try (var rows = sql.executeQuery("SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND conrelid IN ('public.app_user'::regclass,'public.user_profile'::regclass,'public.login_session'::regclass,'public.oauth_flow'::regclass,'public.membership_subscription'::regclass,'public.exercise'::regclass,'public.exercise_alias'::regclass,'public.exercise_media'::regclass) AND conname IN ('app_user_avatar_url_length','user_profile_email_length','login_session_version_nonnegative','oauth_flow_field_bounds','membership_subscription_reason_length','membership_subscription_revocation_details','exercise_text_bounds','exercise_alias_name_bounds','exercise_media_text_bounds') AND convalidated")) {
                assertTrue(rows.next());
                assertEquals(9, rows.getInt(1));
            }
            try (var rows = sql.executeQuery("SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND conrelid IN ('public.personal_exercise'::regclass,'public.personal_exercise_alias'::regclass,'public.personal_exercise_media'::regclass) AND conname IN ('exercise_text_bounds','exercise_alias_name_bounds','exercise_media_text_bounds') AND convalidated")) {
                assertTrue(rows.next());
                assertEquals(3, rows.getInt(1));
            }
            try (var rows = sql.executeQuery("SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname IN ('login_session_expiry_idx','login_session_revoked_idx')")) {
                assertTrue(rows.next());
                assertEquals(2, rows.getInt(1));
            }
        }
    }

    @Test
    void v32MarksHistoricalTasksAsTitleProcessedAndConstrainsPinnedTitleTargets() throws Exception {
        String schema = "chat_titles_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "31").migrate();
        UUID user = UUID.randomUUID(), task = UUID.randomUUID();
        try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
            String original = database.getSchema();
            try {
                database.setSchema(schema);
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + user + "','title_upgrade','title_upgrade','test-only',now())");
                sql.executeUpdate("insert into ai_task(id,user_id,task_type,title,created_at,updated_at) values ('" + task + "','" + user + "',2,'和小迹对话',now(),now())");
            } finally {
                database.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
            String original = database.getSchema();
            try {
                database.setSchema(schema);
                try (var rows = sql.executeQuery("select title_attempted,title_source,title_model,title_generating from ai_task where id='" + task + "'")) {
                    assertTrue(rows.next());
                    assertTrue(rows.getBoolean(1));
                    assertEquals(0, rows.getInt(2));
                    assertTrue(rows.wasNull());
                    assertNull(rows.getString(3));
                    assertFalse(rows.getBoolean(4));
                }
                sql.executeUpdate("update ai_task set title_attempted=false,title_source=1,title_model='first-model' where id='" + task + "'");
                assertThrows(SQLException.class, () -> sql.executeUpdate("update ai_task set title_source=2 where id='" + task + "'"));
                assertThrows(SQLException.class, () -> sql.executeUpdate("update ai_task set title_model=' ' where id='" + task + "'"));
            } finally {
                database.setSchema(original);
            }
        } finally {
            try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
                sql.execute("drop schema " + schema + " cascade");
            }
        }
    }

    @Test
    void v29KeepsExistingConnectionsOnChatCompletionsWithNoCatalogOverride() throws Exception {
        String schema = "connection_protocol_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "28").migrate();
        UUID user = UUID.randomUUID(), connection = UUID.randomUUID();
        try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
            String original = database.getSchema();
            try {
                database.setSchema(schema);
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + user + "','protocol_upgrade','protocol_upgrade','test-only',now())");
                sql.executeUpdate("insert into ai_connection(id,user_id,name,base_url,model,key_version,key_nonce,key_ciphertext,created_at,updated_at) values ('" + connection + "','" + user + "','旧配置','https://example.com/v1','old-model',1,decode(repeat('00',12),'hex'),decode(repeat('00',17),'hex'),now(),now())");
            } finally {
                database.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
            String original = database.getSchema();
            try {
                database.setSchema(schema);
                try (var rows = sql.executeQuery("select provider,protocol,model_catalog_url from ai_connection where id='" + connection + "'")) {
                    assertTrue(rows.next());
                    assertEquals("custom", rows.getString(1));
                    assertEquals(0, rows.getInt(2));
                    assertNull(rows.getString(3));
                }
                sql.executeUpdate("insert into ai_connection(id,user_id,name,base_url,model,key_version,key_nonce,key_ciphertext,created_at,updated_at) values (gen_random_uuid(),'" + user + "','默认值','https://example.com/v1','m',1,decode(repeat('00',12),'hex'),decode(repeat('00',17),'hex'),now(),now())");
                assertThrows(SQLException.class, () -> sql.executeUpdate("update ai_connection set protocol=3 where id='" + connection + "'"));
                assertThrows(SQLException.class, () -> sql.executeUpdate("update ai_connection set provider=repeat('a',41) where id='" + connection + "'"));
            } finally {
                database.setSchema(original);
            }
        } finally {
            try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
                sql.execute("drop schema " + schema + " cascade");
            }
        }
    }

    @Test
    void v30AddsCollapsedOutputDefaultsWithoutChangingExistingTrustOrVersion() throws Exception {
        String schema = "output_preferences_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "29").migrate();
        UUID user = UUID.randomUUID();
        try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
            sql.executeUpdate("insert into " + schema + ".app_user(id,username,normalized_username,password_hash,created_at) values ('" + user + "','output_upgrade','output_upgrade','test-only',now())");
            sql.executeUpdate("insert into " + schema + ".ai_agent_preference(user_id,trust_level,version) values ('" + user + "',2,7)");
        }
        try {
            migration(schema, "latest").migrate();
            migration(schema, "latest").migrate();
            try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
                try (var rows = sql.executeQuery("select trust_level,version,expand_reasoning,expand_tools,auto_collapse from " + schema + ".ai_agent_preference where user_id='" + user + "'")) {
                    assertTrue(rows.next());
                    assertEquals(2, rows.getInt(1));
                    assertEquals(7, rows.getLong(2));
                    assertFalse(rows.getBoolean(3));
                    assertFalse(rows.getBoolean(4));
                    assertTrue(rows.getBoolean(5));
                }
                assertThrows(SQLException.class, () -> sql.executeUpdate("update " + schema + ".ai_agent_preference set expand_reasoning=null"));
            }
        } finally {
            try (var database = dataSource.getConnection(); var sql = database.createStatement()) {
                sql.execute("drop schema " + schema + " cascade");
            }
        }
    }

    @Test
    void v27AddsResearchWithoutChangingExistingOperationsAndConstrainsPlatformCounters() throws Exception {
        String schema = "research_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "26").migrate();
        UUID user = UUID.randomUUID(), operation = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("insert into app_user(id,username,normalized_username,password_hash,created_at) values ('" + user + "','research_upgrade','research_upgrade','test-only',now())");
                sql.executeUpdate("insert into ai_task_operation(id,user_id,session_id,kind,request_hash,status,created_at) values ('" + operation + "','" + user + "',null,'CREATE',repeat('a',64),1,now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                try (var rows = sql.executeQuery("select status,research_searches,research_documents,research_millis from ai_task_operation where id='" + operation + "'")) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getInt(1));
                    assertEquals(0, rows.getInt(2));
                    assertEquals(0, rows.getInt(3));
                    assertEquals(0, rows.getLong(4));
                }
                sql.executeUpdate("insert into ai_research_daily_usage(id,usage_date) values (gen_random_uuid(),current_date)");
                assertThrows(SQLException.class, () -> sql.executeUpdate("insert into ai_research_daily_usage(id,usage_date) values (gen_random_uuid(),current_date)"));
                assertThrows(SQLException.class, () -> sql.executeUpdate("update ai_task_operation set research_documents=-1 where id='" + operation + "'"));
            } finally {
                connection.setSchema(original);
            }
        } finally {
            try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
                sql.execute("drop schema " + schema + " cascade");
            }
        }
    }

    @Test
    void v10UpgradePreservesDataAndChecksTextBoundariesAndRevocationDetails() throws Exception {
        String schema = "integrity_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "10").migrate();
        try (var connection = dataSource.getConnection()) {
            String originalSchema = connection.getSchema();
            try (var sql = connection.createStatement()) {
                connection.setSchema(schema);
                UUID user = UUID.randomUUID(), session = UUID.randomUUID(), subscription = UUID.randomUUID(), flow = UUID.randomUUID();
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','integrity_user','integrity_user','test-only',now())");
                sql.executeUpdate("INSERT INTO user_profile(user_id,email,updated_at) VALUES ('" + user + "',repeat('a',254),now())");
                sql.executeUpdate("INSERT INTO login_session(id,user_id,refresh_hash,created_at,expires_at) VALUES ('" + session + "','" + user + "','test-only',now(),now()+interval '30 days')");
                sql.executeUpdate("INSERT INTO membership_subscription(id,user_id,tier,starts_at,created_at,reason) VALUES ('" + subscription + "','" + user + "','MEMBER',now(),now(),repeat('a',500))");
                sql.executeUpdate("INSERT INTO oauth_flow(id_hash,state_hash,verifier_hash,provider,purpose,stage,return_to,initiator_user_id,initiator_session_id,expires_at) VALUES ('" + flow + "','state','verifier','test-provider','BIND','AUTHORIZING','/account','" + user + "','" + session + "',now()+interval '10 minutes')");
                migration(schema, "11").migrate();
                assertEquals("11", migration(schema, "11").info().current().getVersion().getVersion());
                assertEquals(705, count(connection, "exercise"));
                assertEquals(1, count(connection, "app_user"));
                assertEquals(1, count(connection, "membership_subscription"));
                sql.executeUpdate("UPDATE app_user SET avatar_url=repeat('a',2048)");
                sql.executeUpdate("UPDATE oauth_flow SET provider=repeat('a',64), return_to=repeat('/',2048), profile_name=repeat('a',256), avatar_url=repeat('a',2048), profile_url=repeat('a',2048), email=repeat('a',254)");
                sql.executeUpdate("UPDATE exercise SET english_name=repeat('a',160), instructions=repeat('a',5000), tips=repeat('a',3000), mistakes=repeat('a',3000), source_name=repeat('a',160), source_url=repeat('a',1000), author=repeat('a',300), license=repeat('a',120), license_url=repeat('a',1000), changes=repeat('a',1000) WHERE id=(SELECT id FROM exercise LIMIT 1)");
                // Locale-sensitive normalization remains application-owned; Unicode names remain valid.
                sql.executeUpdate("UPDATE exercise SET name='İ 推举', normalized_name='i̇ 推举' WHERE id=(SELECT id FROM exercise LIMIT 1)");
                sql.executeUpdate("UPDATE exercise_alias SET name=repeat('a',100) WHERE id=(SELECT id FROM exercise_alias LIMIT 1)");
                sql.executeUpdate("UPDATE exercise_media SET path='/exercise-media/'||repeat('a',284), caption=repeat('a',200), source_name=repeat('a',160), source_url=repeat('a',1000), author=repeat('a',300), license=repeat('a',120), license_url=repeat('a',1000), changes=repeat('a',1000) WHERE id=(SELECT id FROM exercise_media LIMIT 1)");
                for (String invalid : new String[]{
                    "UPDATE app_user SET avatar_url=repeat('a',2049)",
                    "UPDATE user_profile SET email=''", "UPDATE user_profile SET email=repeat('a',255)",
                    "UPDATE login_session SET version=-1",
                    "UPDATE oauth_flow SET provider='Invalid'", "UPDATE oauth_flow SET provider=repeat('a',65)",
                    "UPDATE oauth_flow SET return_to=''", "UPDATE oauth_flow SET return_to=repeat('/',2049)",
                    "UPDATE oauth_flow SET profile_name=repeat('a',257)", "UPDATE oauth_flow SET avatar_url=repeat('a',2049)",
                    "UPDATE oauth_flow SET profile_url=repeat('a',2049)", "UPDATE oauth_flow SET email=''", "UPDATE oauth_flow SET email=repeat('a',255)",
                    "UPDATE membership_subscription SET reason=repeat('a',501)",
                    "UPDATE membership_subscription SET revocation_reason='unexpected'",
                    "UPDATE membership_subscription SET revoked_at=now()",
                    "UPDATE membership_subscription SET revoked_at=now(),revocation_reason=' '",
                    "UPDATE membership_subscription SET revoked_at=now(),revocation_reason=repeat('a',501)",
                    "UPDATE exercise SET normalized_name=E' \\t'", "UPDATE exercise SET english_name=repeat('a',161)",
                    "UPDATE exercise SET instructions=repeat('a',5001)", "UPDATE exercise SET tips=repeat('a',3001)",
                    "UPDATE exercise SET mistakes=repeat('a',3001)", "UPDATE exercise SET source_name=repeat('a',161)",
                    "UPDATE exercise SET source_url=repeat('a',1001)", "UPDATE exercise SET author=repeat('a',301)",
                    "UPDATE exercise SET license=repeat('a',121)", "UPDATE exercise SET license_url=repeat('a',1001)",
                    "UPDATE exercise SET changes=repeat('a',1001)",
                    "UPDATE exercise_alias SET name=''", "UPDATE exercise_alias SET name=repeat('a',101)",
                    "UPDATE exercise_alias SET normalized_name=E' \\t'",
                    "UPDATE exercise_media SET path='/exercise-media/'||repeat('a',285)",
                    "UPDATE exercise_media SET caption=''", "UPDATE exercise_media SET caption=repeat('a',201)",
                    "UPDATE exercise_media SET source_name=repeat('a',161)", "UPDATE exercise_media SET source_url=repeat('a',1001)",
                    "UPDATE exercise_media SET author=repeat('a',301)", "UPDATE exercise_media SET license=repeat('a',121)",
                    "UPDATE exercise_media SET license_url=repeat('a',1001)", "UPDATE exercise_media SET changes=repeat('a',1001)"
                }) {
                    var error = assertThrows(SQLException.class, () -> sql.executeUpdate(invalid), invalid);
                    assertEquals("23514", error.getSQLState(), invalid);
                }
                sql.executeUpdate("UPDATE membership_subscription SET revoked_at=now(),revocation_reason=repeat('a',500)");
                sql.executeUpdate("UPDATE app_user SET avatar_url=NULL");
                sql.executeUpdate("UPDATE user_profile SET email=NULL");
                sql.executeUpdate("UPDATE oauth_flow SET email=NULL,profile_name=NULL,avatar_url=NULL,profile_url=NULL");
                assertThrows(SQLException.class, () -> sql.executeUpdate("DELETE FROM app_user WHERE id='" + user + "'"));
                sql.executeUpdate("DELETE FROM login_session WHERE id='" + session + "'");
                assertEquals(0, count(connection, "oauth_flow"));
                assertEquals(1, count(connection, "app_user"));
                assertEquals(1, count(connection, "membership_subscription"));
            } finally {
                connection.setSchema(originalSchema);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void preflightReportsViolationsAndFailedMigrationRollsBackWithoutCleaningData() throws Exception {
        String schema = "integrity_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "10").migrate();
        try (var connection = dataSource.getConnection()) {
            String originalSchema = connection.getSchema();
            try (var sql = connection.createStatement()) {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,created_at,avatar_url) VALUES (gen_random_uuid(),'no_login','no_login',now(),repeat('a',2049))");
                sql.executeUpdate("INSERT INTO user_profile(user_id,email,birth_date,updated_at) SELECT id,repeat('a',255),CURRENT_DATE+1,now() FROM app_user");
                var violations = audit(connection);
                assertEquals(1L, violations.get("account_without_login_method"));
                assertEquals(1L, violations.get("future_birth_date"));
                assertEquals(1L, violations.get("v11_app_user_avatar_url_length"));
                assertEquals(1L, violations.get("v11_user_profile_email_length"));
                sql.executeUpdate("UPDATE app_user SET avatar_url=NULL");
                sql.executeUpdate("UPDATE user_profile SET email=NULL,birth_date=NULL");
                sql.executeUpdate("UPDATE exercise_alias SET name=' ',normalized_name=' ' WHERE id=(SELECT id FROM exercise_alias LIMIT 1)");
                assertEquals(1L, audit(connection).get("v11_exercise_alias_name_bounds"));
                assertThrows(org.flywaydb.core.api.FlywayException.class, () -> migration(schema, "11").migrate());
                assertEquals("10", migration(schema, "10").info().current().getVersion().getVersion());
                try (var rows = sql.executeQuery("SELECT count(*) FROM exercise_alias WHERE name=' ' AND normalized_name=' '")) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getInt(1));
                }
                try (var rows = sql.executeQuery("SELECT count(*) FROM pg_constraint WHERE connamespace='" + schema + "'::regnamespace AND conname='app_user_avatar_url_length'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                }
                sql.executeUpdate("UPDATE exercise_alias SET name='repaired test alias',normalized_name='repaired test alias' WHERE name=' '");
                migration(schema, "11").migrate();
                assertTrue(audit(connection).entrySet().stream().filter(e -> e.getKey().startsWith("v11_")).allMatch(e -> e.getValue() == 0));
                // The script commits only a read-only transaction and remains safe to rerun.
                assertEquals(audit(connection), audit(connection));
            } finally {
                connection.setSchema(originalSchema);
            }
        } finally {
            drop(schema);
        }
    }

    private Map<String, Long> audit(Connection connection) throws Exception {
        String script = Files.readString(Path.of("../scripts/database/check-integrity.sql"));
        var result = new HashMap<String, Long>();
        try (var statement = connection.createStatement()) {
            boolean rows = statement.execute(script);
            while (true) {
                if (rows) try (var data = statement.getResultSet()) {
                    while (data.next()) result.put(data.getString("rule"), data.getLong("violation_count"));
                }
                else if (statement.getUpdateCount() == -1) break;
                rows = statement.getMoreResults();
            }
        }
        assertEquals(12, result.size());
        return result;
    }

    private int count(Connection connection, String table) throws SQLException {
        try (var sql = connection.createStatement(); var rows = sql.executeQuery("SELECT count(*) FROM " + table)) {
            rows.next();
            return rows.getInt(1);
        }
    }

    private void drop(String schema) throws SQLException {
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            sql.execute("DROP SCHEMA " + schema + " CASCADE");
        }
    }

    @Test
    void v37DefaultsExistingPlanAndWorkoutSetsAndChecksSetTypeAndRpeBounds() throws Exception {
        String schema = "set_type_rpe_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "36").migrate();
        UUID user = UUID.randomUUID();
        UUID plan = UUID.randomUUID();
        UUID planExercise = UUID.randomUUID();
        UUID planSet = UUID.randomUUID();
        UUID workout = UUID.randomUUID();
        UUID workoutExercise = UUID.randomUUID();
        UUID workoutSet = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                UUID exercise;
                try (var rows = sql.executeQuery("SELECT id FROM exercise LIMIT 1")) {
                    assertTrue(rows.next());
                    exercise = UUID.fromString(rows.getString(1));
                }
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','set_type_upgrade','set_type_upgrade','test-only',now())");
                sql.executeUpdate("INSERT INTO training_plan(id,user_id,name,created_at,updated_at) VALUES ('" + plan + "','" + user + "','升级前模板',now(),now())");
                sql.executeUpdate("INSERT INTO training_plan_exercise(id,plan_id,exercise_id,position,name,record_type,snapshot) VALUES ('" + planExercise + "','" + plan + "','" + exercise + "',0,'卧推',0,'{}')");
                sql.executeUpdate("INSERT INTO training_plan_set(id,plan_exercise_id,position,reps,weight) VALUES ('" + planSet + "','" + planExercise + "',0,8,60)");
                sql.executeUpdate("INSERT INTO workout(id,user_id,plan_id,name,status,started_at,ended_at,last_event_at,received_at) VALUES ('" + workout + "','" + user + "','" + plan + "','升级前训练',2,now(),now(),now(),now())");
                sql.executeUpdate("INSERT INTO workout_exercise(id,workout_id,exercise_id,position,name,record_type,snapshot,rest_seconds) VALUES ('" + workoutExercise + "','" + workout + "','" + exercise + "',0,'卧推',0,'{}',90)");
                sql.executeUpdate("INSERT INTO workout_set(id,workout_exercise_id,position,status,reps,weight,rest_seconds) VALUES ('" + workoutSet + "','" + workoutExercise + "',0,2,8,60,90)");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                try (var rows = sql.executeQuery("SELECT set_type, rpe FROM training_plan_set WHERE id='" + planSet + "'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                    assertNull(rows.getBigDecimal(2));
                }
                try (var rows = sql.executeQuery("SELECT set_type, rpe FROM workout_set WHERE id='" + workoutSet + "'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                    assertNull(rows.getBigDecimal(2));
                }
                sql.executeUpdate("UPDATE training_plan_set SET set_type=1, rpe=6.5 WHERE id='" + planSet + "'");
                sql.executeUpdate("UPDATE workout_set SET set_type=3, rpe=10.0 WHERE id='" + workoutSet + "'");
                for (String invalid : new String[]{
                    "UPDATE training_plan_set SET set_type=-1 WHERE id='" + planSet + "'",
                    "UPDATE training_plan_set SET set_type=4 WHERE id='" + planSet + "'",
                    "UPDATE training_plan_set SET rpe=4.9 WHERE id='" + planSet + "'",
                    "UPDATE training_plan_set SET rpe=10.1 WHERE id='" + planSet + "'",
                    "UPDATE workout_set SET set_type=-1 WHERE id='" + workoutSet + "'",
                    "UPDATE workout_set SET set_type=4 WHERE id='" + workoutSet + "'",
                    "UPDATE workout_set SET rpe=4.9 WHERE id='" + workoutSet + "'",
                    "UPDATE workout_set SET rpe=10.1 WHERE id='" + workoutSet + "'"
                }) {
                    var error = assertThrows(SQLException.class, () -> sql.executeUpdate(invalid), invalid);
                    assertEquals("23514", error.getSQLState(), invalid);
                }
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void v38AddsNutritionTablesWithDefaultedEnumsChecksAndDeleteSemantics() throws Exception {
        String schema = "nutrition_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "37").migrate();
        UUID user = UUID.randomUUID(), workout = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','nutrition_upgrade','nutrition_upgrade','test-only',now())");
                sql.executeUpdate("INSERT INTO workout(id,user_id,name,status,started_at,ended_at,last_event_at,received_at) VALUES ('" + workout + "','" + user + "','练后训练',2,now(),now(),now(),now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            UUID template = UUID.randomUUID(), templateItem = UUID.randomUUID();
            UUID meal = UUID.randomUUID(), mealItem = UUID.randomUUID();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO nutrition_profile(user_id,target_calories_kcal,target_protein_g,target_carbs_g,target_fat_g,created_at,updated_at) VALUES ('" + user + "',2200,150,240,65,now(),now())");
                sql.executeUpdate("INSERT INTO personal_meal_template(id,user_id,name,created_at,updated_at) VALUES ('" + template + "','" + user + "','常吃鸡胸',now(),now())");
                sql.executeUpdate("INSERT INTO personal_meal_template_item(id,template_id,position,name) VALUES ('" + templateItem + "','" + template + "',0,'鸡胸肉')");
                sql.executeUpdate("INSERT INTO meal_entry(id,user_id,meal_date,meal_type,title,workout_id,template_id,eaten_at,created_at,updated_at) VALUES ('" + meal + "','" + user + "',current_date,1,'午餐','" + workout + "','" + template + "',now(),now(),now())");
                sql.executeUpdate("INSERT INTO meal_entry_item(id,meal_entry_id,position,name) VALUES ('" + mealItem + "','" + meal + "',0,'米饭')");
                try (var rows = sql.executeQuery("SELECT goal,training_day_bonus_enabled,version FROM nutrition_profile WHERE user_id='" + user + "'")) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getInt(1));
                    assertTrue(rows.getBoolean(2));
                    assertEquals(1, rows.getLong(3));
                }
                try (var rows = sql.executeQuery("SELECT oil_level,source,confidence,version,calories_kcal FROM meal_entry WHERE id='" + meal + "'")) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getInt(1));
                    assertEquals(0, rows.getInt(2));
                    assertEquals(0, rows.getInt(3));
                    assertTrue(rows.wasNull());
                    assertEquals(1, rows.getLong(4));
                    assertEquals(0, rows.getInt(5));
                }
                sql.executeUpdate("DELETE FROM personal_meal_template WHERE id='" + template + "'");
                try (var rows = sql.executeQuery("SELECT template_id FROM meal_entry WHERE id='" + meal + "'")) {
                    assertTrue(rows.next());
                    assertNull(rows.getString(1));
                }
                try (var rows = sql.executeQuery("SELECT count(*) FROM personal_meal_template_item WHERE id='" + templateItem + "'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                }
                sql.executeUpdate("DELETE FROM workout WHERE id='" + workout + "'");
                try (var rows = sql.executeQuery("SELECT workout_id FROM meal_entry WHERE id='" + meal + "'")) {
                    assertTrue(rows.next());
                    assertNull(rows.getString(1));
                }
                for (String invalid : new String[]{
                    "UPDATE nutrition_profile SET goal=3 WHERE user_id='" + user + "'",
                    "UPDATE nutrition_profile SET target_calories_kcal=799 WHERE user_id='" + user + "'",
                    "UPDATE nutrition_profile SET target_protein_g=-1 WHERE user_id='" + user + "'",
                    "UPDATE nutrition_profile SET version=0 WHERE user_id='" + user + "'",
                    "UPDATE meal_entry SET meal_type=5 WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET oil_level=3 WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET source=5 WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET confidence=3 WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET title='' WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET title='   ' WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET raw_input_snapshot=repeat('a',2001) WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET notes=repeat('a',501) WHERE id='" + meal + "'",
                    "UPDATE meal_entry SET version=0 WHERE id='" + meal + "'",
                    "UPDATE meal_entry_item SET position=30 WHERE id='" + mealItem + "'",
                    "UPDATE meal_entry_item SET name='' WHERE id='" + mealItem + "'",
                    "UPDATE meal_entry_item SET name='   ' WHERE id='" + mealItem + "'",
                    "UPDATE meal_entry_item SET estimated_grams=5001 WHERE id='" + mealItem + "'",
                    "INSERT INTO nutrition_operation(id,user_id,resource_id,kind,request_hash,occurred_at,received_at) VALUES ('"
                        + UUID.randomUUID() + "','" + user + "','" + meal + "','   ','" + "0".repeat(64) + "',now(),now())"
                }) {
                    var error = assertThrows(SQLException.class, () -> sql.executeUpdate(invalid), invalid);
                    assertEquals("23514", error.getSQLState(), invalid);
                }
                sql.executeUpdate("DELETE FROM meal_entry WHERE id='" + meal + "'");
                try (var rows = sql.executeQuery("SELECT count(*) FROM meal_entry_item WHERE id='" + mealItem + "'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                }
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void v39AddsBodyWeightEntryTableWithUniqueDateAndBounds() throws Exception {
        String schema = "weight_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "38").migrate();
        UUID user = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','weight_upgrade','weight_upgrade','test-only',now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            UUID entry = UUID.randomUUID();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO body_weight_entry(id,user_id,entry_date,weight_kg,notes,created_at,updated_at) VALUES ('" + entry + "','" + user + "',current_date,68.4,'晨起空腹',now(),now())");
                try (var rows = sql.executeQuery("SELECT version,weight_kg FROM body_weight_entry WHERE id='" + entry + "'")) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getLong(1));
                    assertEquals(68.4, rows.getDouble(2), 0.0001);
                }
                var duplicate = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO body_weight_entry(id,user_id,entry_date,weight_kg,created_at,updated_at) VALUES ('"
                        + UUID.randomUUID() + "','" + user + "',current_date,70.0,now(),now())"));
                assertEquals("23505", duplicate.getSQLState());
                for (String invalid : new String[]{
                    "UPDATE body_weight_entry SET weight_kg=19.9 WHERE id='" + entry + "'",
                    "UPDATE body_weight_entry SET weight_kg=500.1 WHERE id='" + entry + "'",
                    "UPDATE body_weight_entry SET notes='' WHERE id='" + entry + "'",
                    "UPDATE body_weight_entry SET notes='   ' WHERE id='" + entry + "'",
                    "UPDATE body_weight_entry SET notes=repeat('a',201) WHERE id='" + entry + "'",
                    "UPDATE body_weight_entry SET version=0 WHERE id='" + entry + "'",
                    "UPDATE body_weight_entry SET entry_date='1999-12-31' WHERE id='" + entry + "'"
                }) {
                    var error = assertThrows(SQLException.class, () -> sql.executeUpdate(invalid), invalid);
                    assertEquals("23514", error.getSQLState(), invalid);
                }
                var restrict = assertThrows(SQLException.class,
                    () -> sql.executeUpdate("DELETE FROM app_user WHERE id='" + user + "'"));
                assertEquals("23001", restrict.getSQLState());
                sql.executeUpdate("DELETE FROM body_weight_entry WHERE id='" + entry + "'");
                try (var rows = sql.executeQuery("SELECT count(*) FROM body_weight_entry WHERE user_id='" + user + "'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                }
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void v40AddsWeeklyScheduleTablesWithConstraintsAndCascadeBehavior() throws Exception {
        String schema = "weekly_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "39").migrate();
        UUID user = UUID.randomUUID();
        UUID plan = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','weekly_upgrade','weekly_upgrade','test-only',now())");
                sql.executeUpdate("INSERT INTO training_plan(id,user_id,name,created_at,updated_at) VALUES ('" + plan + "','" + user + "','推力模板',now(),now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            UUID schedule = UUID.randomUUID();
            UUID day = UUID.randomUUID();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO training_weekly_schedule(id,user_id,name,notes,created_at,updated_at) VALUES ('" + schedule + "','" + user + "','推拉腿周课表','',now(),now())");
                sql.executeUpdate("INSERT INTO training_weekly_schedule_day(id,schedule_id,day_of_week,day_type,plan_id,label,notes) VALUES ('" + day + "','" + schedule + "',1,0,'" + plan + "','推日','')");
                var dupUser = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO training_weekly_schedule(id,user_id,name,notes,created_at,updated_at) VALUES ('"
                        + UUID.randomUUID() + "','" + user + "','第二份','',now(),now())"));
                assertEquals("23505", dupUser.getSQLState());
                var dupDow = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO training_weekly_schedule_day(id,schedule_id,day_of_week,day_type,plan_id) VALUES ('"
                        + UUID.randomUUID() + "','" + schedule + "',1,1,NULL)"));
                assertEquals("23505", dupDow.getSQLState());
                for (String invalid : new String[]{
                    "UPDATE training_weekly_schedule SET name='   ' WHERE id='" + schedule + "'",
                    "UPDATE training_weekly_schedule SET version=0 WHERE id='" + schedule + "'",
                    "UPDATE training_weekly_schedule_day SET day_of_week=8 WHERE id='" + day + "'",
                    "UPDATE training_weekly_schedule_day SET day_type=2 WHERE id='" + day + "'",
                    "UPDATE training_weekly_schedule_day SET day_type=1 WHERE id='" + day + "'"
                }) {
                    var error = assertThrows(SQLException.class, () -> sql.executeUpdate(invalid), invalid);
                    assertEquals("23514", error.getSQLState(), invalid);
                }
                // Deleting referenced plan must set plan_id=NULL without violating day_type check constraint.
                sql.executeUpdate("DELETE FROM training_plan WHERE id='" + plan + "'");
                try (var rows = sql.executeQuery("SELECT plan_id,day_type FROM training_weekly_schedule_day WHERE id='" + day + "'")) {
                    assertTrue(rows.next());
                    assertNull(rows.getObject(1));
                    assertEquals(0, rows.getInt(2));
                }
                var restrictUser = assertThrows(SQLException.class,
                    () -> sql.executeUpdate("DELETE FROM app_user WHERE id='" + user + "'"));
                assertEquals("23001", restrictUser.getSQLState());
                sql.executeUpdate("DELETE FROM training_weekly_schedule WHERE id='" + schedule + "'");
                try (var rows = sql.executeQuery("SELECT count(*) FROM training_weekly_schedule_day WHERE schedule_id='" + schedule + "'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                }
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void v41AddsDualRoutingAndFastAttemptsConstraints() throws Exception {
        String schema = "dual_ai_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "40").migrate();
        UUID user = UUID.randomUUID();
        UUID deepChannel = UUID.randomUUID();
        UUID fastChannel = UUID.randomUUID();
        UUID byokConn = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','dual_ai_user','dual_ai_user','test-only',now())");
                sql.executeUpdate("INSERT INTO ai_official_channel(id,name,base_url,model,provider,protocol,key_version,key_nonce,key_ciphertext,created_at,updated_at) VALUES ('"
                    + deepChannel + "','Deep','https://example.com/v1','deep-m','openai',0,1,decode(repeat('00',12),'hex'),decode(repeat('00',17),'hex'),now(),now())");
                sql.executeUpdate("INSERT INTO ai_official_channel(id,name,base_url,model,provider,protocol,key_version,key_nonce,key_ciphertext,created_at,updated_at) VALUES ('"
                    + fastChannel + "','Fast','https://example.com/v1','fast-m','openai',0,1,decode(repeat('00',12),'hex'),decode(repeat('00',17),'hex'),now(),now())");
                sql.executeUpdate("INSERT INTO ai_connection(id,user_id,name,base_url,model,key_version,key_nonce,key_ciphertext,created_at,updated_at) VALUES ('"
                    + byokConn + "','" + user + "','MyFast','https://example.com/v1','fast-m',1,decode(repeat('00',12),'hex'),decode(repeat('00',17),'hex'),now(),now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "41").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                // fast_channel_id requires configured=true
                var unconfiguredFast = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "UPDATE ai_official_selection SET fast_channel_id='" + fastChannel + "' WHERE id=1"));
                assertEquals("23514", unconfiguredFast.getSQLState());
                sql.executeUpdate("UPDATE ai_official_selection SET configured=true, channel_id='" + deepChannel + "', fast_channel_id='" + fastChannel + "' WHERE id=1");
                var restrictFast = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "DELETE FROM ai_official_channel WHERE id='" + fastChannel + "'"));
                assertEquals("23001", restrictFast.getSQLState());

                sql.executeUpdate("INSERT INTO ai_selection(user_id,source,connection_id,fast_source,fast_connection_id) VALUES ('"
                    + user + "',0,NULL,1,'" + byokConn + "')");
                var badFast = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "UPDATE ai_selection SET fast_source=0 WHERE user_id='" + user + "'"));
                assertEquals("23514", badFast.getSQLState());

                sql.executeUpdate("INSERT INTO ai_daily_usage(user_id,usage_date,source,attempts,fast_attempts) VALUES ('"
                    + user + "',current_date,0,2,2)");
                var badFastAttempts = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "UPDATE ai_daily_usage SET fast_attempts=3 WHERE user_id='" + user + "' AND usage_date=current_date AND source=0"));
                assertEquals("23514", badFastAttempts.getSQLState());

                sql.executeUpdate("INSERT INTO ai_connection_usage(user_id,usage_date,source,connection_key,model,request_kind,attempts) VALUES ('"
                    + user + "',current_date,0,'builtin','fast-m',4,1)");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                try (var rows = sql.executeQuery(
                    "SELECT count(*) FROM information_schema.columns WHERE table_schema='" + schema
                        + "' AND ((table_name='ai_official_selection' AND column_name='fast_channel_id') "
                        + "OR (table_name='ai_selection' AND column_name IN ('fast_source','fast_connection_id')))")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                }
                assertEquals(1, sql.executeUpdate("DELETE FROM ai_official_channel WHERE id='" + fastChannel + "'"));
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void v42ExtendsBodyMetricsAndAddsWeeklyMetabolismReport() throws Exception {
        String schema = "body_metrics_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "41").migrate();
        UUID user = UUID.randomUUID();
        UUID existingWeight = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','metrics_user','metrics_user','test-only',now())");
                sql.executeUpdate("INSERT INTO body_weight_entry(id,user_id,entry_date,weight_kg,created_at,updated_at) VALUES ('" + existingWeight + "','" + user + "','2026-11-10',72.5,now(),now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                // Measure-only entry without weight_kg is allowed
                UUID waistOnly = UUID.randomUUID();
                sql.executeUpdate("INSERT INTO body_weight_entry(id,user_id,entry_date,waist_cm,created_at,updated_at) VALUES ('" + waistOnly + "','" + user + "','2026-11-11',78.5,now(),now())");
                // All-null metrics must be rejected
                var allNull = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO body_weight_entry(id,user_id,entry_date,created_at,updated_at) VALUES ('" + UUID.randomUUID() + "','" + user + "','2026-11-12',now(),now())"));
                assertEquals("23514", allNull.getSQLState());
                // Out-of-range body fat must be rejected
                var badFat = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "UPDATE body_weight_entry SET body_fat_pct=85.0 WHERE id='" + existingWeight + "'"));
                assertEquals("23514", badFat.getSQLState());

                UUID report = UUID.randomUUID();
                sql.executeUpdate("INSERT INTO nutrition_weekly_report(id,user_id,week_start_date,time_zone,status,formula_tdee_kcal,goal,summary_text,created_at,updated_at) VALUES ('"
                    + report + "','" + user + "','2026-11-16','Asia/Shanghai',0,2200,0,'本周代谢校准',now(),now())");
                var dupWeek = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO nutrition_weekly_report(id,user_id,week_start_date,time_zone,status,formula_tdee_kcal,goal,summary_text,created_at,updated_at) VALUES ('"
                        + UUID.randomUUID() + "','" + user + "','2026-11-16','Asia/Shanghai',0,2200,0,'重复',now(),now())"));
                assertEquals("23505", dupWeek.getSQLState());
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void v43AddsTrainingMesocyclesAndWeeklyProgression() throws Exception {
        String schema = "mesocycle_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "42").migrate();
        UUID user = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','meso_user','meso_user','test-only',now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                UUID meso = UUID.randomUUID();
                sql.executeUpdate("INSERT INTO training_mesocycle(id,user_id,name,goal,status,duration_weeks,start_date,time_zone,deload_final_week,created_at,updated_at) VALUES ('"
                    + meso + "','" + user + "','4周肌肥大','HYPERTROPHY',0,4,'2026-11-02','Asia/Shanghai',true,now(),now())");
                // Only one ACTIVE mesocycle per user (partial unique index on status = 0).
                var dupActive = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO training_mesocycle(id,user_id,name,goal,status,duration_weeks,start_date,time_zone,deload_final_week,created_at,updated_at) VALUES ('"
                        + UUID.randomUUID() + "','" + user + "','第二个周期','STRENGTH',0,4,'2026-11-09','Asia/Shanghai',true,now(),now())"));
                assertEquals("23505", dupActive.getSQLState());

                // Out-of-bounds duration (< 4) rejected.
                var badDuration = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO training_mesocycle(id,user_id,name,goal,status,duration_weeks,start_date,time_zone,deload_final_week,created_at,updated_at) VALUES ('"
                        + UUID.randomUUID() + "','" + user + "','过短周期','STRENGTH',1,2,'2026-11-09','Asia/Shanghai',true,now(),now())"));
                assertEquals("23514", badDuration.getSQLState());

                // Week rows + weekly progression JSON check.
                sql.executeUpdate("INSERT INTO training_mesocycle_week(id,mesocycle_id,week_number,phase,target_rir,volume_multiplier,intensity_multiplier) VALUES ('"
                    + UUID.randomUUID() + "','" + meso + "',1,0,3.0,0.90,0.95)");
                sql.executeUpdate("INSERT INTO training_weekly_progression(id,user_id,week_start_date,mesocycle_id,status,summary_text,suggestions_json,created_at,updated_at) VALUES ('"
                    + UUID.randomUUID() + "','" + user + "','2026-11-16','" + meso + "',0,'本周建议进阶','[]',now(),now())");
                var badJson = assertThrows(SQLException.class, () -> sql.executeUpdate(
                    "INSERT INTO training_weekly_progression(id,user_id,week_start_date,mesocycle_id,status,summary_text,suggestions_json,created_at,updated_at) VALUES ('"
                        + UUID.randomUUID() + "','" + user + "','2026-11-23','" + meso + "',0,'坏结构','{}',now(),now())"));
                assertEquals("23514", badJson.getSQLState());
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }

    @Test
    void v48AddsAiWorkoutReportWithConstraintsAndWorkoutCascade() throws Exception {
        String schema = "ai_report_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "47").migrate();
        UUID user = UUID.randomUUID(), workout = UUID.randomUUID();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES ('" + user + "','report_user','report_user','test-only',now())");
                sql.executeUpdate("INSERT INTO workout(id,user_id,name,status,started_at,ended_at,last_event_at,received_at) VALUES ('" + workout + "','" + user + "','背部训练',2,now(),now(),now(),now())");
            } finally {
                connection.setSchema(original);
            }
        }
        migration(schema, "latest").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String original = connection.getSchema();
            try {
                connection.setSchema(schema);
                sql.executeUpdate("INSERT INTO ai_workout_report(workout_id,user_id,schema_version,payload,source,model,generated_at,updated_at) VALUES ('"
                    + workout + "','" + user + "',1,'{\"headline\":\"ok\"}',0,'builtin-model',now(),now())");
                for (String invalid : new String[]{
                    "UPDATE ai_workout_report SET schema_version=0 WHERE workout_id='" + workout + "'",
                    "UPDATE ai_workout_report SET payload='   ' WHERE workout_id='" + workout + "'",
                    "UPDATE ai_workout_report SET source=2 WHERE workout_id='" + workout + "'",
                    "UPDATE ai_workout_report SET model='' WHERE workout_id='" + workout + "'"
                }) {
                    var err = assertThrows(SQLException.class, () -> sql.executeUpdate(invalid), invalid);
                    assertEquals("23514", err.getSQLState(), invalid);
                }
                sql.executeUpdate("DELETE FROM workout WHERE id='" + workout + "'");
                try (var rows = sql.executeQuery("SELECT count(*) FROM ai_workout_report WHERE workout_id='" + workout + "'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                }
            } finally {
                connection.setSchema(original);
            }
        } finally {
            drop(schema);
        }
    }
}
