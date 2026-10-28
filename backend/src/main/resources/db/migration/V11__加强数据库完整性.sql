-- 仅增加稳定的数据约束；存量不兼容数据会使迁移回滚，不自动清洗。
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE app_user
    ADD CONSTRAINT app_user_avatar_url_length CHECK (char_length(avatar_url) <= 2048);

ALTER TABLE user_profile
    ADD CONSTRAINT user_profile_email_length CHECK (char_length(email) BETWEEN 1 AND 254);

ALTER TABLE login_session
    ADD CONSTRAINT login_session_version_nonnegative CHECK (version >= 0);
CREATE INDEX login_session_expiry_idx ON login_session(expires_at, id);
CREATE INDEX login_session_revoked_idx ON login_session(revoked_at, id) WHERE revoked_at IS NOT NULL;

ALTER TABLE oauth_flow
    ADD CONSTRAINT oauth_flow_field_bounds CHECK (
        provider ~ '^[a-z][a-z0-9_-]{0,63}$'
        AND char_length(return_to) BETWEEN 1 AND 2048
        AND char_length(profile_name) <= 256
        AND char_length(avatar_url) <= 2048
        AND char_length(profile_url) <= 2048
        AND char_length(email) BETWEEN 1 AND 254
    ),
    DROP CONSTRAINT oauth_flow_initiator_session_id_fkey,
    ADD CONSTRAINT oauth_flow_initiator_session_id_fkey
        FOREIGN KEY (initiator_session_id) REFERENCES login_session(id) ON DELETE CASCADE;

ALTER TABLE membership_subscription
    ADD CONSTRAINT membership_subscription_reason_length CHECK (char_length(reason) <= 500),
    ADD CONSTRAINT membership_subscription_revocation_details CHECK (
        (revoked_at IS NULL AND revocation_reason IS NULL)
        OR (revoked_at IS NOT NULL AND revocation_reason IS NOT NULL
            AND char_length(revocation_reason) <= 500 AND revocation_reason ~ '[^[:space:]]')
    );

ALTER TABLE exercise
    ADD CONSTRAINT exercise_text_bounds CHECK (
        normalized_name ~ '[^[:space:]]'
        AND char_length(english_name) <= 160
        AND char_length(instructions) <= 5000
        AND char_length(tips) <= 3000
        AND char_length(mistakes) <= 3000
        AND char_length(source_name) <= 160
        AND char_length(source_url) <= 1000
        AND char_length(author) <= 300
        AND char_length(license) <= 120
        AND char_length(license_url) <= 1000
        AND char_length(changes) <= 1000
    );

ALTER TABLE exercise_alias
    ADD CONSTRAINT exercise_alias_name_bounds CHECK (
        char_length(name) BETWEEN 1 AND 100 AND name ~ '[^[:space:]]'
        AND normalized_name ~ '[^[:space:]]'
    );

ALTER TABLE exercise_media
    ADD CONSTRAINT exercise_media_text_bounds CHECK (
        char_length(path) <= 300
        AND char_length(caption) BETWEEN 1 AND 200 AND caption ~ '[^[:space:]]'
        AND char_length(source_name) <= 160
        AND char_length(source_url) <= 1000
        AND char_length(author) <= 300
        AND char_length(license) <= 120
        AND char_length(license_url) <= 1000
        AND char_length(changes) <= 1000
    );
