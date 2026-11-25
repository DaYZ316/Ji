SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE body_weight_entry
    ALTER COLUMN weight_kg DROP NOT NULL,
    ADD COLUMN body_fat_pct numeric(4, 1),
    ADD COLUMN chest_cm numeric(5, 1),
    ADD COLUMN waist_cm numeric(5, 1),
    ADD COLUMN hip_cm numeric(5, 1),
    ADD COLUMN arm_cm numeric(4, 1),
    ADD COLUMN thigh_cm numeric(5, 1),
    ADD CONSTRAINT body_weight_entry_fat_bounds
        CHECK (body_fat_pct IS NULL OR (body_fat_pct >= 3.0 AND body_fat_pct <= 70.0)),
    ADD CONSTRAINT body_weight_entry_chest_bounds
        CHECK (chest_cm IS NULL OR (chest_cm >= 40.0 AND chest_cm <= 200.0)),
    ADD CONSTRAINT body_weight_entry_waist_bounds
        CHECK (waist_cm IS NULL OR (waist_cm >= 35.0 AND waist_cm <= 200.0)),
    ADD CONSTRAINT body_weight_entry_hip_bounds
        CHECK (hip_cm IS NULL OR (hip_cm >= 45.0 AND hip_cm <= 200.0)),
    ADD CONSTRAINT body_weight_entry_arm_bounds
        CHECK (arm_cm IS NULL OR (arm_cm >= 12.0 AND arm_cm <= 80.0)),
    ADD CONSTRAINT body_weight_entry_thigh_bounds
        CHECK (thigh_cm IS NULL OR (thigh_cm >= 25.0 AND thigh_cm <= 120.0)),
    ADD CONSTRAINT body_weight_entry_has_metric
        CHECK (weight_kg IS NOT NULL
            OR body_fat_pct IS NOT NULL
            OR chest_cm IS NOT NULL
            OR waist_cm IS NOT NULL
            OR hip_cm IS NOT NULL
            OR arm_cm IS NOT NULL
            OR thigh_cm IS NOT NULL);

CREATE TABLE nutrition_weekly_report (
    id                      uuid         PRIMARY KEY,
    user_id                 uuid         NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    week_start_date         date         NOT NULL,
    time_zone               text         NOT NULL,
    status                  smallint     NOT NULL,
    previous_tdee_kcal      integer,
    current_tdee_kcal       integer,
    formula_tdee_kcal       integer      NOT NULL,
    average_intake_kcal     integer,
    trend_weight_start_kg   numeric(5,1),
    trend_weight_end_kg     numeric(5,1),
    weekly_rate_kg          numeric(4,2),
    goal                    smallint     NOT NULL,
    recommended_calories_kcal integer,
    recommended_protein_g   numeric(5,1),
    recommended_carbs_g     numeric(5,1),
    recommended_fat_g       numeric(5,1),
    target_delta_kcal       integer,
    summary_text            text         NOT NULL,
    applied_at              timestamptz,
    dismissed_at            timestamptz,
    version                 bigint       NOT NULL DEFAULT 1,
    created_at              timestamptz  NOT NULL,
    updated_at              timestamptz  NOT NULL,
    CONSTRAINT nutrition_weekly_report_user_week_key UNIQUE (user_id, week_start_date),
    CONSTRAINT nutrition_weekly_report_status_bounds CHECK (status IN (0, 1)),
    CONSTRAINT nutrition_weekly_report_goal_bounds CHECK (goal BETWEEN 0 AND 2),
    CONSTRAINT nutrition_weekly_report_formula_bounds CHECK (formula_tdee_kcal BETWEEN 800 AND 10000),
    CONSTRAINT nutrition_weekly_report_tdee_bounds CHECK (
        (previous_tdee_kcal IS NULL OR previous_tdee_kcal BETWEEN 800 AND 10000)
        AND (current_tdee_kcal IS NULL OR current_tdee_kcal BETWEEN 800 AND 10000)),
    CONSTRAINT nutrition_weekly_report_summary_bounds CHECK (char_length(btrim(summary_text)) BETWEEN 1 AND 500),
    CONSTRAINT nutrition_weekly_report_version_min CHECK (version >= 1)
);
-- status: READY=0, INSUFFICIENT_DATA=1; goal: CUT=0, MAINTAIN=1, BULK=2.

CREATE INDEX nutrition_weekly_report_user_week_idx
    ON nutrition_weekly_report (user_id, week_start_date DESC);
