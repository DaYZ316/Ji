-- 一次性将 V1–V10 的 Flyway 描述改为中文；不是业务迁移，不放入 db/migration。
-- 停止所有使用该数据库的后端，备份历史表，并在当前会话显式选择 schema：
-- SET search_path TO public; -- 本地；生产使用 ji
-- 必须与本次中文文件名配套使用；不要在旧版后端仍运行时执行。
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
LOCK
TABLE flyway_schema_history IN SHARE ROW EXCLUSIVE MODE;

CREATE
TEMP TABLE flyway_description_mapping (
    version text PRIMARY KEY,
    old_description text NOT NULL,
    old_script text NOT NULL,
    description text NOT NULL,
    script text NOT NULL,
    checksum integer NOT NULL
) ON COMMIT DROP;

INSERT INTO flyway_description_mapping
VALUES ('1', 'identity and membership', 'V1__identity_and_membership.sql', '初始化账号与会员',
        'V1__初始化账号与会员.sql', -522550055),
       ('2', 'user role', 'V2__user_role.sql', '增加用户角色', 'V2__增加用户角色.sql', -735155278),
       ('3', 'user profile and status', 'V3__user_profile_and_status.sql', '增加用户资料与账号状态',
        'V3__增加用户资料与账号状态.sql', -1295061432),
       ('4', 'github oauth', 'V4__github_oauth.sql', '接入GitHub授权登录', 'V4__接入GitHub授权登录.sql', -362730367),
       ('5', 'oauth account bindings', 'V5__oauth_account_bindings.sql', '支持通用授权账号绑定',
        'V5__支持通用授权账号绑定.sql', 1146228534),
       ('6', 'exercise library', 'V6__exercise_library.sql', '创建动作库', 'V6__创建动作库.sql', -926507568),
       ('7', 'exercise catalog', 'V7__exercise_catalog.sql', '导入初始动作目录', 'V7__导入初始动作目录.sql',
        -708172983),
       ('8', 'user avatar and oauth profile', 'V8__user_avatar_and_oauth_profile.sql', '增加用户头像与授权公开资料',
        'V8__增加用户头像与授权公开资料.sql', 1834922493),
       ('9', 'profile email', 'V9__profile_email.sql', '增加资料与授权流程邮箱', 'V9__增加资料与授权流程邮箱.sql',
        -403072133),
       ('10', 'onboarding progress', 'V10__onboarding_progress.sql', '增加账号引导进度', 'V10__增加账号引导进度.sql',
        1697112863);

-- 仅接受已知的原始记录或已完成中文化的记录；异常时整批回滚。
DO
$$
BEGIN
    IF
EXISTS (
        SELECT 1
        FROM flyway_schema_history h
        JOIN flyway_description_mapping m ON m.version = h.version
        WHERE h.success IS DISTINCT FROM true
           OR h.type IS DISTINCT FROM 'SQL'
           OR h.checksum IS DISTINCT FROM m.checksum
           OR NOT (
               (h.description = m.old_description AND h.script = m.old_script)
               OR (h.description = m.description AND h.script = m.script)
           )
    ) THEN
        RAISE EXCEPTION 'Flyway 历史与预期不符，已中止中文化；请检查原始脚本、校验和及执行状态。';
END IF;
END
$$;

UPDATE flyway_schema_history h
SET description = m.description,
    script      = m.script FROM flyway_description_mapping m
WHERE h.version = m.version
  AND h.description = m.old_description
  AND h.script = m.old_script;

SELECT h.version, h.description, h.script, h.checksum, h.success
FROM flyway_schema_history h
       JOIN flyway_description_mapping m ON m.version = h.version
ORDER BY h.installed_rank;
COMMIT;
