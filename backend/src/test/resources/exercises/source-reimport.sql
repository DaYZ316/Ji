set local lock_timeout = '5s';
set local statement_timeout = '60s';
select pg_advisory_xact_lock(106731, 16);
create temporary table ji_exercise_import on commit drop as
select value as data, (value->>'targetId')::uuid as exercise_id, false as inserted
from jsonb_array_elements('[
{"sourceId":"3_4_Sit-Up","targetId":"23431b21-a758-54c8-aabd-42f34ed6776e","newId":"23431b21-a758-54c8-aabd-42f34ed6776e","legacyEnglishName":null,"legacyName":null,"nameEn":"3/4 Sit-Up","nameZh":"","instructionsEn":"Lie down on the floor and secure your feet. Your legs should be bent at the knees.\nPlace your hands behind or to the side of your head. You will begin with your back on the ground. This will be your starting position.\nFlex your hips and spine to raise your torso toward your knees.\nAt the top of the contraction your torso should be perpendicular to the ground. Reverse the motion, going only ¾ of the way down.\nRepeat for the recommended amount of repetitions.","instructionsZh":"","tipsZh":"","mistakesZh":"","primary":[10],"secondary":[],"equipment":5,"category":0,"recordType":1,"difficulty":0,"payload":{"id":"3_4_Sit-Up","name":"3/4 Sit-Up","force":"pull","level":"beginner","mechanic":"compound","equipment":"body only","primaryMuscles":["abdominals"],"secondaryMuscles":[],"instructions":["Lie down on the floor and secure your feet. Your legs should be bent at the knees.","Place your hands behind or to the side of your head. You will begin with your back on the ground. This will be your starting position.","Flex your hips and spine to raise your torso toward your knees.","At the top of the contraction your torso should be perpendicular to the ground. Reverse the motion, going only ¾ of the way down.","Repeat for the recommended amount of repetitions."],"category":"strength"}},
{"sourceId":"Barbell_Bench_Press_-_Medium_Grip","targetId":"f71cbe4d-07ba-573f-a93a-afbcc7c85460","newId":"4a329c0e-00b9-5c46-a4c6-874e53eb78ec","legacyEnglishName":"Bench Press","legacyName":"杠铃卧推","nameEn":"Barbell Bench Press - Medium Grip","nameZh":"","instructionsEn":"Lie back on a flat bench. Using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.\nFrom the starting position, breathe in and begin coming down slowly until the bar touches your middle chest.\nAfter a brief pause, push the bar back to the starting position as you breathe out. Focus on pushing the bar using your chest muscles. Lock your arms and squeeze your chest in the contracted position at the top of the motion, hold for a second and then start coming down slowly again. Tip: Ideally, lowering the weight should take about twice as long as raising it.\nRepeat the movement for the prescribed amount of repetitions.\nWhen you are done, place the bar back in the rack.","instructionsZh":"","tipsZh":"","mistakesZh":"","primary":[0],"secondary":[2,4],"equipment":0,"category":0,"recordType":0,"difficulty":0,"payload":{"id":"Barbell_Bench_Press_-_Medium_Grip","name":"Barbell Bench Press - Medium Grip","force":"push","level":"beginner","mechanic":"compound","equipment":"barbell","primaryMuscles":["chest"],"secondaryMuscles":["shoulders","triceps"],"instructions":["Lie back on a flat bench. Using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.","From the starting position, breathe in and begin coming down slowly until the bar touches your middle chest.","After a brief pause, push the bar back to the starting position as you breathe out. Focus on pushing the bar using your chest muscles. Lock your arms and squeeze your chest in the contracted position at the top of the motion, hold for a second and then start coming down slowly again. Tip: Ideally, lowering the weight should take about twice as long as raising it.","Repeat the movement for the prescribed amount of repetitions.","When you are done, place the bar back in the rack."],"category":"strength"}},
{"sourceId":"Barbell_Curl","targetId":"af21b056-e13a-5e08-a477-7af552d5a02f","newId":"21acd209-0e2f-5043-a9a1-db16d6a88c2b","legacyEnglishName":"Biceps Curls With Barbell","legacyName":"杠铃弯举","nameEn":"Barbell Curl","nameZh":"","instructionsEn":"Stand up with your torso upright while holding a barbell at a shoulder-width grip. The palm of your hands should be facing forward and the elbows should be close to the torso. This will be your starting position.\nWhile holding the upper arms stationary, curl the weights forward while contracting the biceps as you breathe out. Tip: Only the forearms should move.\nContinue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second and squeeze the biceps hard.\nSlowly begin to bring the bar back to starting position as your breathe in.\nRepeat for the recommended amount of repetitions.","instructionsZh":"","tipsZh":"","mistakesZh":"","primary":[3],"secondary":[5],"equipment":0,"category":0,"recordType":0,"difficulty":0,"payload":{"id":"Barbell_Curl","name":"Barbell Curl","force":"pull","level":"beginner","mechanic":"isolation","equipment":"barbell","primaryMuscles":["biceps"],"secondaryMuscles":["forearms"],"instructions":["Stand up with your torso upright while holding a barbell at a shoulder-width grip. The palm of your hands should be facing forward and the elbows should be close to the torso. This will be your starting position.","While holding the upper arms stationary, curl the weights forward while contracting the biceps as you breathe out. Tip: Only the forearms should move.","Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second and squeeze the biceps hard.","Slowly begin to bring the bar back to starting position as your breathe in.","Repeat for the recommended amount of repetitions."],"category":"strength"}}
]'::jsonb);

update ji_exercise_import batch set exercise_id = (batch.data->>'newId')::uuid
where batch.data->>'legacyEnglishName' is not null
and not exists (select 1 from exercise old where old.id=batch.exercise_id and old.origin=0
    and old.english_name=batch.data->>'legacyEnglishName' and old.name=batch.data->>'legacyName');
update ji_exercise_import batch set exercise_id = existing.exercise_id
from exercise_source existing where existing.source='free-exercise-db' and existing.source_id=batch.data->>'sourceId';

do $$ begin
    if exists (select 1 from ji_exercise_import batch join exercise existing on existing.id=batch.exercise_id
        where existing.origin<>0 or existing.owner_id is not null) then
        raise exception 'Import would overwrite a custom exercise';
    end if;
end $$;

-- V20+: register identities before writing the official physical library.
-- Keep generation compatible with historical migration fixtures that predate V20.
do $$ begin
    if to_regclass('exercise_identity') is not null then
        if exists(select 1 from ji_exercise_import b join exercise_identity i on i.id=b.exercise_id where i.origin<>0) then
            raise exception 'Import identity belongs to a personal exercise';
        end if;
        insert into exercise_identity(id,origin,owner_id) select exercise_id,0,null from ji_exercise_import on conflict(id) do nothing;
    end if;
end $$;

with added as (
    insert into exercise (id,name,english_name,normalized_name,normalized_english_name,origin,status,category,record_type,instructions,source_name,source_url,author,license,license_url,changes,created_at,updated_at)
    select exercise_id,coalesce(nullif(data->>'nameZh',''),data->>'nameEn'),data->>'nameEn',
        lower(coalesce(nullif(data->>'nameZh',''),data->>'nameEn')),lower(data->>'nameEn'),0,1,(data->>'category')::smallint,(data->>'recordType')::smallint,
        data->>'instructionsEn','free-exercise-db','https://github.com/yuhonas/free-exercise-db/tree/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5',
        'free-exercise-db contributors / wrkout','Unlicense','https://unlicense.org/','Imported text; normalized classifications; no media imported',now(),now()
    from ji_exercise_import on conflict (id) do nothing returning id
) update ji_exercise_import batch set inserted=true from added where batch.exercise_id=added.id;

insert into exercise_source (exercise_id,source,source_id,revision,difficulty,payload)
select exercise_id,'free-exercise-db',data->>'sourceId','f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5',(data->>'difficulty')::smallint,data->'payload'
from ji_exercise_import on conflict (source,source_id) do nothing;

insert into exercise_translation (exercise_id,locale,name,instructions)
select exercise_id,'en',data->>'nameEn',data->>'instructionsEn' from ji_exercise_import
on conflict (exercise_id,locale) do update set
    name=case when exercise_translation.name='' or exercise_translation.name=(select batch.data->>'legacyEnglishName' from ji_exercise_import batch where batch.exercise_id=excluded.exercise_id) then excluded.name else exercise_translation.name end,
    instructions=case when exercise_translation.instructions='' then excluded.instructions else exercise_translation.instructions end;
insert into exercise_translation (exercise_id,locale,name,instructions,tips,mistakes)
select exercise_id,'zh-CN',data->>'nameZh',data->>'instructionsZh',data->>'tipsZh',data->>'mistakesZh'
from ji_exercise_import where data->>'nameZh'<>'' or data->>'instructionsZh'<>'' or data->>'tipsZh'<>'' or data->>'mistakesZh'<>''
on conflict (exercise_id,locale) do nothing;

insert into exercise_muscle (id,exercise_id,muscle,is_primary)
select md5(batch.exercise_id::text || ':muscle:' || entry.code)::uuid,batch.exercise_id,entry.code::smallint,entry.is_primary
from ji_exercise_import batch cross join lateral (
    select jsonb_array_elements_text(batch.data->'primary') as code,true as is_primary
    union all select jsonb_array_elements_text(batch.data->'secondary'),false
) entry where batch.inserted on conflict (exercise_id,muscle) do nothing;
insert into exercise_equipment (id,exercise_id,equipment)
select md5(exercise_id::text || ':equipment')::uuid,exercise_id,(data->>'equipment')::smallint
from ji_exercise_import where inserted on conflict (exercise_id,equipment) do nothing;
insert into exercise_alias (id,exercise_id,name,normalized_name,locale)
select md5(exercise_id::text || ':source-alias')::uuid,exercise_id,data->>'nameEn',lower(data->>'nameEn'),'en'
from ji_exercise_import on conflict (exercise_id,normalized_name) do nothing;

do $$ declare added integer; mapped integer; total integer; begin
    select count(*),count(*) filter (where inserted),count(*) filter (where exercise_id=(data->>'targetId')::uuid and data->>'legacyEnglishName' is not null)
    into total,added,mapped from ji_exercise_import;
    raise notice 'free-exercise-db: processed=%, inserted=%, mapped legacy=%, retained/repeated=%',total,added,mapped,total-added;
end $$;
