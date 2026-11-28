package io.github.dayz316.ji.acceptance;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.OnboardingStep;
import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import javax.sql.DataSource;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Arrays;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class EnumMigrationTests extends InfrastructureTestSupport {
    @Autowired
    DataSource dataSource;
    @Autowired
    UserMapper users;

    private Flyway migration(String schema, String target) {
        return Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target(target).load();
    }

    @Test
    void explicitCodesRemainStable() throws Exception {
        assertCodes(UserRole.class, "USER ADMIN");
        assertCodes(UserStatus.class, "ACTIVE DISABLED");
        assertCodes(OnboardingStep.class, "IDENTITY BODY COMPLETED");
        assertCodes(io.github.dayz316.ji.identity.internal.entity.UserProfile.Gender.class, "MALE FEMALE OTHER");
        assertCodes(io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Purpose.class, "LOGIN BIND PASSWORD_SETUP");
        assertCodes(io.github.dayz316.ji.identity.internal.entity.OAuthFlow.Stage.class, "AUTHORIZING EXCHANGING PENDING");
        assertCodes(io.github.dayz316.ji.membership.api.MembershipTier.class, "FREE MEMBER PREMIUM DIRECT");
        assertCodes(io.github.dayz316.ji.training.api.ExerciseModels.Origin.class, "SYSTEM CUSTOM");
        assertCodes(io.github.dayz316.ji.training.api.ExerciseModels.Status.class, "DRAFT ACTIVE ARCHIVED");
        assertCodes(io.github.dayz316.ji.training.api.ExerciseModels.Category.class, "STRENGTH CARDIO WARMUP MOBILITY STRETCHING");
        assertCodes(io.github.dayz316.ji.training.api.ExerciseModels.RecordType.class, "WEIGHT_REPS BODYWEIGHT_REPS ASSISTED_REPS DURATION WEIGHT_DURATION DISTANCE_DURATION");
        assertCodes(io.github.dayz316.ji.training.api.ExerciseModels.Muscle.class, "CHEST BACK SHOULDERS BICEPS TRICEPS FOREARMS GLUTES QUADRICEPS HAMSTRINGS CALVES CORE ADDUCTORS ABDUCTORS FULL_BODY NECK");
        assertCodes(io.github.dayz316.ji.training.api.ExerciseModels.Equipment.class, "BARBELL DUMBBELL CABLE SMITH MACHINE BODYWEIGHT KETTLEBELL BAND BENCH PULL_UP_BAR PARALLETTES RINGS SUSPENSION MEDICINE_BALL STABILITY_BALL AB_WHEEL FOAM_ROLLER BOX CARDIO_MACHINE ROPE LANDMINE TRAP_BAR PLATE EZ_BAR OTHER UNKNOWN");
        assertCodes(io.github.dayz316.ji.training.api.TrainingModels.WorkoutStatus.class, "IN_PROGRESS PAUSED COMPLETED ENDED_EARLY ABANDONED");
        assertCodes(io.github.dayz316.ji.training.api.TrainingModels.SetStatus.class, "PENDING RUNNING COMPLETED SKIPPED UNFINISHED");
        assertCodes(io.github.dayz316.ji.training.api.TrainingModels.SetType.class, "NORMAL WARMUP DROP FAILURE");
        assertCodes(io.github.dayz316.ji.training.api.TrainingModels.ScheduleDayType.class, "TRAINING REST");
        assertCodes(io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionGoal.class, "CUT MAINTAIN BULK");
        assertCodes(io.github.dayz316.ji.nutrition.api.NutritionModels.MealType.class, "BREAKFAST LUNCH DINNER SNACK POST_WORKOUT");
        assertCodes(io.github.dayz316.ji.nutrition.api.NutritionModels.OilLevel.class, "LIGHT NORMAL HEAVY");
        assertCodes(io.github.dayz316.ji.nutrition.api.NutritionModels.MealEntrySource.class, "MANUAL AI_TEXT AI_IMAGE TEMPLATE POST_WORKOUT_PRESET");
        assertCodes(io.github.dayz316.ji.nutrition.api.NutritionModels.NutritionConfidence.class, "LOW MEDIUM HIGH");
    }

    private <T extends Enum<T>> void assertCodes(Class<T> type, String names) throws Exception {
        var fields = Arrays.stream(type.getDeclaredFields())
            .filter(field -> field.isAnnotationPresent(com.baomidou.mybatisplus.annotation.EnumValue.class)).toList();
        assertEquals(1, fields.size());
        var field = fields.getFirst();
        field.setAccessible(true);
        String[] expected = names.split(" ");
        assertEquals(expected.length, type.getEnumConstants().length);
        for (int code = 0; code < expected.length; code++)
            assertEquals(code, field.getInt(Enum.valueOf(type, expected[code])), type.getName() + "." + expected[code]);
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void mapperWritesReadsAndFiltersExplicitCodes() throws Exception {
        var user = new UserAccount();
        user.id = UUID.randomUUID();
        user.username = "enum_mapper";
        user.normalizedUsername = user.username;
        user.passwordHash = "test";
        user.createdAt = Instant.now();
        user.role = UserRole.ADMIN;
        user.status = UserStatus.ACTIVE;
        user.onboardingStep = OnboardingStep.BODY;
        users.insert(user);
        assertEquals(UserRole.ADMIN, users.selectById(user.id).role);
        assertEquals(OnboardingStep.BODY, users.selectById(user.id).onboardingStep);
        assertEquals(1L, users.selectCount(Wrappers.lambdaQuery(UserAccount.class)
            .eq(UserAccount::getId, user.id).eq(UserAccount::getRole, UserRole.ADMIN)));
        users.update(Wrappers.lambdaUpdate(UserAccount.class).eq(UserAccount::getId, user.id)
            .set(UserAccount::getStatus, UserStatus.DISABLED));
        assertEquals(UserStatus.DISABLED, users.selectById(user.id).status);
        var row = new org.springframework.jdbc.core.JdbcTemplate(dataSource).queryForMap(
            "SELECT role,status,onboarding_step FROM app_user WHERE id=?", user.id);
        assertEquals(1, ((Number) row.get("role")).intValue());
        assertEquals(1, ((Number) row.get("status")).intValue());
        assertEquals(1, ((Number) row.get("onboarding_step")).intValue());
    }

    @Test
    void upgradePreservesDataAndEnforcesNumericConstraints() throws Exception {
        String schema = "enum_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "11").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String originalSchema = connection.getSchema();
            connection.setSchema(schema);
            try {
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at,role,status,onboarding_step) VALUES (gen_random_uuid(),'enum_user','enum_user','hash',now(),'ADMIN','DISABLED','BODY')");
                sql.executeUpdate("INSERT INTO user_profile(user_id,gender,updated_at) SELECT id,'OTHER',now() FROM app_user WHERE username='enum_user'");
                sql.executeUpdate("INSERT INTO membership_subscription(id,user_id,tier,starts_at,created_at,reason) SELECT gen_random_uuid(),id,'PREMIUM',now(),now(),'test' FROM app_user WHERE username='enum_user'");
                migration(schema, "12").migrate();
                try (var rows = sql.executeQuery("SELECT role,status,onboarding_step,gender,tier FROM app_user JOIN user_profile ON user_profile.user_id=app_user.id JOIN membership_subscription ON membership_subscription.user_id=app_user.id WHERE username='enum_user'")) {
                    assertTrue(rows.next());
                    assertEquals(1, rows.getInt(1));
                    assertEquals(1, rows.getInt(2));
                    assertEquals(1, rows.getInt(3));
                    assertEquals(2, rows.getInt(4));
                    assertEquals(2, rows.getInt(5));
                }
                try (var rows = sql.executeQuery("SELECT count(*) FROM information_schema.columns WHERE table_schema=current_schema() AND data_type='smallint' AND (table_name,column_name) IN (('app_user','role'),('app_user','status'),('app_user','onboarding_step'),('user_profile','gender'),('user_status_change','previous_status'),('user_status_change','status'),('oauth_flow','purpose'),('oauth_flow','stage'),('membership_subscription','tier'),('exercise','origin'),('exercise','status'),('exercise','category'),('exercise','record_type'),('exercise_muscle','muscle'),('exercise_equipment','equipment'))")) {
                    assertTrue(rows.next());
                    assertEquals(15, rows.getInt(1));
                }
                assertThrows(SQLException.class, () -> sql.executeUpdate("UPDATE app_user SET role=9"));
                assertThrows(SQLException.class, () -> sql.executeUpdate("UPDATE app_user SET role=NULL"));
                assertThrows(SQLException.class, () -> sql.executeUpdate("UPDATE membership_subscription SET tier=0"));
                assertThrows(SQLException.class, () -> sql.executeUpdate("UPDATE exercise SET origin=1 WHERE owner_id IS NULL"));
                sql.executeUpdate("UPDATE user_profile SET gender=NULL");
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at) VALUES (gen_random_uuid(),'enum_new','enum_new','hash',now())");
                try (var rows = sql.executeQuery("SELECT role,status,onboarding_step FROM app_user WHERE username='enum_new'")) {
                    assertTrue(rows.next());
                    assertEquals(0, rows.getInt(1));
                    assertEquals(0, rows.getInt(2));
                    assertEquals(0, rows.getInt(3));
                }
                try (var rows = sql.executeQuery("SELECT count(*) FROM exercise")) {
                    assertTrue(rows.next());
                    assertEquals(705, rows.getInt(1));
                }
            } finally {
                connection.setSchema(originalSchema);
            }
        }
    }

    @Test
    void unknownLegacyValueRollsBackMigration() throws Exception {
        String schema = "enum_" + UUID.randomUUID().toString().replace("-", "");
        migration(schema, "11").migrate();
        try (var connection = dataSource.getConnection(); var sql = connection.createStatement()) {
            String originalSchema = connection.getSchema();
            connection.setSchema(schema);
            try {
                sql.executeUpdate("ALTER TABLE app_user DROP CONSTRAINT app_user_role_check");
                sql.executeUpdate("INSERT INTO app_user(id,username,normalized_username,password_hash,created_at,role) VALUES (gen_random_uuid(),'bad_enum','bad_enum','hash',now(),'UNKNOWN')");
                assertThrows(org.flywaydb.core.api.FlywayException.class, () -> migration(schema, "12").migrate());
                try (var rows = sql.executeQuery("SELECT role FROM app_user WHERE username='bad_enum'")) {
                    assertTrue(rows.next());
                    assertEquals("UNKNOWN", rows.getString(1));
                }
                assertEquals("11", migration(schema, "11").info().current().getVersion().getVersion());
            } finally {
                connection.setSchema(originalSchema);
            }
        }
    }
}
