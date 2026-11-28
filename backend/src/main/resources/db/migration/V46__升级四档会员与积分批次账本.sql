SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE membership_subscription
    DROP CONSTRAINT membership_subscription_tier_code_check;
ALTER TABLE membership_subscription
    ADD CONSTRAINT membership_subscription_tier_code_check CHECK (tier >= 1 AND tier <= 3);

CREATE TABLE ai_point_grant (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,
    grant_type smallint NOT NULL,
    grant_key text NOT NULL,
    amount bigint NOT NULL,
    remaining bigint NOT NULL,
    effective_at timestamptz NOT NULL,
    expires_at timestamptz NULL,
    created_at timestamptz NOT NULL,
    CONSTRAINT ai_point_grant_type_check CHECK (grant_type >= 0 AND grant_type <= 2),
    CONSTRAINT ai_point_grant_key_check CHECK (char_length(grant_key) BETWEEN 1 AND 120 AND grant_key ~ '[^[:space:]]'),
    CONSTRAINT ai_point_grant_amount_check CHECK (amount > 0),
    CONSTRAINT ai_point_grant_remaining_check CHECK (remaining >= 0 AND remaining <= amount),
    CONSTRAINT ai_point_grant_window_check CHECK (expires_at IS NULL OR expires_at > effective_at),
    CONSTRAINT ai_point_grant_user_key_uidx UNIQUE (user_id, grant_key)
);

CREATE INDEX ai_point_grant_active_idx
    ON ai_point_grant (user_id, expires_at NULLS LAST, created_at, id)
    WHERE remaining > 0;

CREATE INDEX ai_point_grant_cleanup_idx
    ON ai_point_grant (expires_at)
    WHERE expires_at IS NOT NULL;
