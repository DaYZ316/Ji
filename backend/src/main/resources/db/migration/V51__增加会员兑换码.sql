SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE membership_redemption_code (
    id uuid PRIMARY KEY,
    code_hash text NOT NULL,
    code_mask text NOT NULL,
    tier smallint NOT NULL,
    duration_days integer,
    status smallint NOT NULL DEFAULT 0,
    batch_note text,
    expires_at timestamptz,
    created_by uuid REFERENCES app_user (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL,
    redeemed_by uuid REFERENCES app_user (id) ON DELETE SET NULL,
    redeemed_at timestamptz,
    revoked_at timestamptz,
    CONSTRAINT membership_redemption_code_hash_uidx UNIQUE (code_hash),
    CONSTRAINT membership_redemption_code_hash_check CHECK (char_length(code_hash) = 64),
    CONSTRAINT membership_redemption_code_mask_check CHECK (char_length(trim(code_mask)) BETWEEN 4 AND 32),
    CONSTRAINT membership_redemption_code_tier_check CHECK (tier BETWEEN 1 AND 3),
    CONSTRAINT membership_redemption_code_duration_check CHECK (
        (tier = 3 AND duration_days IS NULL)
        OR (tier IN (1, 2) AND duration_days BETWEEN 1 AND 3650)
    ),
    CONSTRAINT membership_redemption_code_status_check CHECK (status BETWEEN 0 AND 2),
    CONSTRAINT membership_redemption_code_note_check CHECK (
        batch_note IS NULL OR char_length(trim(batch_note)) BETWEEN 1 AND 200
    ),
    CONSTRAINT membership_redemption_code_redeem_state_check CHECK (
        (status = 1 AND redeemed_at IS NOT NULL)
        OR (status <> 1 AND redeemed_at IS NULL AND redeemed_by IS NULL)
    ),
    CONSTRAINT membership_redemption_code_revoke_state_check CHECK (
        (status = 2 AND revoked_at IS NOT NULL)
        OR (status <> 2 AND revoked_at IS NULL)
    )
);

-- status: ACTIVE=0, REDEEMED=1, REVOKED=2.
CREATE INDEX membership_redemption_code_list_idx
    ON membership_redemption_code (status, created_at DESC, id);
