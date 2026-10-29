SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM app_user WHERE role IS NOT NULL AND role NOT IN ('USER', 'ADMIN')) THEN
        RAISE EXCEPTION '未识别的枚举值: app_user.role';
    END IF;
    IF EXISTS (SELECT 1 FROM app_user WHERE status IS NOT NULL AND status NOT IN ('ACTIVE', 'DISABLED')) THEN
        RAISE EXCEPTION '未识别的枚举值: app_user.status';
    END IF;
    IF EXISTS (SELECT 1 FROM app_user WHERE onboarding_step IS NOT NULL AND onboarding_step NOT IN ('IDENTITY', 'BODY', 'COMPLETED')) THEN
        RAISE EXCEPTION '未识别的枚举值: app_user.onboarding_step';
    END IF;
    IF EXISTS (SELECT 1 FROM user_profile WHERE gender IS NOT NULL AND gender NOT IN ('MALE', 'FEMALE', 'OTHER')) THEN
        RAISE EXCEPTION '未识别的枚举值: user_profile.gender';
    END IF;
    IF EXISTS (SELECT 1 FROM user_status_change WHERE previous_status IS NOT NULL AND previous_status NOT IN ('ACTIVE', 'DISABLED')) THEN
        RAISE EXCEPTION '未识别的枚举值: user_status_change.previous_status';
    END IF;
    IF EXISTS (SELECT 1 FROM user_status_change WHERE status IS NOT NULL AND status NOT IN ('ACTIVE', 'DISABLED')) THEN
        RAISE EXCEPTION '未识别的枚举值: user_status_change.status';
    END IF;
    IF EXISTS (SELECT 1 FROM oauth_flow WHERE purpose IS NOT NULL AND purpose NOT IN ('LOGIN', 'BIND', 'PASSWORD_SETUP')) THEN
        RAISE EXCEPTION '未识别的枚举值: oauth_flow.purpose';
    END IF;
    IF EXISTS (SELECT 1 FROM oauth_flow WHERE stage IS NOT NULL AND stage NOT IN ('AUTHORIZING', 'EXCHANGING', 'PENDING')) THEN
        RAISE EXCEPTION '未识别的枚举值: oauth_flow.stage';
    END IF;
    IF EXISTS (SELECT 1 FROM membership_subscription WHERE tier IS NOT NULL AND tier NOT IN ('MEMBER', 'PREMIUM')) THEN
        RAISE EXCEPTION '未识别的枚举值: membership_subscription.tier';
    END IF;
    IF EXISTS (SELECT 1 FROM exercise WHERE origin IS NOT NULL AND origin NOT IN ('SYSTEM', 'CUSTOM')) THEN
        RAISE EXCEPTION '未识别的枚举值: exercise.origin';
    END IF;
    IF EXISTS (SELECT 1 FROM exercise WHERE status IS NOT NULL AND status NOT IN ('DRAFT', 'ACTIVE', 'ARCHIVED')) THEN
        RAISE EXCEPTION '未识别的枚举值: exercise.status';
    END IF;
    IF EXISTS (SELECT 1 FROM exercise WHERE category IS NOT NULL AND category NOT IN ('STRENGTH', 'CARDIO', 'WARMUP', 'MOBILITY', 'STRETCHING')) THEN
        RAISE EXCEPTION '未识别的枚举值: exercise.category';
    END IF;
    IF EXISTS (SELECT 1 FROM exercise WHERE record_type IS NOT NULL AND record_type NOT IN ('WEIGHT_REPS', 'BODYWEIGHT_REPS', 'ASSISTED_REPS', 'DURATION', 'WEIGHT_DURATION', 'DISTANCE_DURATION')) THEN
        RAISE EXCEPTION '未识别的枚举值: exercise.record_type';
    END IF;
    IF EXISTS (SELECT 1 FROM exercise_muscle WHERE muscle IS NOT NULL AND muscle NOT IN ('CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'GLUTES', 'QUADRICEPS', 'HAMSTRINGS', 'CALVES', 'CORE', 'ADDUCTORS', 'ABDUCTORS', 'FULL_BODY')) THEN
        RAISE EXCEPTION '未识别的枚举值: exercise_muscle.muscle';
    END IF;
    IF EXISTS (SELECT 1 FROM exercise_equipment WHERE equipment IS NOT NULL AND equipment NOT IN ('BARBELL', 'DUMBBELL', 'CABLE', 'SMITH', 'MACHINE', 'BODYWEIGHT', 'KETTLEBELL', 'BAND', 'BENCH', 'PULL_UP_BAR', 'PARALLETTES', 'RINGS', 'SUSPENSION', 'MEDICINE_BALL', 'STABILITY_BALL', 'AB_WHEEL', 'FOAM_ROLLER', 'BOX', 'CARDIO_MACHINE', 'ROPE', 'LANDMINE', 'TRAP_BAR', 'PLATE')) THEN
        RAISE EXCEPTION '未识别的枚举值: exercise_equipment.equipment';
    END IF;
END $$;

DROP INDEX exercise_public_idx;

DO $$
DECLARE item record;
BEGIN
    FOR item IN
        SELECT DISTINCT c.conrelid::regclass AS relation, c.conname
        FROM pg_constraint c
        JOIN pg_class relation ON relation.oid = c.conrelid
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.contype = 'c' AND c.connamespace = current_schema()::regnamespace
          AND (relation.relname, a.attname) IN (
              ('app_user', 'role'),
              ('app_user', 'status'),
              ('app_user', 'onboarding_step'),
              ('user_profile', 'gender'),
              ('user_status_change', 'previous_status'),
              ('user_status_change', 'status'),
              ('oauth_flow', 'purpose'),
              ('oauth_flow', 'stage'),
              ('membership_subscription', 'tier'),
              ('exercise', 'origin'),
              ('exercise', 'status'),
              ('exercise', 'category'),
              ('exercise', 'record_type'),
              ('exercise_muscle', 'muscle'),
              ('exercise_equipment', 'equipment')
          )
    LOOP
        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', item.relation, item.conname);
    END LOOP;
END $$;

ALTER TABLE app_user ALTER COLUMN role DROP DEFAULT, ALTER COLUMN status DROP DEFAULT, ALTER COLUMN onboarding_step DROP DEFAULT;
ALTER TABLE app_user ALTER COLUMN role TYPE smallint USING (CASE role WHEN 'USER' THEN 0 WHEN 'ADMIN' THEN 1 END)::smallint;
ALTER TABLE app_user ALTER COLUMN status TYPE smallint USING (CASE status WHEN 'ACTIVE' THEN 0 WHEN 'DISABLED' THEN 1 END)::smallint;
ALTER TABLE app_user ALTER COLUMN onboarding_step TYPE smallint USING (CASE onboarding_step WHEN 'IDENTITY' THEN 0 WHEN 'BODY' THEN 1 WHEN 'COMPLETED' THEN 2 END)::smallint;
ALTER TABLE user_profile ALTER COLUMN gender TYPE smallint USING (CASE gender WHEN 'MALE' THEN 0 WHEN 'FEMALE' THEN 1 WHEN 'OTHER' THEN 2 END)::smallint;
ALTER TABLE user_status_change ALTER COLUMN previous_status TYPE smallint USING (CASE previous_status WHEN 'ACTIVE' THEN 0 WHEN 'DISABLED' THEN 1 END)::smallint;
ALTER TABLE user_status_change ALTER COLUMN status TYPE smallint USING (CASE status WHEN 'ACTIVE' THEN 0 WHEN 'DISABLED' THEN 1 END)::smallint;
ALTER TABLE oauth_flow ALTER COLUMN purpose TYPE smallint USING (CASE purpose WHEN 'LOGIN' THEN 0 WHEN 'BIND' THEN 1 WHEN 'PASSWORD_SETUP' THEN 2 END)::smallint;
ALTER TABLE oauth_flow ALTER COLUMN stage TYPE smallint USING (CASE stage WHEN 'AUTHORIZING' THEN 0 WHEN 'EXCHANGING' THEN 1 WHEN 'PENDING' THEN 2 END)::smallint;
ALTER TABLE membership_subscription ALTER COLUMN tier TYPE smallint USING (CASE tier WHEN 'MEMBER' THEN 1 WHEN 'PREMIUM' THEN 2 END)::smallint;
ALTER TABLE exercise ALTER COLUMN origin TYPE smallint USING (CASE origin WHEN 'SYSTEM' THEN 0 WHEN 'CUSTOM' THEN 1 END)::smallint;
ALTER TABLE exercise ALTER COLUMN status TYPE smallint USING (CASE status WHEN 'DRAFT' THEN 0 WHEN 'ACTIVE' THEN 1 WHEN 'ARCHIVED' THEN 2 END)::smallint;
ALTER TABLE exercise ALTER COLUMN category TYPE smallint USING (CASE category WHEN 'STRENGTH' THEN 0 WHEN 'CARDIO' THEN 1 WHEN 'WARMUP' THEN 2 WHEN 'MOBILITY' THEN 3 WHEN 'STRETCHING' THEN 4 END)::smallint;
ALTER TABLE exercise ALTER COLUMN record_type TYPE smallint USING (CASE record_type WHEN 'WEIGHT_REPS' THEN 0 WHEN 'BODYWEIGHT_REPS' THEN 1 WHEN 'ASSISTED_REPS' THEN 2 WHEN 'DURATION' THEN 3 WHEN 'WEIGHT_DURATION' THEN 4 WHEN 'DISTANCE_DURATION' THEN 5 END)::smallint;
ALTER TABLE exercise_muscle ALTER COLUMN muscle TYPE smallint USING (CASE muscle WHEN 'CHEST' THEN 0 WHEN 'BACK' THEN 1 WHEN 'SHOULDERS' THEN 2 WHEN 'BICEPS' THEN 3 WHEN 'TRICEPS' THEN 4 WHEN 'FOREARMS' THEN 5 WHEN 'GLUTES' THEN 6 WHEN 'QUADRICEPS' THEN 7 WHEN 'HAMSTRINGS' THEN 8 WHEN 'CALVES' THEN 9 WHEN 'CORE' THEN 10 WHEN 'ADDUCTORS' THEN 11 WHEN 'ABDUCTORS' THEN 12 WHEN 'FULL_BODY' THEN 13 END)::smallint;
ALTER TABLE exercise_equipment ALTER COLUMN equipment TYPE smallint USING (CASE equipment WHEN 'BARBELL' THEN 0 WHEN 'DUMBBELL' THEN 1 WHEN 'CABLE' THEN 2 WHEN 'SMITH' THEN 3 WHEN 'MACHINE' THEN 4 WHEN 'BODYWEIGHT' THEN 5 WHEN 'KETTLEBELL' THEN 6 WHEN 'BAND' THEN 7 WHEN 'BENCH' THEN 8 WHEN 'PULL_UP_BAR' THEN 9 WHEN 'PARALLETTES' THEN 10 WHEN 'RINGS' THEN 11 WHEN 'SUSPENSION' THEN 12 WHEN 'MEDICINE_BALL' THEN 13 WHEN 'STABILITY_BALL' THEN 14 WHEN 'AB_WHEEL' THEN 15 WHEN 'FOAM_ROLLER' THEN 16 WHEN 'BOX' THEN 17 WHEN 'CARDIO_MACHINE' THEN 18 WHEN 'ROPE' THEN 19 WHEN 'LANDMINE' THEN 20 WHEN 'TRAP_BAR' THEN 21 WHEN 'PLATE' THEN 22 END)::smallint;

ALTER TABLE app_user ALTER COLUMN role SET DEFAULT 0, ALTER COLUMN status SET DEFAULT 0, ALTER COLUMN onboarding_step SET DEFAULT 0;
ALTER TABLE app_user ADD CONSTRAINT app_user_role_code_check CHECK (role BETWEEN 0 AND 1);
ALTER TABLE app_user ADD CONSTRAINT app_user_status_code_check CHECK (status BETWEEN 0 AND 1);
ALTER TABLE app_user ADD CONSTRAINT app_user_onboarding_step_code_check CHECK (onboarding_step BETWEEN 0 AND 2);
ALTER TABLE user_profile ADD CONSTRAINT user_profile_gender_code_check CHECK (gender BETWEEN 0 AND 2);
ALTER TABLE user_status_change ADD CONSTRAINT user_status_change_previous_status_code_check CHECK (previous_status BETWEEN 0 AND 1);
ALTER TABLE user_status_change ADD CONSTRAINT user_status_change_status_code_check CHECK (status BETWEEN 0 AND 1);
ALTER TABLE oauth_flow ADD CONSTRAINT oauth_flow_purpose_code_check CHECK (purpose BETWEEN 0 AND 2);
ALTER TABLE oauth_flow ADD CONSTRAINT oauth_flow_stage_code_check CHECK (stage BETWEEN 0 AND 2);
ALTER TABLE membership_subscription ADD CONSTRAINT membership_subscription_tier_code_check CHECK (tier BETWEEN 1 AND 2);
ALTER TABLE exercise ADD CONSTRAINT exercise_origin_code_check CHECK (origin BETWEEN 0 AND 1);
ALTER TABLE exercise ADD CONSTRAINT exercise_status_code_check CHECK (status BETWEEN 0 AND 2);
ALTER TABLE exercise ADD CONSTRAINT exercise_category_code_check CHECK (category BETWEEN 0 AND 4);
ALTER TABLE exercise ADD CONSTRAINT exercise_record_type_code_check CHECK (record_type BETWEEN 0 AND 5);
ALTER TABLE exercise_muscle ADD CONSTRAINT exercise_muscle_muscle_code_check CHECK (muscle BETWEEN 0 AND 13);
ALTER TABLE exercise_equipment ADD CONSTRAINT exercise_equipment_equipment_code_check CHECK (equipment BETWEEN 0 AND 22);
ALTER TABLE user_status_change ADD CONSTRAINT user_status_change_distinct_check CHECK (previous_status <> status);
ALTER TABLE oauth_flow ADD CONSTRAINT oauth_flow_purpose_actor_check CHECK (purpose = 0 OR initiator_user_id IS NOT NULL),
    ADD CONSTRAINT oauth_flow_stage_identity_check CHECK (stage <> 2 OR (subject IS NOT NULL AND display_name IS NOT NULL));
ALTER TABLE exercise ADD CONSTRAINT exercise_origin_owner_check CHECK ((origin = 0 AND owner_id IS NULL) OR (origin = 1 AND owner_id IS NOT NULL AND status <> 0));
CREATE INDEX exercise_public_idx ON exercise(status, normalized_name, id) WHERE origin = 0;
