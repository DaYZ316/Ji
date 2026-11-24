SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE training_weekly_schedule (
    id          uuid        PRIMARY KEY,
    user_id     uuid        NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    name        text        NOT NULL,
    notes       text        NOT NULL DEFAULT '',
    version     bigint      NOT NULL DEFAULT 1,
    created_at  timestamptz NOT NULL,
    updated_at  timestamptz NOT NULL,
    CONSTRAINT training_weekly_schedule_user_key UNIQUE (user_id),
    CONSTRAINT training_weekly_schedule_name_bounds CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    CONSTRAINT training_weekly_schedule_notes_bounds CHECK (char_length(notes) <= 2000),
    CONSTRAINT training_weekly_schedule_version_min CHECK (version >= 1)
);

CREATE TABLE training_weekly_schedule_day (
    id          uuid     PRIMARY KEY,
    schedule_id uuid     NOT NULL REFERENCES training_weekly_schedule (id) ON DELETE CASCADE,
    day_of_week smallint NOT NULL,
    day_type    smallint NOT NULL,
    plan_id     uuid     REFERENCES training_plan (id) ON DELETE SET NULL,
    label       text     NOT NULL DEFAULT '',
    notes       text     NOT NULL DEFAULT '',
    CONSTRAINT training_weekly_schedule_day_slot_key UNIQUE (schedule_id, day_of_week),
    CONSTRAINT training_weekly_schedule_day_dow_bounds CHECK (day_of_week BETWEEN 1 AND 7),
    CONSTRAINT training_weekly_schedule_day_type_bounds CHECK (day_type BETWEEN 0 AND 1),
    CONSTRAINT training_weekly_schedule_day_rest_no_plan CHECK (day_type <> 1 OR plan_id IS NULL),
    CONSTRAINT training_weekly_schedule_day_label_bounds CHECK (char_length(label) <= 60),
    CONSTRAINT training_weekly_schedule_day_notes_bounds CHECK (char_length(notes) <= 500)
);
-- day_type: TRAINING=0, REST=1.

CREATE INDEX training_weekly_schedule_day_plan_idx
    ON training_weekly_schedule_day (plan_id) WHERE plan_id IS NOT NULL;
