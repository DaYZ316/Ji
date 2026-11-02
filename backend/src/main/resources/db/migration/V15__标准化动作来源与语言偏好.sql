set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table exercise_source (
    exercise_id uuid not null,
    source text not null,
    source_id text not null,
    revision text not null,
    difficulty smallint,
    payload jsonb not null,
    imported_at timestamptz not null default now(),
    constraint exercise_source_pkey primary key (source, source_id),
    constraint exercise_source_exercise_unique unique (exercise_id),
    constraint exercise_source_exercise_fk foreign key (exercise_id) references exercise(id),
    constraint exercise_source_name_check check (length(trim(source)) between 1 and 80),
    constraint exercise_source_id_check check (length(trim(source_id)) between 1 and 200),
    constraint exercise_source_revision_check check (length(trim(revision)) between 1 and 80),
    constraint exercise_source_difficulty_check check (difficulty between 0 and 2),
    constraint exercise_source_payload_check check (jsonb_typeof(payload) = 'object')
);

alter table exercise_muscle drop constraint exercise_muscle_muscle_code_check;
alter table exercise_muscle add constraint exercise_muscle_muscle_code_check check (muscle between 0 and 14);
alter table exercise_equipment drop constraint exercise_equipment_equipment_code_check;
alter table exercise_equipment add constraint exercise_equipment_equipment_code_check check (equipment between 0 and 25);
alter table exercise_translation drop constraint exercise_translation_locale_check;
alter table exercise_translation add constraint exercise_translation_locale_check check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$');
alter table exercise_media_translation drop constraint exercise_media_translation_locale_check;
alter table exercise_media_translation add constraint exercise_media_translation_locale_check check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$');
alter table exercise_alias drop constraint exercise_alias_locale_check;
alter table exercise_alias add constraint exercise_alias_locale_check check (locale is null or locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$');

alter table app_user add column locale text;
alter table app_user add constraint app_user_locale_check check (locale in ('zh-CN', 'en-US'));

create index exercise_translation_name_idx on exercise_translation(lower(name), exercise_id);

update exercise_translation text set name=exercise.name,instructions=exercise.instructions,tips=exercise.tips,mistakes=exercise.mistakes,changes=exercise.changes
from exercise where exercise.id=text.exercise_id and text.locale='zh-CN' and exercise.origin=0;
