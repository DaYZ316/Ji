SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE training_mesocycle (
    id                 uuid        PRIMARY KEY,
    user_id            uuid        NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    schedule_id        uuid        REFERENCES training_weekly_schedule (id) ON DELETE SET NULL,
    name               text        NOT NULL,
    goal               text        NOT NULL,
    status             smallint    NOT NULL,
    duration_weeks     smallint    NOT NULL,
    start_date         date        NOT NULL,
    time_zone          text        NOT NULL,
    deload_final_week  boolean     NOT NULL DEFAULT true,
    notes              text        NOT NULL DEFAULT '',
    version            bigint      NOT NULL DEFAULT 1,
    created_at         timestamptz NOT NULL,
    updated_at         timestamptz NOT NULL,
    CONSTRAINT training_mesocycle_name_bounds CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    CONSTRAINT training_mesocycle_goal_bounds CHECK (char_length(btrim(goal)) BETWEEN 1 AND 40),
    CONSTRAINT training_mesocycle_status_bounds CHECK (status IN (0, 1, 2)),
    CONSTRAINT training_mesocycle_duration_bounds CHECK (duration_weeks BETWEEN 4 AND 8),
    CONSTRAINT training_mesocycle_notes_len CHECK (char_length(notes) <= 2000),
    CONSTRAINT training_mesocycle_version_min CHECK (version >= 1)
);
-- status: ACTIVE=0, COMPLETED=1, ARCHIVED=2.

CREATE UNIQUE INDEX training_mesocycle_active_user_idx
    ON training_mesocycle (user_id)
    WHERE status = 0;

CREATE INDEX training_mesocycle_user_updated_idx
    ON training_mesocycle (user_id, updated_at DESC);

CREATE TABLE training_mesocycle_week (
    id                    uuid          PRIMARY KEY,
    mesocycle_id          uuid          NOT NULL REFERENCES training_mesocycle (id) ON DELETE CASCADE,
    week_number           smallint      NOT NULL,
    phase                 smallint      NOT NULL,
    target_rir            numeric(3, 1) NOT NULL,
    volume_multiplier     numeric(3, 2) NOT NULL,
    intensity_multiplier  numeric(3, 2) NOT NULL,
    notes                 text          NOT NULL DEFAULT '',
    CONSTRAINT training_mesocycle_week_num_key UNIQUE (mesocycle_id, week_number),
    CONSTRAINT training_mesocycle_week_num_bounds CHECK (week_number BETWEEN 1 AND 8),
    CONSTRAINT training_mesocycle_week_phase_bounds CHECK (phase IN (0, 1, 2)),
    CONSTRAINT training_mesocycle_week_rir_bounds CHECK (target_rir BETWEEN 0.0 AND 5.0),
    CONSTRAINT training_mesocycle_week_vol_bounds CHECK (volume_multiplier BETWEEN 0.40 AND 1.25),
    CONSTRAINT training_mesocycle_week_int_bounds CHECK (intensity_multiplier BETWEEN 0.50 AND 1.15),
    CONSTRAINT training_mesocycle_week_notes_len CHECK (char_length(notes) <= 500)
);
-- phase: ACCUMULATION=0, INTENSIFICATION=1, DELOAD=2.

CREATE TABLE training_weekly_progression (
    id               uuid        PRIMARY KEY,
    user_id          uuid        NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    week_start_date  date        NOT NULL,
    mesocycle_id     uuid        REFERENCES training_mesocycle (id) ON DELETE SET NULL,
    status           smallint    NOT NULL,
    summary_text     text        NOT NULL,
    suggestions_json text        NOT NULL,
    applied_at       timestamptz,
    dismissed_at     timestamptz,
    version          bigint      NOT NULL DEFAULT 1,
    created_at       timestamptz NOT NULL,
    updated_at       timestamptz NOT NULL,
    CONSTRAINT training_weekly_progression_user_week_key UNIQUE (user_id, week_start_date),
    CONSTRAINT training_weekly_progression_status_bounds CHECK (status IN (0, 1, 2)),
    CONSTRAINT training_weekly_progression_summary_bounds CHECK (char_length(btrim(summary_text)) BETWEEN 1 AND 500),
    CONSTRAINT training_weekly_progression_suggestions_check CHECK (jsonb_typeof(suggestions_json::jsonb) = 'array'),
    CONSTRAINT training_weekly_progression_version_min CHECK (version >= 1)
);
-- status: PENDING=0, APPLIED=1, DISMISSED=2.

CREATE INDEX training_weekly_progression_user_week_idx
    ON training_weekly_progression (user_id, week_start_date DESC);
