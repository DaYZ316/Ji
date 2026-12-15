SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE membership_redemption_code
    ADD COLUMN code_plain text,
    ADD CONSTRAINT membership_redemption_code_plain_check
        CHECK (code_plain IS NULL OR char_length(trim(code_plain)) BETWEEN 16 AND 32);

ALTER TABLE ai_point_redemption_code
    ADD COLUMN code_plain text,
    ADD CONSTRAINT ai_point_redemption_code_plain_check
        CHECK (code_plain IS NULL OR char_length(trim(code_plain)) BETWEEN 16 AND 32);
