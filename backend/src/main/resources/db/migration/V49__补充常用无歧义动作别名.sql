set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- 为官方动作库补充高频且无歧义的中文语序变体与常用简称别名；
-- 不改动历史迁移（V1–V48），幂等插入并在索引接口及动作搜索中生效。

with incoming(source_id, alias) as (
    values
    ('Face_Pull', '面拉'),
    ('Face_Pull', '龙门架面拉'),
    ('Bent_Over_Barbell_Row', '杠铃俯身划船'),
    ('Reverse_Grip_Bent-Over_Rows', '反握杠铃俯身划船'),
    ('Reverse_Grip_Bent-Over_Rows', '杠铃反握俯身划船'),
    ('Barbell_Bench_Press_-_Medium_Grip', '杠铃平板卧推'),
    ('Barbell_Bench_Press_-_Medium_Grip', '平板杠铃卧推'),
    ('Barbell_Bench_Press_-_Medium_Grip', '杠铃卧推'),
    ('Barbell_Incline_Bench_Press_-_Medium_Grip', '杠铃上斜卧推'),
    ('Barbell_Incline_Bench_Press_-_Medium_Grip', '上斜杠铃卧推'),
    ('Hyperextensions_Back_Extensions', '山羊挺身'),
    ('Dips_-_Chest_Version', '双杠臂屈伸（胸主导）'),
    ('Dips_-_Triceps_Version', '双杠臂屈伸（三头主导）'),
    ('Triceps_Pushdown_-_Rope_Attachment', '绳索下压'),
    ('Triceps_Pushdown_-_Rope_Attachment', '绳索三头下压'),
    ('Triceps_Pushdown_-_V-Bar_Attachment', 'V杆下压'),
    ('Triceps_Pushdown_-_V-Bar_Attachment', 'V型杆下压'),
    ('Wide-Grip_Lat_Pulldown', '宽握高位下拉'),
    ('Wide-Grip_Lat_Pulldown', '宽距高位下拉'),
    ('Band_Assisted_Pull-Up', '弹力带辅助引体')
), inserted as (
    insert into exercise_alias(id, exercise_id, name, normalized_name)
    select gen_random_uuid(), s.exercise_id, incoming.alias, lower(btrim(incoming.alias))
    from incoming
    join exercise_source s on s.source = 'free-exercise-db' and s.source_id = incoming.source_id
    on conflict(exercise_id, normalized_name) do nothing
    returning id
)
select count(*) as aliases_added from inserted;
