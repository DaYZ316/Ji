set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- 历史账号不推断训练偏好；NULL 表示尚未填写，明确没有限制需由本人填写。
alter table user_profile
    add column training_goal text,
    add column training_experience smallint,
    add column training_location text,
    add column training_limitations text,
    add constraint user_profile_training_goal_check check (training_goal is null or (length(training_goal) between 1 and 200 and btrim(training_goal) <> '')),
    add constraint user_profile_training_experience_check check (training_experience between 0 and 2),
    add constraint user_profile_training_location_check check (training_location is null or (length(training_location) between 1 and 200 and btrim(training_location) <> '')),
    add constraint user_profile_training_limitations_check check (training_limitations is null or (length(training_limitations) between 1 and 500 and btrim(training_limitations) <> ''));

comment on column user_profile.training_goal is '本人填写的主要训练目标；缺省不推断';
comment on column user_profile.training_experience is '训练经验：0 刚开始、1 有一定经验、2 长期规律训练';
comment on column user_profile.training_location is '常用训练场景，例如家里、健身房、户外；不等同于具体器械清单';
comment on column user_profile.training_limitations is '本人填写的长期训练限制；NULL 不等于没有限制';
