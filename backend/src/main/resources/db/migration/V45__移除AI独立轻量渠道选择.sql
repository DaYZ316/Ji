SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_official_selection
    DROP CONSTRAINT IF EXISTS ai_official_selection_fast_channel_fk,
    DROP CONSTRAINT IF EXISTS ai_official_selection_fast_configured,
    DROP COLUMN IF EXISTS fast_channel_id;

ALTER TABLE ai_selection
    DROP CONSTRAINT IF EXISTS ai_selection_fast_connection_fk,
    DROP CONSTRAINT IF EXISTS ai_selection_fast_source,
    DROP COLUMN IF EXISTS fast_source,
    DROP COLUMN IF EXISTS fast_connection_id;
