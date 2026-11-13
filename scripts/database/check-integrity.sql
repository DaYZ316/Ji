-- 只读巡检，适用于 V10 及以后；先在同一会话 SET search_path TO public（本地）或 ji（云端）。
-- 可用 psql -v ON_ERROR_STOP=1 -f 执行；输出规则、总数及最多 20 个记录 ID，不包含个人字段或凭据。
-- 迁移前 v11_* 必须全部为 0；其他规则需人工调查。不得据此自动删改数据。
BEGIN
TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';

WITH violations(rule, record_id) AS (SELECT 'account_without_login_method', u.id::text
                                     FROM app_user u
                                     WHERE u.password_hash IS NULL
                                       AND NOT EXISTS (SELECT 1 FROM oauth_identity i WHERE i.user_id = u.id)
                                     UNION ALL
                                     SELECT 'oauth_session_owner_mismatch', f.id_hash
                                     FROM oauth_flow f
                                            JOIN login_session s ON s.id = f.initiator_session_id
                                     WHERE f.initiator_user_id IS DISTINCT
FROM s.user_id
UNION ALL
SELECT 'future_birth_date', user_id::text
FROM user_profile
WHERE birth_date > CURRENT_DATE
UNION ALL
SELECT 'v11_app_user_avatar_url_length', id::text
FROM app_user
WHERE NOT (char_length(avatar_url) <= 2048)
UNION ALL
SELECT 'v11_user_profile_email_length', user_id::text
FROM user_profile
WHERE NOT (char_length(email) BETWEEN 1 AND 254)
UNION ALL
SELECT 'v11_login_session_version_nonnegative', id::text
FROM login_session
WHERE NOT (version >= 0)
UNION ALL
SELECT 'v11_oauth_flow_field_bounds', id_hash
FROM oauth_flow
WHERE NOT (
  provider ~ '^[a-z][a-z0-9_-]{0,63}$'
        AND char_length(return_to) BETWEEN 1 AND 2048
        AND char_length(profile_name) <= 256
        AND char_length(avatar_url) <= 2048
        AND char_length(profile_url) <= 2048
        AND char_length(email) BETWEEN 1 AND 254
  )
UNION ALL
SELECT 'v11_membership_subscription_reason_length', id::text
FROM membership_subscription
WHERE NOT (char_length(reason) <= 500)
UNION ALL
SELECT 'v11_membership_subscription_revocation_details', id::text
FROM membership_subscription
WHERE NOT (
  (revoked_at IS NULL AND revocation_reason IS NULL)
    OR (revoked_at IS NOT NULL AND revocation_reason IS NOT NULL
    AND char_length(revocation_reason) <= 500 AND revocation_reason ~ '[^[:space:]]')
  )
UNION ALL
SELECT 'v11_exercise_text_bounds', id::text
FROM exercise
WHERE NOT (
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
  )
UNION ALL
SELECT 'v11_exercise_alias_name_bounds', id::text
FROM exercise_alias
WHERE NOT (
  char_length(name) BETWEEN 1 AND 100 AND name ~ '[^[:space:]]'
        AND normalized_name ~ '[^[:space:]]'
  )
UNION ALL
SELECT 'v11_exercise_media_text_bounds', id::text
FROM exercise_media
WHERE NOT (
  char_length(path) <= 300
    AND char_length(caption) BETWEEN 1 AND 200 AND caption ~ '[^[:space:]]'
        AND char_length(source_name) <= 160
        AND char_length(source_url) <= 1000
        AND char_length(author) <= 300
        AND char_length(license) <= 120
        AND char_length(license_url) <= 1000
        AND char_length(changes) <= 1000
  ) ), rules(rule) AS (
    VALUES ('account_without_login_method'), ('oauth_session_owner_mismatch'), ('future_birth_date'),
        ('v11_app_user_avatar_url_length'), ('v11_user_profile_email_length'), ('v11_login_session_version_nonnegative'),
        ('v11_oauth_flow_field_bounds'), ('v11_membership_subscription_reason_length'),
        ('v11_membership_subscription_revocation_details'), ('v11_exercise_text_bounds'),
        ('v11_exercise_alias_name_bounds'), ('v11_exercise_media_text_bounds')
), ranked AS (
    SELECT rule, record_id, row_number() OVER (PARTITION BY rule ORDER BY record_id) AS position FROM violations
)
SELECT r.rule,
       count(v.record_id)                                                                                    AS violation_count,
       coalesce(array_agg(v.record_id ORDER BY v.record_id) FILTER(WHERE v.position <= 20), ARRAY[]::text[]) AS sample_ids
FROM rules r
       LEFT JOIN ranked v USING (rule)
GROUP BY r.rule
ORDER BY r.rule;

COMMIT;
