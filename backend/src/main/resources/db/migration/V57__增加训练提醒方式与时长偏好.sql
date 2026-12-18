SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE training_preference
    ADD COLUMN rest_alert_mode smallint NOT NULL DEFAULT 0,
    ADD COLUMN rest_alert_duration_seconds smallint NOT NULL DEFAULT 15,
    ADD CONSTRAINT training_preference_alert_mode_check CHECK (rest_alert_mode IN (0, 1, 2)),
    ADD CONSTRAINT training_preference_alert_duration_check CHECK (
        rest_alert_duration_seconds = 0 OR rest_alert_duration_seconds BETWEEN 5 AND 120
    );
-- rest_alert_mode: ONCE=0, INTERVAL=1, LOOP=2.
-- rest_alert_duration_seconds: 0=持续至手动关闭, 5..120=自动停止时长(秒).
