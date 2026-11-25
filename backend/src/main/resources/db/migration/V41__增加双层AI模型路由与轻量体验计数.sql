SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_official_selection
    ADD COLUMN fast_channel_id uuid,
    ADD CONSTRAINT ai_official_selection_fast_configured CHECK (configured OR fast_channel_id IS NULL),
    ADD CONSTRAINT ai_official_selection_fast_channel_fk
        FOREIGN KEY (fast_channel_id) REFERENCES ai_official_channel (id) ON DELETE RESTRICT;

ALTER TABLE ai_selection
    ADD COLUMN fast_source smallint,
    ADD COLUMN fast_connection_id uuid,
    ADD CONSTRAINT ai_selection_fast_source CHECK (
        (fast_source IS NULL AND fast_connection_id IS NULL)
        OR (fast_source = 0 AND fast_connection_id IS NULL)
        OR (fast_source = 1 AND fast_connection_id IS NOT NULL)
    ),
    ADD CONSTRAINT ai_selection_fast_connection_fk
        FOREIGN KEY (user_id, fast_connection_id) REFERENCES ai_connection (user_id, id);

ALTER TABLE ai_daily_usage
    ADD COLUMN fast_attempts bigint NOT NULL DEFAULT 0,
    ADD CONSTRAINT ai_daily_usage_fast_attempts CHECK (fast_attempts >= 0 AND fast_attempts <= attempts);

ALTER TABLE ai_connection_usage
    DROP CONSTRAINT ai_connection_usage_kind,
    ADD CONSTRAINT ai_connection_usage_kind CHECK (request_kind BETWEEN 0 AND 4);
