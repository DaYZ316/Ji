-- 「迹」V40 双案例仿真数据：demo_lin / demo_su，统一密码 Demo123456!
-- 执行：psql -v ON_ERROR_STOP=1 -f scripts/database/seed-demo-data.sql，或整文件粘贴到 Supabase SQL Editor。
-- 默认本地 public；云端执行前仅将下一行 public 改为 ji。
SET search_path TO public;

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DROP TABLE IF EXISTS pg_temp.ji_old_users;
DROP TABLE IF EXISTS pg_temp.ji_ctx;
DROP TABLE IF EXISTS pg_temp.ji_recipe;
DROP TABLE IF EXISTS pg_temp.ji_template_recipe;

CREATE TEMP TABLE ji_old_users (id uuid PRIMARY KEY) ON COMMIT DROP;
CREATE TEMP TABLE ji_ctx (key text PRIMARY KEY, id uuid NOT NULL) ON COMMIT DROP;
CREATE TEMP TABLE ji_template_recipe (
    template_id uuid NOT NULL,
    recipe_id integer NOT NULL,
    position integer NOT NULL,
    PRIMARY KEY (template_id, recipe_id)
) ON COMMIT DROP;

INSERT INTO ji_old_users
SELECT id FROM app_user WHERE normalized_username IN ('demo_lin', 'demo_su');

-- 仅清理两个案例账号；按外键依赖逆序删除，不触碰官方动作库。
DELETE FROM ai_notification n USING ji_old_users u WHERE n.user_id = u.id;
DELETE FROM ai_memory m USING ji_old_users u WHERE m.user_id = u.id;
DELETE FROM ai_task_entry e USING ji_old_users u WHERE e.user_id = u.id;
DELETE FROM ai_task t USING ji_old_users u WHERE t.user_id = u.id;
DELETE FROM ai_agent_preference p USING ji_old_users u WHERE p.user_id = u.id;
DELETE FROM meal_entry_item i
USING meal_entry m, ji_old_users u
WHERE i.meal_entry_id = m.id AND m.user_id = u.id;
DELETE FROM meal_entry m USING ji_old_users u WHERE m.user_id = u.id;
DELETE FROM personal_meal_template_item i
USING personal_meal_template t, ji_old_users u
WHERE i.template_id = t.id AND t.user_id = u.id;
DELETE FROM personal_meal_template t USING ji_old_users u WHERE t.user_id = u.id;
DELETE FROM body_weight_entry b USING ji_old_users u WHERE b.user_id = u.id;
DELETE FROM workout_rest r
USING workout w, ji_old_users u
WHERE r.workout_id = w.id AND w.user_id = u.id;
DELETE FROM workout_pause p
USING workout w, ji_old_users u
WHERE p.workout_id = w.id AND w.user_id = u.id;
DELETE FROM workout_set s
USING workout_exercise e, workout w, ji_old_users u
WHERE s.workout_exercise_id = e.id AND e.workout_id = w.id AND w.user_id = u.id;
DELETE FROM workout_exercise e
USING workout w, ji_old_users u
WHERE e.workout_id = w.id AND w.user_id = u.id;
DELETE FROM workout w USING ji_old_users u WHERE w.user_id = u.id;
DELETE FROM training_weekly_schedule_day d
USING training_weekly_schedule s, ji_old_users u
WHERE d.schedule_id = s.id AND s.user_id = u.id;
DELETE FROM training_weekly_schedule s USING ji_old_users u WHERE s.user_id = u.id;
DELETE FROM training_plan_set s
USING training_plan_exercise e, training_plan p, ji_old_users u
WHERE s.plan_exercise_id = e.id AND e.plan_id = p.id AND p.user_id = u.id;
DELETE FROM training_plan_exercise e
USING training_plan p, ji_old_users u
WHERE e.plan_id = p.id AND p.user_id = u.id;
DELETE FROM training_plan p USING ji_old_users u WHERE p.user_id = u.id;
DELETE FROM exercise_favorite f USING ji_old_users u WHERE f.user_id = u.id;
DELETE FROM personal_exercise_alias a
USING personal_exercise e, ji_old_users u
WHERE a.exercise_id = e.id AND e.owner_id = u.id;
DELETE FROM personal_exercise_equipment q
USING personal_exercise e, ji_old_users u
WHERE q.exercise_id = e.id AND e.owner_id = u.id;
DELETE FROM personal_exercise_muscle m
USING personal_exercise e, ji_old_users u
WHERE m.exercise_id = e.id AND e.owner_id = u.id;
DELETE FROM personal_exercise e USING ji_old_users u WHERE e.owner_id = u.id;
DELETE FROM exercise_identity e USING ji_old_users u
WHERE e.owner_id = u.id AND e.origin = 1;
DELETE FROM nutrition_profile n USING ji_old_users u WHERE n.user_id = u.id;
DELETE FROM membership_subscription m USING ji_old_users u WHERE m.user_id = u.id;
DELETE FROM user_profile p USING ji_old_users u WHERE p.user_id = u.id;
DELETE FROM app_user a USING ji_old_users u WHERE a.id = u.id;

CREATE OR REPLACE FUNCTION pg_temp.ji_ts(
    p_date date,
    p_hour integer,
    p_minute integer,
    p_second integer DEFAULT 0
) RETURNS timestamptz
LANGUAGE sql STABLE AS $$
    SELECT least(
        (p_date::timestamp + make_interval(hours => p_hour, mins => p_minute, secs => p_second))
            AT TIME ZONE 'Asia/Shanghai',
        now()
    );
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_enum(p_kind text, p_value integer)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN p_kind = 'origin' AND p_value = 0 THEN 'SYSTEM'
        WHEN p_kind = 'origin' AND p_value = 1 THEN 'CUSTOM'
        WHEN p_kind = 'status' AND p_value = 0 THEN 'DRAFT'
        WHEN p_kind = 'status' AND p_value = 1 THEN 'ACTIVE'
        WHEN p_kind = 'status' AND p_value = 2 THEN 'ARCHIVED'
        WHEN p_kind = 'category' AND p_value = 0 THEN 'STRENGTH'
        WHEN p_kind = 'category' AND p_value = 1 THEN 'CARDIO'
        WHEN p_kind = 'category' AND p_value = 2 THEN 'WARMUP'
        WHEN p_kind = 'category' AND p_value = 3 THEN 'MOBILITY'
        WHEN p_kind = 'category' AND p_value = 4 THEN 'STRETCHING'
        WHEN p_kind = 'recordType' AND p_value = 0 THEN 'WEIGHT_REPS'
        WHEN p_kind = 'recordType' AND p_value = 1 THEN 'BODYWEIGHT_REPS'
        WHEN p_kind = 'recordType' AND p_value = 2 THEN 'ASSISTED_REPS'
        WHEN p_kind = 'recordType' AND p_value = 3 THEN 'DURATION'
        WHEN p_kind = 'recordType' AND p_value = 4 THEN 'WEIGHT_DURATION'
        WHEN p_kind = 'recordType' AND p_value = 5 THEN 'DISTANCE_DURATION'
        WHEN p_kind = 'muscle' AND p_value = 0 THEN 'CHEST'
        WHEN p_kind = 'muscle' AND p_value = 1 THEN 'BACK'
        WHEN p_kind = 'muscle' AND p_value = 2 THEN 'SHOULDERS'
        WHEN p_kind = 'muscle' AND p_value = 3 THEN 'BICEPS'
        WHEN p_kind = 'muscle' AND p_value = 4 THEN 'TRICEPS'
        WHEN p_kind = 'muscle' AND p_value = 5 THEN 'FOREARMS'
        WHEN p_kind = 'muscle' AND p_value = 6 THEN 'GLUTES'
        WHEN p_kind = 'muscle' AND p_value = 7 THEN 'QUADRICEPS'
        WHEN p_kind = 'muscle' AND p_value = 8 THEN 'HAMSTRINGS'
        WHEN p_kind = 'muscle' AND p_value = 9 THEN 'CALVES'
        WHEN p_kind = 'muscle' AND p_value = 10 THEN 'CORE'
        WHEN p_kind = 'muscle' AND p_value = 11 THEN 'ADDUCTORS'
        WHEN p_kind = 'muscle' AND p_value = 12 THEN 'ABDUCTORS'
        WHEN p_kind = 'muscle' AND p_value = 13 THEN 'FULL_BODY'
        WHEN p_kind = 'muscle' AND p_value = 14 THEN 'NECK'
        WHEN p_kind = 'equipment' AND p_value = 0 THEN 'BARBELL'
        WHEN p_kind = 'equipment' AND p_value = 1 THEN 'DUMBBELL'
        WHEN p_kind = 'equipment' AND p_value = 2 THEN 'CABLE'
        WHEN p_kind = 'equipment' AND p_value = 3 THEN 'SMITH'
        WHEN p_kind = 'equipment' AND p_value = 4 THEN 'MACHINE'
        WHEN p_kind = 'equipment' AND p_value = 5 THEN 'BODYWEIGHT'
        WHEN p_kind = 'equipment' AND p_value = 6 THEN 'KETTLEBELL'
        WHEN p_kind = 'equipment' AND p_value = 7 THEN 'BAND'
        WHEN p_kind = 'equipment' AND p_value = 8 THEN 'BENCH'
        WHEN p_kind = 'equipment' AND p_value = 9 THEN 'PULL_UP_BAR'
        WHEN p_kind = 'equipment' AND p_value = 10 THEN 'PARALLETTES'
        WHEN p_kind = 'equipment' AND p_value = 11 THEN 'RINGS'
        WHEN p_kind = 'equipment' AND p_value = 12 THEN 'SUSPENSION'
        WHEN p_kind = 'equipment' AND p_value = 13 THEN 'MEDICINE_BALL'
        WHEN p_kind = 'equipment' AND p_value = 14 THEN 'STABILITY_BALL'
        WHEN p_kind = 'equipment' AND p_value = 15 THEN 'AB_WHEEL'
        WHEN p_kind = 'equipment' AND p_value = 16 THEN 'FOAM_ROLLER'
        WHEN p_kind = 'equipment' AND p_value = 17 THEN 'BOX'
        WHEN p_kind = 'equipment' AND p_value = 18 THEN 'CARDIO_MACHINE'
        WHEN p_kind = 'equipment' AND p_value = 19 THEN 'ROPE'
        WHEN p_kind = 'equipment' AND p_value = 20 THEN 'LANDMINE'
        WHEN p_kind = 'equipment' AND p_value = 21 THEN 'TRAP_BAR'
        WHEN p_kind = 'equipment' AND p_value = 22 THEN 'PLATE'
        WHEN p_kind = 'equipment' AND p_value = 23 THEN 'EZ_BAR'
        WHEN p_kind = 'equipment' AND p_value = 24 THEN 'OTHER'
        WHEN p_kind = 'equipment' AND p_value = 25 THEN 'UNKNOWN'
        ELSE NULL
    END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_exercise_id(
    p_source_id text,
    p_expected_record_type integer DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_id uuid;
    v_record_type smallint;
BEGIN
    SELECT e.id, e.record_type INTO v_id, v_record_type
    FROM exercise e
    JOIN exercise_source es ON es.exercise_id = e.id
    WHERE es.source_id = p_source_id
    LIMIT 1;

    IF v_id IS NULL THEN
        RAISE EXCEPTION '缺少官方动作 source_id=%', p_source_id;
    END IF;
    IF p_expected_record_type IS NOT NULL AND v_record_type <> p_expected_record_type THEN
        RAISE EXCEPTION '动作 % 的 record_type=%，预期=%', p_source_id, v_record_type, p_expected_record_type;
    END IF;
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_record_type(p_exercise_id uuid)
RETURNS smallint LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_value smallint;
BEGIN
    SELECT record_type INTO v_value FROM exercise WHERE id = p_exercise_id;
    IF v_value IS NULL THEN
        SELECT record_type INTO v_value FROM personal_exercise WHERE id = p_exercise_id;
    END IF;
    IF v_value IS NULL THEN
        RAISE EXCEPTION '动作 % 不存在', p_exercise_id;
    END IF;
    RETURN v_value;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_exercise_name(p_exercise_id uuid)
RETURNS text LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_value text;
BEGIN
    SELECT name INTO v_value FROM exercise WHERE id = p_exercise_id;
    IF v_value IS NULL THEN
        SELECT name INTO v_value FROM personal_exercise WHERE id = p_exercise_id;
    END IF;
    IF v_value IS NULL THEN
        RAISE EXCEPTION '动作 % 不存在', p_exercise_id;
    END IF;
    RETURN v_value;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.build_exercise_snapshot(p_exercise_id uuid)
RETURNS text LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_snapshot text;
BEGIN
    SELECT jsonb_build_object(
        'id', e.id,
        'name', e.name,
        'englishName', e.english_name,
        'origin', pg_temp.ji_enum('origin', e.origin),
        'status', pg_temp.ji_enum('status', e.status),
        'aliases', COALESCE((
            SELECT jsonb_agg(a.name) FROM exercise_alias a WHERE a.exercise_id = e.id
        ), '[]'::jsonb),
        'primaryMuscles', COALESCE((
            SELECT jsonb_agg(pg_temp.ji_enum('muscle', m.muscle))
            FROM exercise_muscle m WHERE m.exercise_id = e.id AND m.is_primary
        ), '[]'::jsonb),
        'secondaryMuscles', COALESCE((
            SELECT jsonb_agg(pg_temp.ji_enum('muscle', m.muscle))
            FROM exercise_muscle m WHERE m.exercise_id = e.id AND NOT m.is_primary
        ), '[]'::jsonb),
        'equipment', COALESCE((
            SELECT jsonb_agg(pg_temp.ji_enum('equipment', q.equipment))
            FROM exercise_equipment q WHERE q.exercise_id = e.id
        ), '[]'::jsonb),
        'category', pg_temp.ji_enum('category', e.category),
        'recordType', pg_temp.ji_enum('recordType', e.record_type),
        'instructions', e.instructions,
        'tips', e.tips,
        'mistakes', e.mistakes,
        'favorite', false,
        'credit', jsonb_build_object(
            'sourceName', e.source_name, 'sourceUrl', e.source_url,
            'author', e.author, 'license', e.license,
            'licenseUrl', e.license_url, 'changes', e.changes
        ),
        'media', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'path', m.path, 'caption', m.caption,
                'credit', jsonb_build_object(
                    'sourceName', m.source_name, 'sourceUrl', m.source_url,
                    'author', m.author, 'license', m.license,
                    'licenseUrl', m.license_url, 'changes', m.changes
                )
            )) FROM exercise_media m WHERE m.exercise_id = e.id
        ), '[]'::jsonb),
        'updatedAt', to_char(e.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'source', COALESCE(es.source, 'ji'),
        'sourceId', es.source_id,
        'difficulty', CASE es.difficulty
            WHEN 0 THEN 'BEGINNER'
            WHEN 1 THEN 'INTERMEDIATE'
            WHEN 2 THEN 'EXPERT'
            ELSE NULL
        END,
        'translations', COALESCE((
            SELECT jsonb_object_agg(t.locale, jsonb_build_object(
                'name', t.name, 'instructions', t.instructions,
                'tips', t.tips, 'mistakes', t.mistakes
            )) FROM exercise_translation t WHERE t.exercise_id = e.id
        ), '{}'::jsonb),
        'sourceCredit', CASE WHEN es.source IS NULL THEN NULL ELSE jsonb_build_object(
            'sourceName', es.source,
            'sourceUrl', 'https://github.com/yuhonas/free-exercise-db/tree/' || es.revision,
            'author', 'free-exercise-db contributors / wrkout',
            'license', 'Unlicense',
            'licenseUrl', 'https://unlicense.org/',
            'changes', 'Imported text; normalized classifications; see separate media credits'
        ) END,
        'provenance', NULL
    )::text INTO v_snapshot
    FROM exercise e
    LEFT JOIN LATERAL (
        SELECT s.source, s.source_id, s.revision, s.difficulty
        FROM exercise_source s
        WHERE s.exercise_id = e.id
        LIMIT 1
    ) es ON true
    WHERE e.id = p_exercise_id;

    IF v_snapshot IS NOT NULL THEN
        RETURN v_snapshot;
    END IF;

    SELECT jsonb_build_object(
        'id', p.id,
        'name', p.name,
        'englishName', p.english_name,
        'origin', 'CUSTOM',
        'status', pg_temp.ji_enum('status', p.status),
        'aliases', COALESCE((
            SELECT jsonb_agg(a.name) FROM personal_exercise_alias a WHERE a.exercise_id = p.id
        ), '[]'::jsonb),
        'primaryMuscles', COALESCE((
            SELECT jsonb_agg(pg_temp.ji_enum('muscle', m.muscle))
            FROM personal_exercise_muscle m WHERE m.exercise_id = p.id AND m.is_primary
        ), '[]'::jsonb),
        'secondaryMuscles', COALESCE((
            SELECT jsonb_agg(pg_temp.ji_enum('muscle', m.muscle))
            FROM personal_exercise_muscle m WHERE m.exercise_id = p.id AND NOT m.is_primary
        ), '[]'::jsonb),
        'equipment', COALESCE((
            SELECT jsonb_agg(pg_temp.ji_enum('equipment', q.equipment))
            FROM personal_exercise_equipment q WHERE q.exercise_id = p.id
        ), '[]'::jsonb),
        'category', pg_temp.ji_enum('category', p.category),
        'recordType', pg_temp.ji_enum('recordType', p.record_type),
        'instructions', p.instructions,
        'tips', p.tips,
        'mistakes', p.mistakes,
        'favorite', false,
        'credit', jsonb_build_object(
            'sourceName', p.source_name, 'sourceUrl', p.source_url,
            'author', p.author, 'license', p.license,
            'licenseUrl', p.license_url, 'changes', p.changes
        ),
        'media', '[]'::jsonb,
        'updatedAt', to_char(p.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'source', COALESCE(es.source, 'ji'),
        'sourceId', es.source_id,
        'difficulty', CASE es.difficulty
            WHEN 0 THEN 'BEGINNER'
            WHEN 1 THEN 'INTERMEDIATE'
            WHEN 2 THEN 'EXPERT'
            ELSE NULL
        END,
        'translations', jsonb_build_object(
            'zh-CN', jsonb_build_object(
                'name', p.name, 'instructions', p.instructions,
                'tips', p.tips, 'mistakes', p.mistakes
            ),
            'en', jsonb_build_object(
                'name', p.english_name, 'instructions', p.instructions,
                'tips', p.tips, 'mistakes', p.mistakes
            )
        ),
        'sourceCredit', CASE WHEN es.source IS NULL THEN NULL ELSE jsonb_build_object(
            'sourceName', es.source,
            'sourceUrl', 'https://github.com/yuhonas/free-exercise-db/tree/' || es.revision,
            'author', 'free-exercise-db contributors / wrkout',
            'license', 'Unlicense',
            'licenseUrl', 'https://unlicense.org/',
            'changes', 'Imported text; normalized classifications; see separate media credits'
        ) END,
        'provenance', CASE WHEN p.copied_from_id IS NOT NULL THEN jsonb_build_object(
            'copiedFromId', p.copied_from_id,
            'officialSourceId', p.official_source_id,
            'copiedFromName', p.copied_from_name
        ) ELSE NULL END
    )::text INTO v_snapshot
    FROM personal_exercise p
    LEFT JOIN LATERAL (
        SELECT s.source, s.source_id, s.revision, s.difficulty
        FROM exercise_source s
        WHERE s.exercise_id = p.copied_from_id
        LIMIT 1
    ) es ON true
    WHERE p.id = p_exercise_id;

    IF v_snapshot IS NULL THEN
        RAISE EXCEPTION '无法为动作 % 构建快照', p_exercise_id;
    END IF;
    RETURN v_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_sets_wr(
    p_weight numeric,
    p_reps integer,
    p_sets integer,
    p_rpe numeric,
    p_with_warmup boolean DEFAULT true
) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    v_result jsonb := '[]'::jsonb;
    v_i integer;
BEGIN
    IF p_with_warmup THEN
        v_result := v_result || jsonb_build_array(
            jsonb_build_object('reps', 10, 'weight', round((p_weight * 0.42) / 2.5) * 2.5,
                'durationSeconds', NULL, 'distanceMeters', NULL, 'setType', 1, 'rpe', NULL),
            jsonb_build_object('reps', 6, 'weight', round((p_weight * 0.64) / 2.5) * 2.5,
                'durationSeconds', NULL, 'distanceMeters', NULL, 'setType', 1, 'rpe', NULL)
        );
    END IF;
    FOR v_i IN 1..p_sets LOOP
        v_result := v_result || jsonb_build_array(jsonb_build_object(
            'reps', p_reps, 'weight', p_weight, 'durationSeconds', NULL,
            'distanceMeters', NULL, 'setType', 0, 'rpe', p_rpe
        ));
    END LOOP;
    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_sets_bw(
    p_reps integer, p_sets integer, p_rpe numeric
) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    v_result jsonb := '[]'::jsonb;
    v_i integer;
BEGIN
    FOR v_i IN 1..p_sets LOOP
        v_result := v_result || jsonb_build_array(jsonb_build_object(
            'reps', p_reps, 'weight', NULL, 'durationSeconds', NULL,
            'distanceMeters', NULL, 'setType', 0, 'rpe', p_rpe
        ));
    END LOOP;
    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_sets_duration(
    p_seconds numeric, p_sets integer, p_rpe numeric
) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    v_result jsonb := '[]'::jsonb;
    v_i integer;
BEGIN
    FOR v_i IN 1..p_sets LOOP
        v_result := v_result || jsonb_build_array(jsonb_build_object(
            'reps', NULL, 'weight', NULL, 'durationSeconds', p_seconds,
            'distanceMeters', NULL, 'setType', 0, 'rpe', p_rpe
        ));
    END LOOP;
    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_sets_cardio(
    p_meters numeric, p_seconds numeric
) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
    SELECT jsonb_build_array(jsonb_build_object(
        'reps', NULL, 'weight', NULL, 'durationSeconds', p_seconds,
        'distanceMeters', p_meters, 'setType', 0, 'rpe', 7.5
    ));
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_add_plan_exercise(
    p_plan_id uuid,
    p_exercise_id uuid,
    p_position integer,
    p_rest_seconds integer,
    p_notes text,
    p_sets jsonb
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
    v_id uuid := gen_random_uuid();
BEGIN
    INSERT INTO training_plan_exercise (
        id, plan_id, exercise_id, position, name, record_type,
        snapshot, rest_seconds, notes
    ) VALUES (
        v_id, p_plan_id, p_exercise_id, p_position,
        pg_temp.ji_exercise_name(p_exercise_id),
        pg_temp.ji_record_type(p_exercise_id),
        pg_temp.build_exercise_snapshot(p_exercise_id),
        p_rest_seconds, p_notes
    );

    INSERT INTO training_plan_set (
        id, plan_exercise_id, position, reps, weight,
        duration_seconds, distance_meters, rest_seconds, set_type, rpe
    )
    SELECT gen_random_uuid(), v_id, u.ord - 1,
        (u.value->>'reps')::numeric,
        (u.value->>'weight')::numeric,
        (u.value->>'durationSeconds')::numeric,
        (u.value->>'distanceMeters')::numeric,
        p_rest_seconds,
        (u.value->>'setType')::smallint,
        (u.value->>'rpe')::numeric
    FROM jsonb_array_elements(p_sets) WITH ORDINALITY u(value, ord);
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_create_personal(
    p_owner_id uuid,
    p_name text,
    p_english_name text,
    p_category integer,
    p_record_type integer,
    p_instructions text,
    p_tips text,
    p_mistakes text,
    p_primary_muscle integer,
    p_equipment integer,
    p_copied_source_id text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
    v_id uuid := gen_random_uuid();
    v_copied_id uuid;
    v_copied_name text;
    v_today date := (now() AT TIME ZONE 'Asia/Shanghai')::date;
BEGIN
    IF p_copied_source_id IS NOT NULL THEN
        v_copied_id := pg_temp.ji_exercise_id(p_copied_source_id);
        SELECT name INTO v_copied_name FROM exercise WHERE id = v_copied_id;
    END IF;

    INSERT INTO exercise_identity (id, origin, owner_id) VALUES (v_id, 1, p_owner_id);
    INSERT INTO personal_exercise (
        id, name, english_name, normalized_name, normalized_english_name,
        origin, owner_id, status, category, record_type,
        instructions, tips, mistakes, source_name, source_url, author,
        license, license_url, changes, created_at, updated_at,
        copied_from_id, official_source_id, copied_from_name
    )
    SELECT
        v_id, p_name, p_english_name, lower(btrim(p_name)), lower(btrim(p_english_name)),
        1, p_owner_id, 1, p_category, p_record_type,
        p_instructions, p_tips, p_mistakes,
        COALESCE(e.source_name, ''), COALESCE(e.source_url, ''), COALESCE(e.author, ''),
        COALESCE(e.license, ''), COALESCE(e.license_url, ''),
        CASE WHEN v_copied_id IS NULL THEN '' ELSE '基于官方动作调整动作节奏与提示' END,
        pg_temp.ji_ts(v_today - 54, 9, 20), pg_temp.ji_ts(v_today - 12, 21, 10),
        v_copied_id, v_copied_id, v_copied_name
    FROM (SELECT 1) seed
    LEFT JOIN exercise e ON e.id = v_copied_id;
    INSERT INTO personal_exercise_muscle (id, exercise_id, muscle, is_primary)
    VALUES (gen_random_uuid(), v_id, p_primary_muscle, true);
    INSERT INTO personal_exercise_equipment (id, exercise_id, equipment)
    VALUES (gen_random_uuid(), v_id, p_equipment);
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_favorite(p_user_id uuid, p_exercise_id uuid)
RETURNS void LANGUAGE sql AS $$
    INSERT INTO exercise_favorite (id, user_id, exercise_id, created_at)
    VALUES (gen_random_uuid(), p_user_id, p_exercise_id, now());
$$;

DO $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Shanghai')::date;
    v_lin uuid := gen_random_uuid();
    v_su uuid := gen_random_uuid();
    v_plan uuid;
    v_exercise uuid;
    v_password text := '{pbkdf2-v5_8}eebb16726af1df3a8ba713f50dc94feefe054ffae4d2b9ed080789d3fc893da41567be8f27af792b4e2650a091759769';
BEGIN
    INSERT INTO ji_ctx(key, id) VALUES ('lin_user', v_lin), ('su_user', v_su);

    INSERT INTO app_user (
        id, username, normalized_username, password_hash, created_at,
        failed_attempts, locked_until, role, nickname, status, avatar_url,
        onboarding_step, locale
    ) VALUES
        (v_lin, 'demo_lin', 'demo_lin', v_password, pg_temp.ji_ts(v_today - 65, 8, 30),
         0, NULL, 0, '林致远', 0, NULL, 2, 'zh-CN'),
        (v_su, 'demo_su', 'demo_su', v_password, pg_temp.ji_ts(v_today - 65, 9, 5),
         0, NULL, 0, '苏晚晴', 0, NULL, 2, 'zh-CN');

    INSERT INTO user_profile (
        user_id, gender, birth_date, height_cm, weight_kg, updated_at, email,
        training_goal, training_experience, training_location, training_limitations
    ) VALUES
        (v_lin, 0, DATE '1998-05-14', 178.0, 72.0, pg_temp.ji_ts(v_today - 60, 8, 0),
         'lin.zhiyuan@example.com',
         '干净增肌，60天内卧推突破90kg、深蹲稳定115kg，改善上背厚度',
         2, '商业健身房（自由重量区与龙门架齐全）',
         '左肩前束偶有轻微弹响，卧推与推举前必须完成2组递进热身，避免颈后推举'),
        (v_su, 1, DATE '2000-09-22', 164.0, 58.6, pg_temp.ji_ts(v_today - 60, 8, 10),
         'su.wanqing@example.com',
         '稳步减脂至54kg左右，提升臀腿线条与核心稳定性，保持高精力不节食',
         1, '工作日下班去公司附近健身房，周末偶尔居家垫上核心与拉伸',
         '右膝下蹲过深时偶有酸胀，深蹲控制至大腿平行并注重臀部发力激活');

    INSERT INTO membership_subscription (
        id, user_id, tier, starts_at, expires_at, revoked_at,
        created_at, reason, revocation_reason
    ) VALUES
        (gen_random_uuid(), v_lin, 2, pg_temp.ji_ts(v_today - 65, 10, 0),
         pg_temp.ji_ts(v_today + 300, 23, 59), NULL, pg_temp.ji_ts(v_today - 65, 10, 0),
         '案例账号体验尊享会员', NULL),
        (gen_random_uuid(), v_su, 1, pg_temp.ji_ts(v_today - 65, 10, 20),
         pg_temp.ji_ts(v_today + 180, 23, 59), NULL, pg_temp.ji_ts(v_today - 65, 10, 20),
         '案例账号体验会员', NULL);

    INSERT INTO nutrition_profile (
        user_id, goal, target_calories_kcal, target_protein_g,
        target_carbs_g, target_fat_g, training_day_bonus_enabled,
        version, created_at, updated_at
    ) VALUES
        (v_lin, 2, 2780, 158.0, 368.0, 75.0, true, 3,
         pg_temp.ji_ts(v_today - 60, 8, 20), pg_temp.ji_ts(v_today - 7, 22, 0)),
        (v_su, 0, 1520, 112.0, 156.0, 48.0, true, 2,
         pg_temp.ji_ts(v_today - 60, 8, 25), pg_temp.ji_ts(v_today - 9, 21, 30));

    INSERT INTO ji_ctx(key, id) VALUES
        ('lin_band_external_rotation', pg_temp.ji_create_personal(
            v_lin, '左肩预热弹力带外旋', 'Band External Rotation Warm-up', 2, 3,
            '大臂贴近身体，肘屈90度，缓慢向外旋转前臂，每侧完成规定时长。',
            '保持肩胛后缩下沉，动作末端停留1秒，左肩出现疼痛即停止。',
            '不要耸肩或用躯干旋转借力，不要使用过大的阻力。',
            2, 7, NULL)),
        ('lin_paused_bench', pg_temp.ji_create_personal(
            v_lin, '暂停杠铃卧推', 'Paused Barbell Bench Press', 0, 0,
            '按标准卧推下放，杠铃轻触胸口后暂停1至2秒，再稳定推起。',
            '暂停时保持臀部贴凳和全身张力，优先保证轨迹稳定。',
            '避免杠铃在胸口弹震，也不要为了重量缩短暂停时间。',
            0, 0, 'Barbell_Bench_Press_-_Medium_Grip')),
        ('lin_dead_bug', pg_temp.ji_create_personal(
            v_lin, '核心死虫式', 'Dead Bug', 0, 1,
            '仰卧屈髋屈膝90度，对侧手脚缓慢伸展后回到起始位，左右交替计次。',
            '下背始终轻贴地面，呼气时伸展，动作越慢越稳定。',
            '不要腰部拱起，也不要追求手脚落地。',
            10, 5, NULL)),
        ('su_band_side_walk', pg_temp.ji_create_personal(
            v_su, '臀中肌弹力带侧走', 'Banded Lateral Walk', 2, 3,
            '弹力带置于膝上，屈髋微屈膝，向侧方小步移动并保持脚尖朝前。',
            '膝盖始终与脚尖同向，感受臀部外侧发力。',
            '不要膝盖内扣、身体上下起伏或迈步过大。',
            12, 7, NULL)),
        ('su_goblet_squat', pg_temp.ji_create_personal(
            v_su, '膝盖友好高脚杯深蹲', 'Knee-friendly Goblet Squat', 0, 0,
            '持哑铃于胸前，下蹲至大腿接近平行即停，再主动收紧臀部站起。',
            '先激活臀部，保持右膝与第二脚趾同向，深度以舒适为准。',
            '不要追求过深蹲幅，不要膝内扣或脚跟离地。',
            7, 1, 'Goblet_Squat')),
        ('su_dead_bug', pg_temp.ji_create_personal(
            v_su, '居家死虫式', 'Home Dead Bug', 0, 1,
            '仰卧保持骨盆后倾，对侧手脚交替伸展，每完成一侧记1次。',
            '配合缓慢呼吸，保持肋骨下沉和下背稳定。',
            '不要憋气或腰部离地，动作幅度宁小勿乱。',
            10, 5, NULL));

    v_exercise := pg_temp.ji_exercise_id('Barbell_Bench_Press_-_Medium_Grip', 0);
    INSERT INTO personal_exercise_muscle (id, exercise_id, muscle, is_primary)
    SELECT gen_random_uuid(), id, 4, false FROM ji_ctx WHERE key = 'lin_paused_bench';
    INSERT INTO personal_exercise_muscle (id, exercise_id, muscle, is_primary)
    SELECT gen_random_uuid(), id, 6, false FROM ji_ctx WHERE key = 'su_goblet_squat';

    -- 林致远：推日。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('lin_plan_0', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_lin, '推日｜卧推力量与上背稳定', '左肩先完成弹力带外旋；复合动作保留1至2次余力。', 4,
            pg_temp.ji_ts(v_today - 60, 9, 0), pg_temp.ji_ts(v_today - 3, 22, 0));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, (SELECT id FROM ji_ctx WHERE key='lin_band_external_rotation'), 0, 45,
        '左右各45秒，疼痛时立即停止。', pg_temp.ji_sets_duration(45, 2, 6.0));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Barbell_Bench_Press_-_Medium_Grip', 0), 1, 180,
        '两组递进热身，肩胛后缩，最后两组争取高质量完成。', pg_temp.ji_sets_wr(87.5, 6, 4, 8.5, true));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Incline_Dumbbell_Press', 0), 2, 120,
        '上斜凳约30度，避免肩部前顶。', pg_temp.ji_sets_wr(30, 10, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Standing_Military_Press', 0), 3, 120,
        '不做颈后推举，核心保持紧绷。', pg_temp.ji_sets_wr(45, 8, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Side_Lateral_Raise', 0), 4, 75,
        '控制离心，不借力甩动。', pg_temp.ji_sets_wr(12, 15, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Triceps_Pushdown', 0), 5, 75,
        '肘部固定，末端完整伸直。', pg_temp.ji_sets_wr(30, 12, 3, 8.5, false));

    -- 林致远：拉日。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('lin_plan_1', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_lin, '拉日｜硬拉与背部厚度', '硬拉当天减少额外弯腰搬重物，背部动作强调肩胛控制。', 3,
            pg_temp.ji_ts(v_today - 60, 9, 5), pg_temp.ji_ts(v_today - 5, 21, 40));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Barbell_Deadlift', 0), 0, 210,
        '每组重新建立张力，不追求触地反弹。', pg_temp.ji_sets_wr(135, 5, 3, 8.5, true));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Pullups', 1), 1, 120,
        '无法完成标准次数时提前结束，不做大幅摆动。', pg_temp.ji_sets_bw(8, 4, 8.5));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Bent_Over_Barbell_Row', 0), 2, 120,
        '躯干角度稳定，杠铃拉向下腹。', pg_temp.ji_sets_wr(70, 8, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Seated_Cable_Rows', 0), 3, 90,
        '终点挤压肩胛，避免身体后仰。', pg_temp.ji_sets_wr(65, 10, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Face_Pull', 0), 4, 75,
        '拉向眉眼高度，强化上背与后束。', pg_temp.ji_sets_wr(25, 15, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Barbell_Curl', 0), 5, 75,
        '手腕中立，避免腰部后仰借力。', pg_temp.ji_sets_wr(30, 10, 3, 8.5, false));

    -- 林致远：腿日。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('lin_plan_2', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_lin, '腿日｜深蹲与后链', '深蹲以稳定深度为先，最后一组不做力竭。', 4,
            pg_temp.ji_ts(v_today - 60, 9, 10), pg_temp.ji_ts(v_today - 4, 21, 50));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Barbell_Squat', 0), 0, 210,
        '热身充分，全程保持足底三点支撑。', pg_temp.ji_sets_wr(115, 5, 4, 8.5, true));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Romanian_Deadlift', 0), 1, 120,
        '髋部后移，感受腘绳肌拉伸。', pg_temp.ji_sets_wr(85, 8, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Leg_Press', 0), 2, 120,
        '控制下放，不锁死膝关节。', pg_temp.ji_sets_wr(180, 10, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Lying_Leg_Curls', 0), 3, 90,
        '顶端主动收缩，缓慢回放。', pg_temp.ji_sets_wr(50, 12, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Standing_Calf_Raises', 0), 4, 75,
        '底端拉伸，顶端停留1秒。', pg_temp.ji_sets_wr(80, 12, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Plank', 3), 5, 60,
        '骨盆后倾，保持正常呼吸。', pg_temp.ji_sets_duration(75, 3, 8.0));

    -- 林致远：上肢弱项与核心。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('lin_plan_3', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_lin, '上肢弱项与核心｜暂停卧推', '以上背厚度和躯干稳定为主，暂停卧推不冲极限。', 2,
            pg_temp.ji_ts(v_today - 60, 9, 15), pg_temp.ji_ts(v_today - 8, 20, 30));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, (SELECT id FROM ji_ctx WHERE key='lin_paused_bench'), 0, 150,
        '胸口暂停2秒，保留2次余力。', pg_temp.ji_sets_wr(75, 6, 3, 8.0, true));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('One-Arm_Dumbbell_Row', 0), 1, 100,
        '左右分别完成，避免躯干旋转。', pg_temp.ji_sets_wr(32.5, 10, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Dumbbell_Shoulder_Press', 0), 2, 100,
        '左肩无弹响范围完成，必要时降低重量。', pg_temp.ji_sets_wr(22.5, 10, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Seated_Bent-Over_Rear_Delt_Raise', 0), 3, 75,
        '胸贴近大腿，后束主动发力。', pg_temp.ji_sets_wr(10, 15, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Alternate_Hammer_Curl', 0), 4, 75,
        '左右交替，顶峰不甩腕。', pg_temp.ji_sets_wr(14, 12, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, (SELECT id FROM ji_ctx WHERE key='lin_dead_bug'), 5, 60,
        '每侧计1次，下背保持稳定。', pg_temp.ji_sets_bw(12, 3, 7.5));

    -- 苏晚晴：臀腿主导。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('su_plan_0', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_su, '臀腿主导｜臀推与髋后链', '右膝以舒适深度为准，先做臀部激活。', 3,
            pg_temp.ji_ts(v_today - 60, 10, 0), pg_temp.ji_ts(v_today - 3, 21, 20));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, (SELECT id FROM ji_ctx WHERE key='su_band_side_walk'), 0, 45,
        '左右方向各完成规定时长，保持膝盖外展。', pg_temp.ji_sets_duration(45, 2, 6.5));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Barbell_Hip_Thrust', 0), 1, 150,
        '顶端收紧臀部1秒，避免腰椎过伸。', pg_temp.ji_sets_wr(67.5, 10, 4, 8.5, true));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, (SELECT id FROM ji_ctx WHERE key='su_goblet_squat'), 2, 120,
        '大腿接近平行即停，右膝不内扣。', pg_temp.ji_sets_wr(20, 12, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Romanian_Deadlift', 0), 3, 120,
        '臀部后移，保持小腿接近垂直。', pg_temp.ji_sets_wr(47.5, 10, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Thigh_Abductor', 0), 4, 75,
        '控制回程，身体不要左右晃动。', pg_temp.ji_sets_wr(45, 15, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Single_Leg_Glute_Bridge', 1), 5, 60,
        '左右分别完成，骨盆保持水平。', pg_temp.ji_sets_bw(12, 3, 8.0));

    -- 苏晚晴：上肢塑形。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('su_plan_1', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_su, '上肢塑形｜推拉平衡', '不追求力竭，保持动作流畅和肩胛稳定。', 2,
            pg_temp.ji_ts(v_today - 60, 10, 5), pg_temp.ji_ts(v_today - 6, 20, 40));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Dumbbell_Bench_Press', 0), 0, 100,
        '使用平板凳，重量为每只哑铃。', pg_temp.ji_sets_wr(16, 12, 3, 8.0, true));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Wide-Grip_Lat_Pulldown', 0), 1, 90,
        '拉至上胸，避免颈后下拉。', pg_temp.ji_sets_wr(35, 12, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Seated_Cable_Rows', 0), 2, 90,
        '胸口保持打开，回程有控制。', pg_temp.ji_sets_wr(32.5, 12, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Dumbbell_Shoulder_Press', 0), 3, 90,
        '重量为每只哑铃，不塌腰。', pg_temp.ji_sets_wr(10, 12, 3, 8.0, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Side_Lateral_Raise', 0), 4, 60,
        '轻重量完成，肩膀保持下沉。', pg_temp.ji_sets_wr(6, 15, 3, 8.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Triceps_Pushdown', 0), 5, 60,
        '大臂固定，末端停顿。', pg_temp.ji_sets_wr(15, 12, 3, 8.5, false));

    -- 苏晚晴：全身代谢与三种有氧记录。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('su_plan_2', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_su, '全身代谢与有氧｜轻重量循环', '力量动作之间缩短走动，三种有氧以能说话的强度完成。', 2,
            pg_temp.ji_ts(v_today - 60, 10, 10), pg_temp.ji_ts(v_today - 7, 20, 20));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Goblet_Squat', 0), 0, 90,
        '控制深度，右膝不适时减少负重。', pg_temp.ji_sets_wr(18, 12, 3, 7.5, false));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Pushups', 1), 1, 75,
        '可采用上斜俯卧撑，保持躯干一线。', pg_temp.ji_sets_bw(12, 3, 8.0));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Running_Treadmill', 5), 2, 60,
        '轻松跑，坡度1%，记录距离与时长。', pg_temp.ji_sets_cardio(3000, 1200));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Elliptical_Trainer', 5), 3, 60,
        '中等阻力，保持均匀步频。', pg_temp.ji_sets_cardio(2800, 1080));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Bicycling_Stationary', 5), 4, 60,
        '坐姿稳定，避免阻力过大。', pg_temp.ji_sets_cardio(6000, 1200));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Plank', 3), 5, 60,
        '分段完成也可，优先保证骨盆位置。', pg_temp.ji_sets_duration(60, 3, 8.0));

    -- 苏晚晴：居家核心与臀部激活。
    v_plan := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('su_plan_3', v_plan);
    INSERT INTO training_plan (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (v_plan, v_su, '居家核心与臀部激活｜垫上训练', '在家铺瑜伽垫完成，动作慢而稳定，不追求出汗量。', 2,
            pg_temp.ji_ts(v_today - 60, 10, 15), pg_temp.ji_ts(v_today - 2, 20, 50));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, (SELECT id FROM ji_ctx WHERE key='su_dead_bug'), 0, 60,
        '每侧计1次，保持下背贴地。', pg_temp.ji_sets_bw(12, 3, 7.5));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Single_Leg_Glute_Bridge', 1), 1, 60,
        '左右各12至15次，顶端不拱腰。', pg_temp.ji_sets_bw(15, 3, 8.0));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Glute_Kickback', 1), 2, 60,
        '跪姿完成，骨盆不要旋转。', pg_temp.ji_sets_bw(15, 3, 8.0));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Hanging_Leg_Raise', 1), 3, 75,
        '在健身房完成；居家时改为仰卧交替举腿。', pg_temp.ji_sets_bw(10, 3, 8.0));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, pg_temp.ji_exercise_id('Plank', 3), 4, 60,
        '每组保持呼吸，不憋气。', pg_temp.ji_sets_duration(60, 4, 8.0));
    PERFORM pg_temp.ji_add_plan_exercise(v_plan, (SELECT id FROM ji_ctx WHERE key='su_band_side_walk'), 5, 45,
        '弹力带小步侧走，作为收尾激活。', pg_temp.ji_sets_duration(45, 2, 7.0));

    PERFORM pg_temp.ji_favorite(v_lin, pg_temp.ji_exercise_id('Barbell_Bench_Press_-_Medium_Grip', 0));
    PERFORM pg_temp.ji_favorite(v_lin, pg_temp.ji_exercise_id('Barbell_Squat', 0));
    PERFORM pg_temp.ji_favorite(v_lin, pg_temp.ji_exercise_id('Barbell_Deadlift', 0));
    PERFORM pg_temp.ji_favorite(v_lin, pg_temp.ji_exercise_id('Face_Pull', 0));
    PERFORM pg_temp.ji_favorite(v_lin, (SELECT id FROM ji_ctx WHERE key='lin_paused_bench'));
    PERFORM pg_temp.ji_favorite(v_su, pg_temp.ji_exercise_id('Barbell_Hip_Thrust', 0));
    PERFORM pg_temp.ji_favorite(v_su, pg_temp.ji_exercise_id('Romanian_Deadlift', 0));
    PERFORM pg_temp.ji_favorite(v_su, pg_temp.ji_exercise_id('Single_Leg_Glute_Bridge', 1));
    PERFORM pg_temp.ji_favorite(v_su, pg_temp.ji_exercise_id('Elliptical_Trainer', 5));
    PERFORM pg_temp.ji_favorite(v_su, (SELECT id FROM ji_ctx WHERE key='su_goblet_squat'));
END;
$$;

-- M4 周训练计划排期（V40）：每位演示用户 1 份激活周课表（周一至周日 7 天）。
CREATE OR REPLACE FUNCTION pg_temp.ji_add_schedule_day(
    p_schedule_id uuid,
    p_dow integer,
    p_day_type integer,
    p_plan_key text,
    p_label text,
    p_notes text
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    v_plan_id uuid := NULL;
BEGIN
    IF p_day_type = 0 AND p_plan_key IS NOT NULL THEN
        SELECT id INTO v_plan_id FROM ji_ctx WHERE key = p_plan_key;
        IF v_plan_id IS NULL THEN
            RAISE EXCEPTION '缺少周课表关联计划 plan_key=%', p_plan_key;
        END IF;
    END IF;
    INSERT INTO training_weekly_schedule_day (
        id, schedule_id, day_of_week, day_type, plan_id, label, notes
    ) VALUES (
        gen_random_uuid(), p_schedule_id, p_dow::smallint, p_day_type::smallint,
        v_plan_id, p_label, p_notes
    );
END;
$$;

DO $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Shanghai')::date;
    v_lin uuid := (SELECT id FROM ji_ctx WHERE key = 'lin_user');
    v_su uuid := (SELECT id FROM ji_ctx WHERE key = 'su_user');
    v_sched uuid;
BEGIN
    -- 林致远：增肌四分化周课表。
    v_sched := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('lin_schedule', v_sched);
    INSERT INTO training_weekly_schedule (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (
        v_sched, v_lin, '增肌四分化周课表',
        '推/拉/腿/上肢弱项四分化循环，穿插三个恢复日，兼顾工作节奏与左肩关节保护。',
        2, pg_temp.ji_ts(v_today - 30, 21, 0), pg_temp.ji_ts(v_today - 3, 22, 10)
    );
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 1, 0, 'lin_plan_0', '推日｜卧推力量', '左肩先做弹力带外旋热身，主项保留1至2次余力。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 2, 0, 'lin_plan_1', '拉日｜硬拉与背', '硬拉每组重新建立张力，减少下背代偿。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 3, 1, NULL, '主动恢复', '散步与肩髋灵活度拉伸，保证蛋白与碳水摄入。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 4, 0, 'lin_plan_2', '腿日｜深蹲后链', '深蹲以稳定深度为主，核心保持紧绷。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 5, 1, NULL, '休息日', '工作日晚间早点休息，为周末上肢弱项蓄力。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 6, 0, 'lin_plan_3', '上肢弱项与核心', '暂停卧推不冲极限，重点强化上背与核心稳定。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 7, 1, NULL, '整周恢复日', '回顾本周周均重与训练体感，准备下周推日。');

    -- 苏晚晴：减脂塑形四练周课表。
    v_sched := gen_random_uuid();
    INSERT INTO ji_ctx(key, id) VALUES ('su_schedule', v_sched);
    INSERT INTO training_weekly_schedule (id, user_id, name, notes, version, created_at, updated_at)
    VALUES (
        v_sched, v_su, '减脂塑形四练周课表',
        '工作日隔天晚间力量与代谢循环，周日居家垫上核心与臀部激活，兼顾右膝舒适度与可持续性。',
        2, pg_temp.ji_ts(v_today - 30, 21, 30), pg_temp.ji_ts(v_today - 2, 21, 0)
    );
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 1, 0, 'su_plan_0', '臀腿主导', '晚间健身房训练，先做弹力带侧走激活，右膝保持舒适深度。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 2, 1, NULL, '恢复日', '日常步数达标即可，不做额外补偿性有氧。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 3, 0, 'su_plan_1', '上肢塑形', '晚间推拉平衡，动作流畅不追求力竭。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 4, 1, NULL, '恢复日', '保持正常三餐与饮水，关注睡眠恢复。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 5, 0, 'su_plan_2', '全身代谢与有氧', '中等强度循环，控制组间走动时间。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 6, 1, NULL, '周末放松', '如外出聚餐正常享用，不节食补偿。');
    PERFORM pg_temp.ji_add_schedule_day(v_sched, 7, 0, 'su_plan_3', '居家核心与臀部', '早上或午后在家垫上完成，动作慢而稳定。');
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_generate_workouts(p_user_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Shanghai')::date;
    v_is_lin boolean := p_user_id = (SELECT id FROM ji_ctx WHERE key = 'lin_user');
    v_prefix text := CASE WHEN p_user_id = (SELECT id FROM ji_ctx WHERE key = 'lin_user') THEN 'lin' ELSE 'su' END;
    v_i integer;
    v_day date;
    v_planned boolean;
    v_session integer := 0;
    v_plan_index integer;
    v_plan_id uuid;
    v_plan_name text;
    v_status smallint;
    v_deload boolean;
    v_recent_pr boolean;
    v_progress numeric;
    v_workout_id uuid;
    v_started_at timestamptz;
    v_ended_at timestamptz;
    v_clock timestamptz;
    v_last_completed timestamptz;
    v_last_event timestamptz;
    v_pause_start timestamptz;
    v_pause_end timestamptz;
    v_notes text;
    v_pe record;
    v_ps record;
    v_we_id uuid;
    v_set_id uuid;
    v_last_exercise_position integer;
    v_last_set_position integer;
    v_first_work_position integer;
    v_set_status smallint;
    v_unfinished_used boolean;
    v_main integer;
    v_plan_weight numeric;
    v_plan_reps integer;
    v_work_weight numeric;
    v_work_reps integer;
    v_target_reps numeric;
    v_target_weight numeric;
    v_target_duration numeric;
    v_target_distance numeric;
    v_actual_reps numeric;
    v_actual_weight numeric;
    v_actual_duration numeric;
    v_actual_distance numeric;
    v_rpe numeric;
    v_set_started timestamptz;
    v_set_completed timestamptz;
    v_set_seconds integer;
    v_main_bench uuid;
    v_main_squat uuid;
    v_main_deadlift uuid;
    v_main_hip uuid;
    v_main_goblet uuid;
    v_main_rdl uuid;
BEGIN
    IF v_is_lin THEN
        v_main_bench := pg_temp.ji_exercise_id('Barbell_Bench_Press_-_Medium_Grip', 0);
        v_main_squat := pg_temp.ji_exercise_id('Barbell_Squat', 0);
        v_main_deadlift := pg_temp.ji_exercise_id('Barbell_Deadlift', 0);
    ELSE
        v_main_hip := pg_temp.ji_exercise_id('Barbell_Hip_Thrust', 0);
        v_main_goblet := pg_temp.ji_exercise_id('Goblet_Squat', 0);
        v_main_rdl := pg_temp.ji_exercise_id('Romanian_Deadlift', 0);
    END IF;

    FOR v_i IN 0..59 LOOP
        v_day := v_today - 59 + v_i;
        IF v_is_lin THEN
            v_planned := (v_i % 7 IN (0, 1, 3, 5)) OR (v_i % 14 = 4);
            IF v_i = 58 THEN
                v_planned := true;
            END IF;
        ELSE
            v_planned := v_i % 7 IN (0, 2, 4, 6);
        END IF;
        IF v_i = 59 THEN
            v_planned := false;
        END IF;
        IF NOT v_planned THEN
            CONTINUE;
        END IF;

        v_session := v_session + 1;
        v_plan_index := v_session % 4;
        v_recent_pr := v_is_lin AND v_i = 58;
        IF v_recent_pr THEN
            v_plan_index := 0;
        END IF;
        SELECT p.id, p.name INTO v_plan_id, v_plan_name
        FROM training_plan p
        JOIN ji_ctx c ON c.id = p.id
        WHERE c.key = v_prefix || '_plan_' || v_plan_index;

        v_status := 2;
        IF v_is_lin AND v_i IN (17, 45) THEN
            v_status := 3;
        ELSIF v_is_lin AND v_i = 26 THEN
            v_status := 4;
        ELSIF NOT v_is_lin AND v_i = 23 THEN
            v_status := 3;
        ELSIF NOT v_is_lin AND v_i = 37 THEN
            v_status := 4;
        END IF;
        IF v_recent_pr THEN
            v_status := 2;
        END IF;
        v_deload := v_is_lin AND v_i BETWEEN 28 AND 34;
        v_progress := least(1.0, greatest(0.0, v_i / 58.0));
        v_notes := CASE
            WHEN v_status = 4 THEN '热身结束后临时有急事，已保留记录，下次按计划重新进入。'
            WHEN v_status = 3 AND v_i % 2 = 1 THEN '加班后状态欠佳，主动提前结束，未完成的组不做补做。'
            WHEN v_status = 3 THEN '睡眠一般，后段疲劳明显，保留余力提前结束。'
            WHEN v_deload THEN '主动减载周：重量约降12%，保持动作质量与关节舒适度。'
            WHEN v_recent_pr THEN '状态很好，卧推首组完成90kg×5，后续组稳定收尾，没有左肩不适。'
            WHEN v_i % 9 = 0 THEN '组间等待器械稍久，整体节奏稳定，最后仍有少量余力。'
            WHEN v_i % 7 = 0 THEN '睡眠和热身都不错，动作速度比上周更稳定。'
            ELSE '按课表完成，记录真实体感，继续观察下一次训练状态。'
        END;

        IF NOT v_is_lin AND v_plan_index = 3 THEN
            v_started_at := pg_temp.ji_ts(v_day, 7, 20 + (v_i * 7) % 35);
        ELSE
            v_started_at := pg_temp.ji_ts(v_day, 18 + (v_i % 3), (v_i * 11) % 50);
        END IF;
        v_workout_id := gen_random_uuid();
        INSERT INTO workout (
            id, user_id, plan_id, name, notes, status, version,
            started_at, ended_at, last_event_at, received_at
        ) VALUES (
            v_workout_id, p_user_id, v_plan_id, v_plan_name, v_notes, v_status, 1,
            v_started_at, v_started_at, v_started_at, v_started_at
        );

        v_clock := v_started_at;
        v_last_completed := v_started_at;
        v_last_event := v_started_at;
        v_unfinished_used := false;
        SELECT max(position) INTO v_last_exercise_position
        FROM training_plan_exercise WHERE plan_id = v_plan_id;

        FOR v_pe IN
            SELECT * FROM training_plan_exercise
            WHERE plan_id = v_plan_id ORDER BY position
        LOOP
            v_we_id := gen_random_uuid();
            INSERT INTO workout_exercise (
                id, workout_id, exercise_id, position, name, record_type,
                snapshot, rest_seconds, notes
            ) VALUES (
                v_we_id, v_workout_id, v_pe.exercise_id, v_pe.position,
                v_pe.name, v_pe.record_type, pg_temp.build_exercise_snapshot(v_pe.exercise_id),
                v_pe.rest_seconds, v_pe.notes
            );

            SELECT max(position), min(position) FILTER (WHERE set_type <> 1)
            INTO v_last_set_position, v_first_work_position
            FROM training_plan_set WHERE plan_exercise_id = v_pe.id;
            SELECT weight, reps INTO v_plan_weight, v_plan_reps
            FROM training_plan_set
            WHERE plan_exercise_id = v_pe.id AND set_type <> 1
            ORDER BY position LIMIT 1;

            v_main := 0;
            v_work_weight := v_plan_weight;
            v_work_reps := v_plan_reps;
            IF v_pe.record_type = 0 AND v_plan_weight IS NOT NULL THEN
                v_work_weight := round((v_plan_weight * (0.90 + 0.10 * v_progress)) * 2) / 2;
                IF v_is_lin AND v_pe.exercise_id = v_main_bench THEN
                    v_main := 1;
                    v_work_weight := round((77.5 + 10.0 * v_progress) / 2.5) * 2.5;
                    v_work_reps := 8 - floor(v_progress * 2.99)::integer;
                ELSIF v_is_lin AND v_pe.exercise_id = v_main_squat THEN
                    v_main := 2;
                    v_work_weight := round((100.0 + 15.0 * v_progress) / 2.5) * 2.5;
                    v_work_reps := 6 - floor(v_progress * 1.99)::integer;
                ELSIF v_is_lin AND v_pe.exercise_id = v_main_deadlift THEN
                    v_main := 3;
                    v_work_weight := round((120.0 + 15.0 * v_progress) / 2.5) * 2.5;
                    v_work_reps := 5;
                ELSIF NOT v_is_lin AND v_pe.exercise_id = v_main_hip THEN
                    v_main := 4;
                    v_work_weight := round((50.0 + 17.5 * v_progress) / 2.5) * 2.5;
                    v_work_reps := 12 - floor(v_progress * 2.49)::integer;
                ELSIF NOT v_is_lin AND v_pe.exercise_id = (SELECT id FROM ji_ctx WHERE key = 'su_goblet_squat') THEN
                    v_main := 5;
                    v_work_weight := round(14.0 + 6.0 * v_progress);
                    v_work_reps := 12;
                ELSIF NOT v_is_lin AND v_pe.exercise_id = v_main_rdl THEN
                    v_main := 6;
                    v_work_weight := round((35.0 + 12.5 * v_progress) / 2.5) * 2.5;
                    v_work_reps := 10;
                END IF;
                IF v_deload THEN
                    v_work_weight := round((v_work_weight * 0.88) / 2.5) * 2.5;
                END IF;
                IF v_recent_pr AND v_main = 1 THEN
                    v_work_weight := 87.5;
                    v_work_reps := 6;
                END IF;
            END IF;

            FOR v_ps IN
                SELECT * FROM training_plan_set
                WHERE plan_exercise_id = v_pe.id ORDER BY position
            LOOP
                v_target_reps := v_ps.reps;
                v_target_weight := v_ps.weight;
                v_target_duration := v_ps.duration_seconds;
                v_target_distance := v_ps.distance_meters;
                v_actual_reps := NULL;
                v_actual_weight := NULL;
                v_actual_duration := NULL;
                v_actual_distance := NULL;
                v_rpe := NULL;
                v_set_started := NULL;
                v_set_completed := NULL;

                IF v_pe.record_type = 0 THEN
                    IF v_ps.set_type = 1 THEN
                        v_target_weight := round((v_work_weight * CASE WHEN v_ps.position = 0 THEN 0.42 ELSE 0.64 END) / 2.5) * 2.5;
                    ELSE
                        v_target_weight := v_work_weight;
                        v_target_reps := v_work_reps;
                        IF v_recent_pr AND v_main = 1 AND v_ps.position = v_first_work_position THEN
                            v_target_weight := 90.0;
                            v_target_reps := 5;
                        END IF;
                    END IF;
                END IF;

                IF v_status = 4 THEN
                    IF v_pe.position = 0 AND v_ps.position = 0 THEN
                        v_set_status := 2;
                    ELSE
                        v_set_status := 0;
                    END IF;
                ELSIF v_status = 3 THEN
                    IF v_pe.position < 2 THEN
                        v_set_status := 2;
                    ELSIF v_pe.position = 2 AND v_ps.position = v_last_set_position AND NOT v_unfinished_used THEN
                        v_set_status := 4;
                        v_unfinished_used := true;
                    ELSIF v_pe.position = 2 AND (v_ps.set_type = 1 OR v_ps.position < 2) THEN
                        v_set_status := 2;
                    ELSIF v_pe.position = 2 AND NOT v_unfinished_used THEN
                        v_set_status := 4;
                        v_unfinished_used := true;
                    ELSE
                        v_set_status := 0;
                    END IF;
                ELSE
                    v_set_status := 2;
                    IF v_i % 11 = 0
                        AND v_pe.position = v_last_exercise_position
                        AND v_ps.position = v_last_set_position THEN
                        v_set_status := 3;
                    END IF;
                END IF;

                IF v_set_status = 2 THEN
                    v_set_started := v_clock;
                    IF v_pe.record_type = 0 THEN
                        v_actual_weight := v_target_weight;
                        v_actual_reps := v_target_reps;
                        IF v_ps.set_type = 0 AND v_main = 0 AND (v_i + v_ps.position) % 7 = 0 THEN
                            v_actual_reps := greatest(1, v_target_reps - 1);
                        END IF;
                        v_set_seconds := 42 + (v_i + v_ps.position) % 22;
                    ELSIF v_pe.record_type = 1 THEN
                        v_actual_reps := greatest(1, v_target_reps - CASE WHEN (v_i + v_ps.position) % 6 = 0 THEN 1 ELSE 0 END);
                        v_set_seconds := 38 + (v_i + v_ps.position) % 18;
                    ELSIF v_pe.record_type = 3 THEN
                        v_actual_duration := greatest(15, v_target_duration + ((v_i + v_ps.position) % 3 - 1) * 5);
                        v_set_seconds := v_actual_duration::integer;
                    ELSIF v_pe.record_type = 5 THEN
                        v_actual_distance := round(v_target_distance * (0.97 + 0.015 * ((v_i + v_ps.position) % 4)), 1);
                        v_actual_duration := round(v_target_duration * (1.03 - 0.01 * ((v_i + v_ps.position) % 4)), 1);
                        v_set_seconds := v_actual_duration::integer;
                    ELSE
                        RAISE EXCEPTION '案例计划出现未处理的 record_type=%', v_pe.record_type;
                    END IF;
                    v_set_completed := v_set_started + make_interval(secs => v_set_seconds);
                    IF v_ps.set_type <> 1 THEN
                        v_rpe := round((CASE
                            WHEN v_deload THEN least(7.5, 6.5 + 0.25 * ((v_i + v_ps.position) % 5))
                            WHEN v_recent_pr AND v_main = 1 AND v_ps.position = v_first_work_position THEN 9.5
                            ELSE least(10.0, 7.5 + 1.2 * v_progress + 0.25 * ((v_i + v_ps.position) % 4))
                        END) * 2) / 2;
                    END IF;
                    v_last_completed := v_set_completed;
                    v_last_event := v_set_completed;
                    IF v_ps.position < v_last_set_position THEN
                        v_clock := v_set_completed + v_pe.rest_seconds * interval '1 second';
                    ELSE
                        v_clock := v_set_completed + interval '90 seconds';
                    END IF;
                ELSIF v_set_status = 4 THEN
                    v_set_started := v_clock;
                    v_last_event := v_clock + interval '2 minutes';
                    v_clock := v_clock + interval '2 minutes';
                END IF;

                v_set_id := gen_random_uuid();
                INSERT INTO workout_set (
                    id, workout_exercise_id, position, status,
                    target_reps, target_weight, target_duration_seconds, target_distance_meters,
                    reps, weight, duration_seconds, distance_meters, rest_seconds,
                    started_at, completed_at, set_type, rpe
                ) VALUES (
                    v_set_id, v_we_id, v_ps.position, v_set_status,
                    v_target_reps, v_target_weight, v_target_duration, v_target_distance,
                    v_actual_reps, v_actual_weight, v_actual_duration, v_actual_distance,
                    v_pe.rest_seconds, v_set_started, v_set_completed, v_ps.set_type, v_rpe
                );
            END LOOP;
        END LOOP;

        v_ended_at := greatest(v_last_completed, v_last_event) + interval '2 minutes';
        IF v_status = 2 AND ((v_is_lin AND v_i IN (10, 37, 52)) OR (NOT v_is_lin AND v_i IN (14, 30))) THEN
            v_pause_start := v_last_completed + interval '1 minute';
            v_pause_end := v_pause_start + (3 + v_i % 4) * interval '1 minute';
            INSERT INTO workout_pause (id, workout_id, started_at, ended_at)
            VALUES (gen_random_uuid(), v_workout_id, v_pause_start, v_pause_end);
            v_ended_at := v_pause_end + interval '1 minute';
        END IF;

        UPDATE workout
        SET ended_at = v_ended_at,
            last_event_at = v_ended_at,
            received_at = v_ended_at + interval '5 seconds'
        WHERE id = v_workout_id;

        INSERT INTO workout_rest (
            id, workout_id, after_set_id, before_set_id,
            target_seconds, started_at, ended_at, actual_seconds
        )
        SELECT gen_random_uuid(), v_workout_id, s.id, n.id,
            s.rest_seconds, s.completed_at,
            s.completed_at + s.rest_seconds * interval '1 second',
            s.rest_seconds
        FROM workout_set s
        JOIN workout_exercise e ON e.id = s.workout_exercise_id
        JOIN workout_set n
          ON n.workout_exercise_id = s.workout_exercise_id
         AND n.position = s.position + 1
        WHERE e.workout_id = v_workout_id
          AND s.status = 2 AND n.status = 2
          AND (s.position + e.position) % 2 = 0;
    END LOOP;
END;
$$;

SELECT pg_temp.ji_generate_workouts((SELECT id FROM ji_ctx WHERE key = 'lin_user'));
SELECT pg_temp.ji_generate_workouts((SELECT id FROM ji_ctx WHERE key = 'su_user'));

CREATE TEMP TABLE ji_recipe (
    id integer PRIMARY KEY,
    name text NOT NULL,
    grams numeric NOT NULL,
    portion_label text NOT NULL,
    base_calories_kcal numeric NOT NULL,
    protein_g numeric NOT NULL,
    carbs_g numeric NOT NULL,
    base_fat_g numeric NOT NULL
) ON COMMIT DROP;

INSERT INTO ji_recipe (
    id, name, grams, portion_label, base_calories_kcal, protein_g, carbs_g, base_fat_g
) VALUES
    (1, '燕麦牛奶', 300, '1杯', 360, 15, 55, 9),
    (2, '水煮蛋', 100, '2个', 140, 13, 1, 10),
    (3, '全麦吐司', 80, '2片', 210, 8, 38, 3),
    (4, '无糖豆浆', 300, '1杯', 100, 9, 4, 4),
    (5, '无糖酸奶', 200, '1盒', 140, 12, 14, 5),
    (6, '香蕉', 100, '1根', 95, 1, 23, 0.3),
    (7, '蓝莓', 100, '1小盒', 60, 1, 14, 0.4),
    (8, '菜包', 150, '2个', 300, 9, 52, 6),
    (9, '鸡蛋饼', 150, '1张', 330, 14, 32, 16),
    (10, '小米粥', 300, '1碗', 140, 4, 28, 1),
    (11, '蒸红薯', 180, '1个', 160, 2, 36, 0.3),
    (12, '甜玉米', 180, '1根', 190, 6, 40, 2),
    (13, '牛肉煎饼', 150, '1张', 350, 18, 32, 17),
    (14, '混合坚果', 25, '1小把', 150, 5, 6, 13),
    (15, '香煎鸡胸', 160, '1份', 280, 42, 0, 11),
    (16, '清蒸鲈鱼', 180, '1份', 240, 38, 0, 9),
    (17, '番茄牛腩', 220, '1份', 430, 32, 14, 24),
    (18, '青椒瘦猪肉', 180, '1份', 340, 30, 8, 20),
    (19, '虾仁豆腐', 220, '1份', 260, 30, 10, 10),
    (20, '孜然牛肉', 180, '1份', 380, 34, 6, 22),
    (21, '去皮烤鸡腿', 180, '1份', 330, 38, 0, 18),
    (22, '香煎龙利鱼', 180, '1份', 250, 34, 2, 11),
    (23, '鸡蛋羹', 180, '1碗', 150, 13, 3, 10),
    (24, '蒜蓉西兰花', 180, '1份', 110, 5, 12, 5),
    (25, '清炒油麦菜', 180, '1份', 100, 3, 8, 6),
    (26, '番茄炒蛋', 180, '1份', 220, 12, 10, 14),
    (27, '凉拌黄瓜', 150, '1份', 60, 2, 8, 2),
    (28, '香菇青菜', 180, '1份', 120, 4, 10, 7),
    (29, '彩椒木耳', 180, '1份', 110, 3, 12, 5),
    (30, '麻婆豆腐', 200, '1份', 280, 18, 10, 18),
    (31, '干煸四季豆', 180, '1份', 190, 5, 14, 13),
    (32, '糙米饭', 180, '1碗', 220, 5, 45, 2),
    (33, '白米饭', 180, '1碗', 230, 5, 49, 1),
    (34, '杂粮饭', 180, '1碗', 215, 6, 43, 2),
    (35, '荞麦面', 220, '1碗', 300, 12, 58, 3),
    (36, '土豆泥', 180, '1份', 170, 4, 32, 3),
    (37, '馒头', 120, '1个', 260, 8, 54, 2),
    (38, '蛋白粉奶昔', 300, '1杯', 220, 30, 12, 4),
    (39, '苹果', 180, '1个', 95, 0.5, 25, 0.3),
    (40, '乳清蛋白燕麦杯', 250, '1杯', 330, 28, 40, 7),
    (41, '全麦面包', 80, '2片', 210, 8, 38, 3),
    (42, '火锅肥牛', 180, '1份', 480, 28, 4, 38),
    (43, '火锅毛肚', 150, '1份', 180, 26, 2, 7),
    (44, '火锅蔬菜拼盘', 250, '1份', 140, 5, 18, 5),
    (45, '火锅蘸料', 60, '1小碗', 150, 2, 8, 12),
    (46, '红糖冰粉', 250, '1碗', 180, 1, 42, 1),
    (47, '川味回锅肉', 180, '1份', 450, 24, 8, 35),
    (48, '鱼香肉丝', 200, '1份', 360, 25, 18, 20),
    (49, '宫保鸡丁', 200, '1份', 390, 30, 16, 22),
    (50, '酸菜鱼', 250, '1份', 330, 36, 10, 15),
    (51, '珍珠奶茶', 500, '1杯', 420, 8, 68, 12),
    (52, '提拉米苏', 120, '1块', 380, 7, 38, 22),
    (53, '清汤麻辣烫', 400, '1碗', 450, 30, 35, 18),
    (54, '日式照烧鸡饭', 400, '1份', 650, 38, 75, 18),
    (55, '玉米排骨汤', 300, '1碗', 280, 22, 18, 12),
    (56, '凉拌鸡丝荞麦面', 350, '1碗', 480, 38, 55, 12),
    (57, '白灼虾', 180, '1份', 190, 36, 1, 3),
    (58, '清炒芦笋', 160, '1份', 100, 4, 9, 5),
    (59, '酸奶水果碗', 250, '1碗', 240, 13, 34, 5),
    (60, '红薯酸奶杯', 250, '1杯', 280, 13, 42, 6);

CREATE OR REPLACE FUNCTION pg_temp.ji_build_items(
    p_recipe_ids integer[],
    p_target_kcal numeric,
    p_oil_level integer
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_raw jsonb;
    v_result jsonb := '[]'::jsonb;
    v_item record;
    v_factor numeric;
    v_total numeric;
    v_scale numeric;
    v_base_cal numeric;
    v_base_fat numeric;
    v_fat numeric;
    v_cal numeric;
    v_protein numeric;
    v_carbs numeric;
    v_grams numeric;
BEGIN
    v_factor := CASE p_oil_level WHEN 0 THEN 0.85 WHEN 1 THEN 1.00 WHEN 2 THEN 1.20 ELSE 1.00 END;
    SELECT jsonb_agg(to_jsonb(r) ORDER BY u.ord) INTO v_raw
    FROM unnest(p_recipe_ids) WITH ORDINALITY u(id, ord)
    JOIN ji_recipe r ON r.id = u.id;

    IF v_raw IS NULL OR jsonb_array_length(v_raw) <> array_length(p_recipe_ids, 1) THEN
        RAISE EXCEPTION '菜谱数组包含不存在的编号：%', p_recipe_ids;
    END IF;

    SELECT sum(
        (x.value->>'base_calories_kcal')::numeric
        + (x.value->>'base_fat_g')::numeric * (v_factor - 1) * 9
    ) INTO v_total
    FROM jsonb_array_elements(v_raw) x(value);
    v_scale := greatest(0.35, least(2.20, p_target_kcal / nullif(v_total, 0)));

    FOR v_item IN SELECT value FROM jsonb_array_elements(v_raw) LOOP
        v_base_cal := round((v_item.value->>'base_calories_kcal')::numeric * v_scale, 1);
        v_base_fat := round((v_item.value->>'base_fat_g')::numeric * v_scale, 1);
        v_fat := round(v_base_fat * v_factor, 1);
        v_cal := greatest(0, round(v_base_cal + (v_fat - v_base_fat) * 9, 0));
        v_protein := round((v_item.value->>'protein_g')::numeric * v_scale, 1);
        v_carbs := round((v_item.value->>'carbs_g')::numeric * v_scale, 1);
        v_grams := round((v_item.value->>'grams')::numeric * v_scale, 1);
        v_result := v_result || jsonb_build_array(jsonb_build_object(
            'name', v_item.value->>'name',
            'estimatedGrams', v_grams,
            'portionLabel', v_item.value->>'portion_label',
            'caloriesKcal', v_cal,
            'proteinG', v_protein,
            'carbsG', v_carbs,
            'fatG', v_fat,
            'baseCaloriesKcal', v_base_cal,
            'baseFatG', v_base_fat
        ));
    END LOOP;
    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_insert_template(
    p_user_id uuid,
    p_name text,
    p_default_meal_type integer,
    p_oil_level integer,
    p_recipe_ids integer[],
    p_target_kcal numeric
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
    v_id uuid := gen_random_uuid();
    v_today date := (now() AT TIME ZONE 'Asia/Shanghai')::date;
    v_items jsonb;
BEGIN
    v_items := pg_temp.ji_build_items(p_recipe_ids, p_target_kcal, p_oil_level);
    INSERT INTO personal_meal_template (
        id, user_id, name, default_meal_type, oil_level,
        calories_kcal, protein_g, carbs_g, fat_g,
        use_count, last_used_at, version, created_at, updated_at
    )
    SELECT v_id, p_user_id, p_name, p_default_meal_type, p_oil_level,
        round(sum((x.value->>'caloriesKcal')::numeric), 0),
        round(sum((x.value->>'proteinG')::numeric), 1),
        round(sum((x.value->>'carbsG')::numeric), 1),
        round(sum((x.value->>'fatG')::numeric), 1),
        0, NULL, 1, pg_temp.ji_ts(v_today - 48, 12, 0), pg_temp.ji_ts(v_today - 48, 12, 0)
    FROM jsonb_array_elements(v_items) x(value);

    INSERT INTO personal_meal_template_item (
        id, template_id, position, name, estimated_grams, portion_label,
        calories_kcal, protein_g, carbs_g, fat_g, base_calories_kcal, base_fat_g
    )
    SELECT gen_random_uuid(), v_id, x.ord - 1,
        x.value->>'name',
        (x.value->>'estimatedGrams')::numeric,
        x.value->>'portionLabel',
        (x.value->>'caloriesKcal')::numeric,
        (x.value->>'proteinG')::numeric,
        (x.value->>'carbsG')::numeric,
        (x.value->>'fatG')::numeric,
        (x.value->>'baseCaloriesKcal')::numeric,
        (x.value->>'baseFatG')::numeric
    FROM jsonb_array_elements(v_items) WITH ORDINALITY x(value, ord);

    INSERT INTO ji_template_recipe (template_id, recipe_id, position)
    SELECT v_id, r.id, r.ord - 1 FROM unnest(p_recipe_ids) WITH ORDINALITY r(id, ord);
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_insert_meal(
    p_user_id uuid,
    p_date date,
    p_meal_type integer,
    p_oil_level integer,
    p_source integer,
    p_recipe_ids integer[],
    p_target_kcal numeric,
    p_hour integer,
    p_minute integer,
    p_title text DEFAULT NULL,
    p_workout_id uuid DEFAULT NULL,
    p_template_id uuid DEFAULT NULL,
    p_notes text DEFAULT NULL,
    p_confidence integer DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
    v_id uuid := gen_random_uuid();
    v_recipe_ids integer[] := p_recipe_ids;
    v_title text := p_title;
    v_items jsonb;
    v_eaten_at timestamptz;
    v_created_at timestamptz;
    v_raw text;
BEGIN
    IF p_template_id IS NOT NULL THEN
        IF v_recipe_ids IS NULL THEN
            SELECT array_agg(r.recipe_id ORDER BY r.position) INTO v_recipe_ids
            FROM ji_template_recipe r WHERE r.template_id = p_template_id;
        END IF;
        IF v_title IS NULL THEN
            SELECT name INTO v_title FROM personal_meal_template WHERE id = p_template_id;
        END IF;
    END IF;
    IF v_title IS NULL THEN
        SELECT string_agg(r.name, ' + ' ORDER BY u.ord) INTO v_title
        FROM unnest(v_recipe_ids) WITH ORDINALITY u(id, ord)
        JOIN ji_recipe r ON r.id = u.id;
    END IF;

    v_items := pg_temp.ji_build_items(v_recipe_ids, p_target_kcal, p_oil_level);
    v_eaten_at := pg_temp.ji_ts(p_date, p_hour, p_minute);
    v_created_at := least(v_eaten_at + interval '2 minutes', now());
    v_raw := CASE p_source
        WHEN 0 THEN jsonb_build_object('inputType', 'manual', 'text', v_title)::text
        WHEN 1 THEN jsonb_build_object('inputType', 'text', 'text', '今天吃了' || v_title || '，按家常份量估算。')::text
        WHEN 2 THEN jsonb_build_object('inputType', 'image', 'imageCount', 1, 'recognizedText', v_title)::text
        WHEN 3 THEN jsonb_build_object('inputType', 'template', 'templateId', p_template_id)::text
        WHEN 4 THEN jsonb_build_object('inputType', 'post_workout_preset', 'workoutId', p_workout_id)::text
        ELSE NULL
    END;

    INSERT INTO meal_entry (
        id, user_id, meal_date, meal_type, title, oil_level, source,
        confidence, raw_input_snapshot, workout_id, template_id,
        calories_kcal, protein_g, carbs_g, fat_g, notes, version,
        eaten_at, created_at, updated_at
    )
    SELECT v_id, p_user_id, p_date, p_meal_type, v_title, p_oil_level, p_source,
        CASE WHEN p_source IN (1, 2) THEN COALESCE(p_confidence, 1) ELSE NULL END,
        v_raw, p_workout_id, p_template_id,
        round(sum((x.value->>'caloriesKcal')::numeric), 0),
        round(sum((x.value->>'proteinG')::numeric), 1),
        round(sum((x.value->>'carbsG')::numeric), 1),
        round(sum((x.value->>'fatG')::numeric), 1),
        COALESCE(p_notes, ''), 1, v_eaten_at, v_created_at, v_created_at
    FROM jsonb_array_elements(v_items) x(value);

    INSERT INTO meal_entry_item (
        id, meal_entry_id, position, name, estimated_grams, portion_label,
        calories_kcal, protein_g, carbs_g, fat_g, base_calories_kcal, base_fat_g
    )
    SELECT gen_random_uuid(), v_id, x.ord - 1,
        x.value->>'name',
        (x.value->>'estimatedGrams')::numeric,
        x.value->>'portionLabel',
        (x.value->>'caloriesKcal')::numeric,
        (x.value->>'proteinG')::numeric,
        (x.value->>'carbsG')::numeric,
        (x.value->>'fatG')::numeric,
        (x.value->>'baseCaloriesKcal')::numeric,
        (x.value->>'baseFatG')::numeric
    FROM jsonb_array_elements(v_items) WITH ORDINALITY x(value, ord);
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_generate_nutrition(p_user_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Shanghai')::date;
    v_is_lin boolean := p_user_id = (SELECT id FROM ji_ctx WHERE key = 'lin_user');
    v_prefix text := CASE WHEN p_user_id = (SELECT id FROM ji_ctx WHERE key = 'lin_user') THEN 'lin' ELSE 'su' END;
    v_template_id uuid;
    v_i integer;
    v_day date;
    v_day_workout uuid;
    v_training boolean;
    v_feast boolean;
    v_low_day boolean;
    v_has_snack boolean;
    v_daily_target numeric;
    v_breakfast integer[];
    v_lunch integer[];
    v_dinner integer[];
    v_snack integer[];
    v_protein integer;
    v_vegetable integer;
    v_carb integer;
    v_source smallint;
    v_oil smallint;
    v_notes text;
    v_wave numeric;
    v_plateau numeric;
    v_weight numeric;
BEGIN
    IF v_is_lin THEN
        INSERT INTO ji_ctx(key, id) VALUES
            ('lin_template_0', pg_temp.ji_insert_template(p_user_id, '高蛋白燕麦早餐', 0, 0, ARRAY[1,2,3], 520)),
            ('lin_template_1', pg_temp.ji_insert_template(p_user_id, '鸡胸糙米训练餐', 1, 0, ARRAY[15,24,32], 760)),
            ('lin_template_2', pg_temp.ji_insert_template(p_user_id, '练后香蕉蛋白奶昔', 4, 0, ARRAY[38,6], 360)),
            ('lin_template_3', pg_temp.ji_insert_template(p_user_id, '番茄牛腩杂粮饭', 2, 1, ARRAY[17,28,34], 780));
    ELSE
        INSERT INTO ji_ctx(key, id) VALUES
            ('su_template_0', pg_temp.ji_insert_template(p_user_id, '酸奶蓝莓燕麦杯', 0, 0, ARRAY[5,7,1], 390)),
            ('su_template_1', pg_temp.ji_insert_template(p_user_id, '豆浆菜包鸡蛋', 0, 0, ARRAY[4,8,2], 420)),
            ('su_template_2', pg_temp.ji_insert_template(p_user_id, '清蒸鲈鱼杂粮饭', 1, 0, ARRAY[16,24,34], 560)),
            ('su_template_3', pg_temp.ji_insert_template(p_user_id, '虾仁豆腐轻食', 2, 0, ARRAY[19,27,11], 480)),
            ('su_template_4', pg_temp.ji_insert_template(p_user_id, '练后酸奶香蕉', 4, 0, ARRAY[5,6], 250)),
            ('su_template_5', pg_temp.ji_insert_template(p_user_id, '苹果坚果加餐', 3, 0, ARRAY[39,14], 190));
    END IF;

    FOR v_i IN 0..59 LOOP
        v_day := v_today - 59 + v_i;
        SELECT w.id INTO v_day_workout
        FROM workout w
        WHERE w.user_id = p_user_id
          AND (w.started_at AT TIME ZONE 'Asia/Shanghai')::date = v_day
          AND w.status IN (2, 3)
        ORDER BY w.started_at DESC LIMIT 1;
        v_training := v_day_workout IS NOT NULL;
        v_feast := extract(isodow FROM v_day) IN (6, 7) AND v_i % 3 = 0;
        v_low_day := v_is_lin AND v_i IN (8, 16, 24);
        v_has_snack := v_training OR v_i % 2 = 0;

        IF v_is_lin THEN
            v_daily_target := 2760 + CASE WHEN v_training THEN 260 ELSE 0 END
                + CASE WHEN v_feast THEN 120 ELSE 0 END + ((v_i * 17) % 9 - 4) * 20;
            v_wave := CASE WHEN v_i IN (0, 59) THEN 0
                ELSE 0.18 * sin(v_i * 0.83) + 0.12 * cos(v_i * 0.27) + ((v_i * 37) % 5 - 2) * 0.04 END;
            v_weight := round((72.0 + 2.2 * v_i / 59.0 + v_wave)::numeric, 1);
        ELSE
            v_daily_target := 1510 + CASE WHEN v_training THEN 120 ELSE 0 END
                + CASE WHEN v_feast THEN 90 ELSE 0 END + ((v_i * 13) % 7 - 3) * 15;
            v_wave := CASE WHEN v_i IN (0, 59) THEN 0
                ELSE 0.20 * sin(v_i * 0.76) + 0.13 * cos(v_i * 0.31) + ((v_i * 29) % 5 - 2) * 0.05 END;
            v_plateau := CASE WHEN v_i BETWEEN 20 AND 23 THEN 0.25 WHEN v_i BETWEEN 43 AND 46 THEN 0.30 ELSE 0 END;
            v_weight := round((58.6 - 3.2 * v_i / 59.0 + v_wave + v_plateau)::numeric, 1);
        END IF;

        IF (v_is_lin AND v_i % 7 <> 2) OR (NOT v_is_lin AND v_i NOT IN (4, 19, 34, 49)) THEN
            v_notes := CASE
                WHEN v_i % 13 = 0 THEN '昨晚聚餐，晨起水分略高，继续按周趋势观察。'
                WHEN v_i % 11 = 0 THEN '睡眠充足，晨起状态不错。'
                WHEN NOT v_is_lin AND v_i BETWEEN 20 AND 23 THEN '轻微滞留期，不调整目标，继续观察围度。'
                WHEN NOT v_is_lin AND v_i BETWEEN 43 AND 46 THEN '生理期前略有水肿，保持正常饮食。'
                WHEN v_i % 9 = 0 THEN '训练后食欲正常，体重趋势符合预期。'
                ELSE NULL
            END;
            INSERT INTO body_weight_entry (
                id, user_id, entry_date, weight_kg, notes, version, created_at, updated_at
            ) VALUES (
                gen_random_uuid(), p_user_id, v_day, v_weight, v_notes, 1,
                pg_temp.ji_ts(v_day, 6, 45 + v_i % 12), pg_temp.ji_ts(v_day, 6, 45 + v_i % 12)
            );
        END IF;

        v_breakfast := CASE v_i % 6
            WHEN 0 THEN ARRAY[1,2,6]
            WHEN 1 THEN ARRAY[4,8,2]
            WHEN 2 THEN ARRAY[5,3,7]
            WHEN 3 THEN ARRAY[10,9,27]
            WHEN 4 THEN ARRAY[11,2,4]
            ELSE ARRAY[12,13,5]
        END;
        v_protein := CASE v_i % 8 WHEN 0 THEN 15 WHEN 1 THEN 16 WHEN 2 THEN 17 WHEN 3 THEN 18
            WHEN 4 THEN 19 WHEN 5 THEN 20 WHEN 6 THEN 21 ELSE 22 END;
        v_vegetable := CASE v_i % 6 WHEN 0 THEN 24 WHEN 1 THEN 25 WHEN 2 THEN 26 WHEN 3 THEN 28
            WHEN 4 THEN 29 ELSE 58 END;
        v_carb := CASE (v_i / 3) % 4 WHEN 0 THEN 32 WHEN 1 THEN 33 WHEN 2 THEN 34 ELSE 35 END;
        v_lunch := ARRAY[v_protein, v_vegetable, v_carb];
        v_protein := CASE (v_i + 3) % 8 WHEN 0 THEN 15 WHEN 1 THEN 16 WHEN 2 THEN 17 WHEN 3 THEN 18
            WHEN 4 THEN 19 WHEN 5 THEN 20 WHEN 6 THEN 21 ELSE 57 END;
        v_vegetable := CASE (v_i + 2) % 6 WHEN 0 THEN 24 WHEN 1 THEN 25 WHEN 2 THEN 26 WHEN 3 THEN 28
            WHEN 4 THEN 29 ELSE 58 END;
        v_carb := CASE (v_i / 4) % 4 WHEN 0 THEN 32 WHEN 1 THEN 34 WHEN 2 THEN 11 ELSE 36 END;
        v_dinner := ARRAY[v_protein, v_vegetable, v_carb];
        v_snack := CASE v_i % 4 WHEN 0 THEN ARRAY[38,6] WHEN 1 THEN ARRAY[5,14]
            WHEN 2 THEN ARRAY[39,3] ELSE ARRAY[40] END;

        IF v_low_day THEN
            PERFORM pg_temp.ji_insert_meal(p_user_id => p_user_id, p_date => v_day,
                p_meal_type => 0, p_oil_level => 0, p_source => 0, p_recipe_ids => v_breakfast,
                p_target_kcal => 620, p_hour => 8, p_minute => 10,
                p_notes => '早上匆忙，只简单记录了这一餐。');
            PERFORM pg_temp.ji_insert_meal(p_user_id => p_user_id, p_date => v_day,
                p_meal_type => 1, p_oil_level => 1, p_source => 1, p_recipe_ids => v_lunch,
                p_target_kcal => 980, p_hour => 12, p_minute => 20, p_confidence => 1,
                p_notes => '加班日漏记晚餐，未补写不确定的食物。');
            CONTINUE;
        END IF;

        v_template_id := NULL;
        v_source := CASE WHEN v_i % 4 = 1 THEN 1 ELSE 0 END;
        IF v_is_lin AND v_i % 5 = 0 THEN
            v_template_id := (SELECT id FROM ji_ctx WHERE key = 'lin_template_0');
            v_source := 3;
        ELSIF NOT v_is_lin AND v_i % 3 <> 0 THEN
            v_template_id := (SELECT id FROM ji_ctx WHERE key = 'su_template_' || (v_i % 2));
            v_source := 3;
        END IF;
        PERFORM pg_temp.ji_insert_meal(p_user_id => p_user_id, p_date => v_day,
            p_meal_type => 0, p_oil_level => 0, p_source => v_source,
            p_recipe_ids => CASE WHEN v_template_id IS NULL THEN v_breakfast ELSE NULL END,
            p_target_kcal => round(v_daily_target * CASE WHEN v_training THEN 0.22 WHEN v_has_snack THEN 0.24 ELSE 0.25 END, 0),
            p_hour => 7 + v_i % 2, p_minute => 5 + (v_i * 3) % 40,
            p_template_id => v_template_id,
            p_notes => CASE WHEN v_i % 8 = 0 THEN '早餐后精力不错，咖啡未额外加糖。' ELSE NULL END,
            p_confidence => 2);

        v_source := (v_i % 3)::smallint;
        PERFORM pg_temp.ji_insert_meal(p_user_id => p_user_id, p_date => v_day,
            p_meal_type => 1,
            p_oil_level => CASE WHEN NOT v_is_lin AND v_i % 3 <> 0 THEN 0 WHEN v_i % 4 = 0 THEN 0 ELSE 1 END,
            p_source => v_source, p_recipe_ids => v_lunch,
            p_target_kcal => round(v_daily_target * CASE WHEN v_training THEN 0.32 WHEN v_has_snack THEN 0.34 ELSE 0.40 END, 0),
            p_hour => 11 + v_i % 2, p_minute => 25 + (v_i * 7) % 30,
            p_notes => CASE v_i % 5 WHEN 0 THEN '米饭吃到七分饱，下午没有明显犯困。'
                WHEN 1 THEN '公司附近堂食，酱汁另放，份量按照片估算。' ELSE NULL END,
            p_confidence => CASE WHEN v_source = 1 THEN 2 WHEN v_source = 2 THEN 1 ELSE NULL END);

        IF v_feast THEN
            v_dinner := CASE v_i % 4
                WHEN 0 THEN ARRAY[42,43,44,45,33,46]
                WHEN 1 THEN ARRAY[47,28,33]
                WHEN 2 THEN ARRAY[49,50,29,33]
                ELSE ARRAY[53,46]
            END;
        END IF;
        v_oil := CASE WHEN v_feast THEN 2 WHEN NOT v_is_lin AND v_i % 3 <> 0 THEN 0 ELSE 1 END;
        v_source := CASE WHEN v_feast THEN 2 ELSE ((v_i + 1) % 3)::smallint END;
        PERFORM pg_temp.ji_insert_meal(p_user_id => p_user_id, p_date => v_day,
            p_meal_type => 2, p_oil_level => v_oil, p_source => v_source,
            p_recipe_ids => v_dinner,
            p_target_kcal => round(v_daily_target * CASE WHEN v_training THEN 0.31 WHEN v_has_snack THEN 0.31 ELSE 0.35 END, 0),
            p_hour => 18 + v_i % 2, p_minute => 20 + (v_i * 5) % 35,
            p_notes => CASE WHEN v_feast AND v_is_lin THEN '周末朋友聚餐，火锅偏油，已按实际蘸料和饮品估算。'
                WHEN v_feast THEN '周末闺蜜聚餐，吃到满足但不过量，第二天正常饮食。'
                WHEN v_i % 6 = 0 THEN '晚餐家常做法，蔬菜全部吃完，主食留了少量。' ELSE NULL END,
            p_confidence => CASE WHEN v_source = 1 THEN 2 WHEN v_source = 2 THEN 1 ELSE NULL END);

        IF v_training THEN
            v_template_id := NULL;
            v_source := 4;
            IF v_is_lin AND v_i % 4 = 0 THEN
                v_template_id := (SELECT id FROM ji_ctx WHERE key = 'lin_template_2');
                v_source := 3;
            ELSIF NOT v_is_lin AND v_i % 2 = 0 THEN
                v_template_id := (SELECT id FROM ji_ctx WHERE key = 'su_template_4');
                v_source := 3;
            END IF;
            PERFORM pg_temp.ji_insert_meal(p_user_id => p_user_id, p_date => v_day,
                p_meal_type => 4, p_oil_level => 0, p_source => v_source,
                p_recipe_ids => CASE WHEN v_template_id IS NULL THEN v_snack ELSE NULL END,
                p_target_kcal => round(v_daily_target * 0.15, 0),
                p_hour => CASE WHEN v_is_lin THEN 22 ELSE 21 END, p_minute => 5 + v_i % 25,
                p_workout_id => v_day_workout, p_template_id => v_template_id,
                p_notes => '训练后补给，按照当日饥饿感调整份量，没有强撑热量。');
        ELSIF v_has_snack THEN
            v_template_id := NULL;
            v_source := CASE WHEN v_i % 4 = 0 THEN 2 ELSE 0 END;
            IF NOT v_is_lin AND v_i % 4 = 0 THEN
                v_template_id := (SELECT id FROM ji_ctx WHERE key = 'su_template_5');
                v_source := 3;
            END IF;
            PERFORM pg_temp.ji_insert_meal(p_user_id => p_user_id, p_date => v_day,
                p_meal_type => 3, p_oil_level => 0, p_source => v_source,
                p_recipe_ids => CASE WHEN v_template_id IS NULL THEN v_snack ELSE NULL END,
                p_target_kcal => round(v_daily_target * 0.11, 0),
                p_hour => 15, p_minute => 10 + v_i % 35,
                p_template_id => v_template_id,
                p_notes => CASE WHEN v_i % 6 = 0 THEN '下午轻微饥饿，加餐后果断停止零食。' ELSE NULL END,
                p_confidence => CASE WHEN v_source = 2 THEN 1 ELSE NULL END);
        END IF;
    END LOOP;
END;
$$;

SELECT pg_temp.ji_generate_nutrition((SELECT id FROM ji_ctx WHERE key = 'lin_user'));
SELECT pg_temp.ji_generate_nutrition((SELECT id FROM ji_ctx WHERE key = 'su_user'));

UPDATE personal_meal_template t
SET use_count = x.use_count,
    last_used_at = x.last_used_at,
    updated_at = greatest(t.created_at, x.last_used_at)
FROM (
    SELECT m.template_id, count(*)::integer AS use_count, max(m.eaten_at) AS last_used_at
    FROM meal_entry m
    WHERE m.template_id IS NOT NULL
    GROUP BY m.template_id
) x
WHERE t.id = x.template_id;

UPDATE user_profile p
SET weight_kg = b.weight_kg,
    updated_at = b.created_at
FROM (
    SELECT DISTINCT ON (user_id) user_id, weight_kg, created_at
    FROM body_weight_entry
    WHERE user_id IN (SELECT id FROM ji_ctx WHERE key IN ('lin_user', 'su_user'))
    ORDER BY user_id, entry_date DESC, created_at DESC
) b
WHERE p.user_id = b.user_id;

CREATE OR REPLACE FUNCTION pg_temp.ji_create_ai_task(
    p_user_id uuid,
    p_title text,
    p_date date,
    p_hour integer,
    p_workout_id uuid DEFAULT NULL,
    p_plan_id uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
    v_id uuid := gen_random_uuid();
    v_created timestamptz := pg_temp.ji_ts(p_date, p_hour, 15);
BEGIN
    INSERT INTO ai_task (
        id, user_id, status, version, assessment, questions, draft, preview,
        rationale, processing_operation_id, processing_until, saved_plan_id,
        created_at, updated_at, task_type, title, workout_id, context_plan_id,
        parent_task_id, current_artifact_id, last_turn_operation_id, trust_level,
        title_attempted, title_source, title_connection_id, title_model, title_generating
    ) VALUES (
        v_id, p_user_id, 0, 1, '{}', '[]', NULL, NULL,
        '', NULL, NULL, NULL,
        v_created, v_created, 2, p_title, p_workout_id, p_plan_id,
        NULL, NULL, NULL, 1,
        true, NULL, NULL, NULL, false
    );
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.ji_ai_pair(
    p_task_id uuid,
    p_user_id uuid,
    p_question text,
    p_answer text,
    p_created_at timestamptz,
    p_feedback integer DEFAULT 0
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO ai_task_entry (
        id, user_id, task_id, kind, content, created_at, operation_id, feedback
    ) VALUES (
        gen_random_uuid(), p_user_id, p_task_id, 'USER',
        to_json(p_question::text)::text, least(p_created_at, now()), NULL, 0
    );
    INSERT INTO ai_task_entry (
        id, user_id, task_id, kind, content, created_at, operation_id, feedback
    ) VALUES (
        gen_random_uuid(), p_user_id, p_task_id, 'ASSISTANT',
        jsonb_build_object(
            'rationale', p_answer,
            'questions', '[]'::jsonb,
            'memories', '[]'::jsonb,
            'streamState', 'COMPLETE',
            'revision', 1
        )::text,
        least(p_created_at + interval '8 seconds', now()), NULL, p_feedback
    );
END;
$$;

DO $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Shanghai')::date;
    v_lin uuid := (SELECT id FROM ji_ctx WHERE key = 'lin_user');
    v_su uuid := (SELECT id FROM ji_ctx WHERE key = 'su_user');
    v_task uuid;
    v_lin_task_1 uuid;
    v_lin_task_2 uuid;
    v_lin_task_3 uuid;
    v_lin_task_4 uuid;
    v_su_task_1 uuid;
    v_su_task_2 uuid;
    v_su_task_3 uuid;
    v_su_task_4 uuid;
    v_created timestamptz;
    v_workout uuid;
BEGIN
    INSERT INTO ai_agent_preference (
        user_id, trust_level, version, expand_reasoning, expand_tools, auto_collapse
    ) VALUES
        (v_lin, 1, 1, false, false, true),
        (v_su, 1, 1, true, false, true);

    v_lin_task_1 := pg_temp.ji_create_ai_task(v_lin, '卧推卡在85kg，接下来怎么安排？', v_today - 12, 21,
        NULL, (SELECT id FROM ji_ctx WHERE key = 'lin_plan_0'));
    v_created := pg_temp.ji_ts(v_today - 12, 21, 15);
    PERFORM pg_temp.ji_ai_pair(v_lin_task_1, v_lin,
        '最近卧推卡在85kg附近，最后两组速度会变慢，接下来怎么安排？',
        '建议先把工作组控制在 **82.5–85kg**，每组保留1至2次余力，稳定两周后再尝试87.5kg。你记录了左肩前束偶尔弹响，因此每次仍保留2组递进热身，并先完成弹力带外旋；若出现疼痛而不是普通疲劳，应停止当次推举。第5周可以主动减载约12%，不需要用力竭组验证进步。',
        v_created, 1);
    PERFORM pg_temp.ji_ai_pair(v_lin_task_1, v_lin,
        '减载周是不是完全休息更好？',
        '不必完全休息。保留原课表和动作模式，把重量降低、RPE控制在6.5–7.5，能帮助维持动作熟练度并降低疲劳。减载周不安排90kg尝试，也不要额外补做之前未完成的组。',
        v_created + interval '4 minutes', 0);

    v_lin_task_2 := pg_temp.ji_create_ai_task(v_lin, '体重上涨但围度没变，需要调整热量吗？', v_today - 6, 8,
        NULL, NULL);
    v_created := pg_temp.ji_ts(v_today - 6, 8, 5);
    PERFORM pg_temp.ji_ai_pair(v_lin_task_2, v_lin,
        '这半个月体重涨了，但腰围看着没变，需要继续按现在热量吃吗？',
        '你的晨重周趋势约每周上升0.25kg，处在干净增肌目标范围内，单日波动更多受水分和糖原影响。先保持当前目标，再连续观察7至14天的周均重、腰围和训练表现；只有周增重连续超过预期，或腰围增长明显快于力量进步时，才考虑每天减少100至150千卡。',
        v_created, 1);

    SELECT w.id INTO v_workout FROM workout w
    WHERE w.user_id = v_lin AND w.status = 2
    ORDER BY w.started_at DESC LIMIT 1;
    v_lin_task_3 := pg_temp.ji_create_ai_task(v_lin, '复盘昨天的90kg卧推突破', v_today - 1, 22,
        v_workout, (SELECT id FROM ji_ctx WHERE key = 'lin_plan_0'));
    v_created := pg_temp.ji_ts(v_today - 1, 22, 20);
    PERFORM pg_temp.ji_ai_pair(v_lin_task_3, v_lin,
        '帮我复盘昨天卧推90kg×5，这次算不算真正突破？',
        '这次可以视为一次高质量突破：首组完成 **90kg×5**，RPE 9.5，随后以87.5kg完成后续工作组，说明并非只完成一次孤立的极限尝试。下一次先回到87.5kg稳定动作，不必立刻继续加重；左肩没有不适是好信号，但仍保留完整热身和肩胛稳定要求。',
        v_created, 1);

    v_lin_task_4 := pg_temp.ji_create_ai_task(v_lin, '帮我把四分化计划排成一周课表', v_today - 3, 21,
        NULL, (SELECT id FROM ji_ctx WHERE key = 'lin_plan_0'));
    v_created := pg_temp.ji_ts(v_today - 3, 21, 50);
    PERFORM pg_temp.ji_ai_pair(v_lin_task_4, v_lin,
        '帮我把现有的推、拉、腿和上肢弱项四份计划排成周一到周日的循环周课表，周五晚上经常加班希望休息。',
        '已为你保存 **增肌四分化周课表**：周一推日、周二拉日、周三主动恢复、周四腿日、周五休息日、周六上肢弱项与核心、周日整周恢复。这样推与上肢弱项之间间隔充分，左肩有足够恢复时间，也能避开周五晚间加班冲突。',
        v_created, 1);

    v_su_task_1 := pg_temp.ji_create_ai_task(v_su, '右膝做高脚杯深蹲有点酸', v_today - 14, 21,
        NULL, (SELECT id FROM ji_ctx WHERE key = 'su_plan_0'));
    v_created := pg_temp.ji_ts(v_today - 14, 21, 10);
    PERFORM pg_temp.ji_ai_pair(v_su_task_1, v_su,
        '高脚杯深蹲蹲深一点右膝就酸，我是不是应该完全不做深蹲？',
        '不一定需要完全停止。先把深度控制在大腿接近平行、右膝没有酸胀的位置，保持膝盖与脚尖同向，并用臀中肌弹力带侧走做激活。暂时不要追求更低深度或增加负重。如果疼痛持续、加重，或伴随肿胀和不稳，应停止相关动作并寻求专业评估。',
        v_created, 1);

    v_su_task_2 := pg_temp.ji_create_ai_task(v_su, '聚餐后需要补偿性节食吗？', v_today - 5, 9,
        NULL, NULL);
    v_created := pg_temp.ji_ts(v_today - 5, 9, 20);
    PERFORM pg_temp.ji_ai_pair(v_su_task_2, v_su,
        '昨天和朋友吃了川菜，今天体重高了一点，要不要少吃一餐补回来？',
        '不需要跳过餐次。聚餐后的短期增重常来自钠、碳水带来的水分变化，并不等于脂肪突然增加。今天恢复正常三餐、蛋白质和饮水即可，继续看你的周均重。近几天的轻微回弹不需要通过极端节食纠正，规律训练按身体状态完成就好。',
        v_created, 1);

    SELECT w.id INTO v_workout FROM workout w
    WHERE w.user_id = v_su AND w.status = 2
    ORDER BY w.started_at DESC LIMIT 1;
    v_su_task_3 := pg_temp.ji_create_ai_task(v_su, '看看最近臀腿力量进步', v_today - 1, 20,
        v_workout, (SELECT id FROM ji_ctx WHERE key = 'su_plan_0'));
    v_created := pg_temp.ji_ts(v_today - 1, 20, 40);
    PERFORM pg_temp.ji_ai_pair(v_su_task_3, v_su,
        '帮我总结一下最近臀推和罗马尼亚硬拉的进步，减脂期还能继续加重吗？',
        '你的臀推已从约50kg×12逐步接近67.5kg×10，罗马尼亚硬拉也从35kg×10接近47.5kg×10，说明减脂期仍保留了良好的力量进阶。只要动作稳定、右膝没有不适且每组保留约1次余力，可以继续小幅加重；若睡眠或恢复变差，先维持重量而不是硬追进度。',
        v_created, 1);

    v_su_task_4 := pg_temp.ji_create_ai_task(v_su, '按工作日晚上和周末居家排周课表', v_today - 2, 20,
        NULL, (SELECT id FROM ji_ctx WHERE key = 'su_plan_0'));
    v_created := pg_temp.ji_ts(v_today - 2, 20, 45);
    PERFORM pg_temp.ji_ai_pair(v_su_task_4, v_su,
        '工作日我想隔天晚上去健身房，周日在家做垫上核心和臀部激活，帮我排一份周课表。',
        '已为你保存 **减脂塑形四练周课表**：周一臀腿主导、周三上肢塑形、周五全身代谢与有氧，周二、周四和周六安排恢复日，周日安排居家核心与臀部激活。这样每场力量之间至少隔一天恢复，右膝压力可控，也符合你的作息节奏。',
        v_created, 1);

    INSERT INTO ai_memory (
        id, user_id, source_task_id, content, version, created_at, updated_at
    ) VALUES
        (gen_random_uuid(), v_lin, v_lin_task_1,
         '林致远左肩前束偶有弹响，卧推和推举前需要2组递进热身并避免颈后推举。', 1,
         pg_temp.ji_ts(v_today - 12, 21, 30), pg_temp.ji_ts(v_today - 12, 21, 30)),
        (gen_random_uuid(), v_lin, v_lin_task_1,
         '林致远当前以干净增肌为目标，主力复合动作采用渐进超负荷，第5周主动减载。', 1,
         pg_temp.ji_ts(v_today - 11, 8, 0), pg_temp.ji_ts(v_today - 11, 8, 0)),
        (gen_random_uuid(), v_lin, v_lin_task_2,
         '评估增肌进度时优先看周均重、腰围与训练表现，不根据单日体重波动作极端调整。', 1,
         pg_temp.ji_ts(v_today - 6, 8, 20), pg_temp.ji_ts(v_today - 6, 8, 20)),
        (gen_random_uuid(), v_lin, v_lin_task_3,
         '林致远近期完成杠铃卧推90kg×5，下一次先稳定87.5kg工作组。', 1,
         pg_temp.ji_ts(v_today - 1, 22, 30), pg_temp.ji_ts(v_today - 1, 22, 30)),
        (gen_random_uuid(), v_su, v_su_task_1,
         '苏晚晴右膝深蹲过深时偶有酸胀，训练保持舒适深度并注意膝盖与脚尖同向。', 1,
         pg_temp.ji_ts(v_today - 14, 21, 30), pg_temp.ji_ts(v_today - 14, 21, 30)),
        (gen_random_uuid(), v_su, v_su_task_2,
         '苏晚晴偏好不节食的稳步减脂方式，聚餐后恢复正常饮食，不进行补偿性断食。', 1,
         pg_temp.ji_ts(v_today - 5, 9, 40), pg_temp.ji_ts(v_today - 5, 9, 40)),
        (gen_random_uuid(), v_su, v_su_task_3,
         '苏晚晴臀腿力量在减脂期仍稳定提升，优先小幅加重并保留余力。', 1,
         pg_temp.ji_ts(v_today - 1, 20, 55), pg_temp.ji_ts(v_today - 1, 20, 55)),
        (gen_random_uuid(), v_su, NULL,
         '苏晚晴工作日多在晚间训练，周末可能选择居家垫上核心与臀部激活。', 1,
         pg_temp.ji_ts(v_today - 20, 18, 0), pg_temp.ji_ts(v_today - 20, 18, 0));

    UPDATE ai_task t
    SET updated_at = x.last_entry_at
    FROM (
        SELECT task_id, max(created_at) AS last_entry_at
        FROM ai_task_entry GROUP BY task_id
    ) x
    WHERE t.id = x.task_id;

    FOREACH v_task IN ARRAY ARRAY[v_lin_task_1, v_su_task_1] LOOP
        INSERT INTO ai_notification (
            id, user_id, task_id, operation_id, outcome, content,
            read_at, created_at, updated_at
        )
        SELECT gen_random_uuid(), t.user_id, t.id, gen_random_uuid(), 0,
            '{"title":"小迹已完成操作","completed":["create_training_plan"],"remaining":[],"summary":"已为你保存训练计划，可前往训练页查看"}',
            t.updated_at + interval '10 minutes', t.updated_at + interval '1 minute', t.updated_at + interval '1 minute'
        FROM ai_task t WHERE t.id = v_task;
    END LOOP;

    INSERT INTO ai_notification (
        id, user_id, task_id, operation_id, outcome, content,
        read_at, created_at, updated_at
    )
    SELECT gen_random_uuid(), t.user_id, t.id, gen_random_uuid(), 0,
        '{"title":"小迹已完成操作","completed":["create_training_plan"],"remaining":[],"summary":"已为你保存训练计划，可前往训练页查看"}',
        NULL, least(t.updated_at + interval '2 minutes', now()), least(t.updated_at + interval '2 minutes', now())
    FROM ai_task t WHERE t.id IN (v_lin_task_3, v_su_task_3);

    INSERT INTO ai_notification (
        id, user_id, task_id, operation_id, outcome, content,
        read_at, created_at, updated_at
    )
    SELECT gen_random_uuid(), t.user_id, t.id, gen_random_uuid(), 0,
        '{"title":"小迹已完成周课表排期","completed":["weekly_plan_apply"],"remaining":[],"summary":"已为你保存本周训练课表，可前往训练页查看"}',
        CASE WHEN t.id = v_lin_task_4 THEN least(t.updated_at + interval '15 minutes', now()) ELSE NULL END,
        least(t.updated_at + interval '2 minutes', now()),
        least(t.updated_at + interval '2 minutes', now())
    FROM ai_task t WHERE t.id IN (v_lin_task_4, v_su_task_4);
END;
$$;

COMMIT;

-- 1. 账号核心数据总览。
SELECT
    u.normalized_username AS username,
    (SELECT count(*) FROM training_plan p WHERE p.user_id = u.id) AS plans,
    (SELECT count(*) FROM training_weekly_schedule s WHERE s.user_id = u.id) AS weekly_schedules,
    (SELECT count(*) FROM training_weekly_schedule_day d JOIN training_weekly_schedule s ON s.id = d.schedule_id WHERE s.user_id = u.id AND d.day_type = 0) AS weekly_training_days,
    (SELECT count(*) FROM training_weekly_schedule_day d JOIN training_weekly_schedule s ON s.id = d.schedule_id WHERE s.user_id = u.id AND d.day_type = 1) AS weekly_rest_days,
    (SELECT count(*) FROM workout w WHERE w.user_id = u.id) AS workouts,
    (SELECT count(*) FROM workout w WHERE w.user_id = u.id AND w.status = 2) AS completed,
    (SELECT count(*) FROM workout w WHERE w.user_id = u.id AND w.status = 3) AS ended_early,
    (SELECT count(*) FROM workout w WHERE w.user_id = u.id AND w.status = 4) AS abandoned,
    (SELECT count(*) FROM workout_pause p JOIN workout w ON w.id = p.workout_id WHERE w.user_id = u.id) AS pauses,
    (SELECT count(*) FROM personal_meal_template t WHERE t.user_id = u.id) AS meal_templates,
    (SELECT count(*) FROM meal_entry m WHERE m.user_id = u.id) AS meals,
    (SELECT count(*) FROM meal_entry_item i JOIN meal_entry m ON m.id = i.meal_entry_id WHERE m.user_id = u.id) AS meal_items,
    (SELECT count(*) FROM body_weight_entry b WHERE b.user_id = u.id) AS body_weights,
    (SELECT count(*) FROM personal_exercise e WHERE e.owner_id = u.id) AS personal_exercises,
    (SELECT count(*) FROM exercise_favorite f WHERE f.user_id = u.id) AS favorites,
    (SELECT count(*) FROM ai_task t WHERE t.user_id = u.id AND t.task_type = 2) AS ai_conversations,
    (SELECT count(*) FROM ai_task_entry e WHERE e.user_id = u.id) AS ai_entries,
    (SELECT count(*) FROM ai_memory m WHERE m.user_id = u.id) AS ai_memories,
    (SELECT count(*) FROM ai_notification n WHERE n.user_id = u.id AND n.read_at IS NOT NULL) AS read_notifications,
    (SELECT count(*) FROM ai_notification n WHERE n.user_id = u.id AND n.read_at IS NULL) AS unread_notifications
FROM app_user u
WHERE u.normalized_username IN ('demo_lin', 'demo_su')
ORDER BY u.normalized_username;

-- 训练组状态与组类型分布。
SELECT u.normalized_username AS username, s.status, s.set_type, count(*) AS set_count
FROM app_user u
JOIN workout w ON w.user_id = u.id
JOIN workout_exercise e ON e.workout_id = w.id
JOIN workout_set s ON s.workout_exercise_id = e.id
WHERE u.normalized_username IN ('demo_lin', 'demo_su')
GROUP BY u.normalized_username, s.status, s.set_type
ORDER BY u.normalized_username, s.status, s.set_type;

-- 2. 一致性异常：四项均应返回0。
SELECT 'meal_parent_item_nutrient_mismatch' AS check_name, count(*) AS anomalies
FROM (
    SELECT m.id
    FROM meal_entry m
    JOIN app_user u ON u.id = m.user_id AND u.normalized_username IN ('demo_lin', 'demo_su')
    JOIN meal_entry_item i ON i.meal_entry_id = m.id
    GROUP BY m.id, m.calories_kcal, m.protein_g, m.carbs_g, m.fat_g
    HAVING abs(m.calories_kcal - round(sum(i.calories_kcal), 0)) > 0.2
        OR abs(m.protein_g - round(sum(i.protein_g), 1)) > 0.2
        OR abs(m.carbs_g - round(sum(i.carbs_g), 1)) > 0.2
        OR abs(m.fat_g - round(sum(i.fat_g), 1)) > 0.2
) q
UNION ALL
SELECT 'profile_latest_weight_mismatch', count(*)
FROM app_user u
JOIN user_profile p ON p.user_id = u.id
LEFT JOIN LATERAL (
    SELECT b.weight_kg FROM body_weight_entry b
    WHERE b.user_id = u.id
    ORDER BY b.entry_date DESC, b.created_at DESC LIMIT 1
) b ON true
WHERE u.normalized_username IN ('demo_lin', 'demo_su')
  AND p.weight_kg IS DISTINCT FROM b.weight_kg
UNION ALL
SELECT 'unfinished_workouts', count(*)
FROM workout w JOIN app_user u ON u.id = w.user_id
WHERE u.normalized_username IN ('demo_lin', 'demo_su') AND w.status IN (0, 1)
UNION ALL
SELECT 'warmup_sets_with_rpe', count(*)
FROM workout_set s
JOIN workout_exercise e ON e.id = s.workout_exercise_id
JOIN workout w ON w.id = e.workout_id
JOIN app_user u ON u.id = w.user_id
WHERE u.normalized_username IN ('demo_lin', 'demo_su')
  AND s.set_type = 1 AND s.rpe IS NOT NULL
UNION ALL
SELECT 'weekly_schedule_invalid', count(*)
FROM (
    SELECT u.id
    FROM app_user u
    LEFT JOIN training_weekly_schedule s ON s.user_id = u.id
    LEFT JOIN training_weekly_schedule_day d ON d.schedule_id = s.id
    WHERE u.normalized_username IN ('demo_lin', 'demo_su')
    GROUP BY u.id, s.id
    HAVING s.id IS NULL
        OR count(d.id) <> 7
        OR count(*) FILTER (WHERE d.day_type = 0 AND d.plan_id IS NULL) > 0
        OR count(*) FILTER (WHERE d.day_type = 1 AND d.plan_id IS NOT NULL) > 0
) q;

-- 3. 近28天自适应TDEE门槛：有效记餐、称重与首尾跨度。
WITH daily_nutrition AS (
    SELECT m.user_id, m.meal_date, sum(m.calories_kcal) AS daily_kcal
    FROM meal_entry m
    JOIN app_user u ON u.id = m.user_id
    WHERE u.normalized_username IN ('demo_lin', 'demo_su')
      AND m.meal_date BETWEEN (now() AT TIME ZONE 'Asia/Shanghai')::date - 27
                          AND (now() AT TIME ZONE 'Asia/Shanghai')::date
    GROUP BY m.user_id, m.meal_date
)
SELECT
    u.normalized_username AS username,
    (SELECT count(*) FROM daily_nutrition d WHERE d.user_id = u.id AND d.daily_kcal >= 800) AS valid_meal_days,
    (SELECT round(avg(d.daily_kcal), 0) FROM daily_nutrition d WHERE d.user_id = u.id) AS avg_recorded_kcal,
    (SELECT count(*) FROM body_weight_entry b
     WHERE b.user_id = u.id
       AND b.entry_date BETWEEN (now() AT TIME ZONE 'Asia/Shanghai')::date - 27
                            AND (now() AT TIME ZONE 'Asia/Shanghai')::date) AS weight_count,
    (SELECT max(b.entry_date) - min(b.entry_date) FROM body_weight_entry b
     WHERE b.user_id = u.id
       AND b.entry_date BETWEEN (now() AT TIME ZONE 'Asia/Shanghai')::date - 27
                            AND (now() AT TIME ZONE 'Asia/Shanghai')::date) AS weight_span_days
FROM app_user u
WHERE u.normalized_username IN ('demo_lin', 'demo_su')
ORDER BY u.normalized_username;
