SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE training_preference (
    user_id                  uuid        PRIMARY KEY REFERENCES app_user (id) ON DELETE RESTRICT,
    sound_enabled            boolean     NOT NULL DEFAULT true,
    sound_preset             smallint    NOT NULL DEFAULT 0,
    sound_volume             smallint    NOT NULL DEFAULT 75,
    rest_end_enabled         boolean     NOT NULL DEFAULT true,
    countdown_enabled        boolean     NOT NULL DEFAULT true,
    set_complete_enabled     boolean     NOT NULL DEFAULT true,
    workout_complete_enabled boolean     NOT NULL DEFAULT true,
    vibration_enabled        boolean     NOT NULL DEFAULT true,
    version                  bigint      NOT NULL DEFAULT 1,
    updated_at               timestamptz NOT NULL,
    CONSTRAINT training_preference_preset_check CHECK (sound_preset IN (0, 1, 2, 3)),
    CONSTRAINT training_preference_volume_check CHECK (sound_volume BETWEEN 10 AND 100),
    CONSTRAINT training_preference_version_check CHECK (version >= 1)
);
-- sound_preset: CHIME=0, BEEP=1, BELL=2, SOFT=3.
