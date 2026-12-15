SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_point_grant
    DROP CONSTRAINT ai_point_grant_type_check;
ALTER TABLE ai_point_grant
    ADD CONSTRAINT ai_point_grant_type_check CHECK (grant_type >= 0 AND grant_type <= 3);

CREATE TABLE ai_point_redemption_code (
    id uuid PRIMARY KEY,
    code_hash text NOT NULL,
    code_mask text NOT NULL,
    points bigint NOT NULL,
    status smallint NOT NULL DEFAULT 0,
    batch_note text,
    expires_at timestamptz,
    created_by uuid REFERENCES app_user (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL,
    redeemed_by uuid REFERENCES app_user (id) ON DELETE SET NULL,
    redeemed_at timestamptz,
    revoked_at timestamptz,
    CONSTRAINT ai_point_redemption_code_hash_uidx UNIQUE (code_hash),
    CONSTRAINT ai_point_redemption_code_hash_check CHECK (char_length(code_hash) = 64),
    CONSTRAINT ai_point_redemption_code_mask_check CHECK (char_length(trim(code_mask)) BETWEEN 4 AND 32),
    CONSTRAINT ai_point_redemption_code_points_check CHECK (points BETWEEN 100 AND 1000000),
    CONSTRAINT ai_point_redemption_code_status_check CHECK (status BETWEEN 0 AND 2),
    CONSTRAINT ai_point_redemption_code_note_check CHECK (
        batch_note IS NULL OR char_length(trim(batch_note)) BETWEEN 1 AND 200
    ),
    CONSTRAINT ai_point_redemption_code_redeem_state_check CHECK (
        (status = 1 AND redeemed_at IS NOT NULL)
        OR (status <> 1 AND redeemed_at IS NULL AND redeemed_by IS NULL)
    ),
    CONSTRAINT ai_point_redemption_code_revoke_state_check CHECK (
        (status = 2 AND revoked_at IS NOT NULL)
        OR (status <> 2 AND revoked_at IS NULL)
    )
);

-- status: ACTIVE=0, REDEEMED=1, REVOKED=2.
CREATE INDEX ai_point_redemption_code_list_idx
    ON ai_point_redemption_code (status, created_at DESC, id);
