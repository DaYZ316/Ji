create table exercise_translation (
    exercise_id uuid not null,
    locale text not null,
    name text not null default '',
    instructions text not null default '',
    tips text not null default '',
    mistakes text not null default '',
    changes text not null default '',
    constraint exercise_translation_pkey primary key (exercise_id, locale),
    constraint exercise_translation_exercise_fk foreign key (exercise_id) references exercise(id) on delete cascade,
    constraint exercise_translation_locale_check check (locale in ('zh-CN', 'en')),
    constraint exercise_translation_name_length check (length(name) <= 160),
    constraint exercise_translation_instructions_length check (length(instructions) <= 5000),
    constraint exercise_translation_tips_length check (length(tips) <= 3000),
    constraint exercise_translation_mistakes_length check (length(mistakes) <= 3000),
    constraint exercise_translation_changes_length check (length(changes) <= 1000)
);

create table exercise_media_translation (
    media_id uuid not null,
    locale text not null,
    caption text not null default '',
    changes text not null default '',
    constraint exercise_media_translation_pkey primary key (media_id, locale),
    constraint exercise_media_translation_media_fk foreign key (media_id) references exercise_media(id) on delete cascade,
    constraint exercise_media_translation_locale_check check (locale in ('zh-CN', 'en')),
    constraint exercise_media_translation_caption_length check (length(caption) <= 200),
    constraint exercise_media_translation_changes_length check (length(changes) <= 1000)
);

alter table exercise_alias add column locale text;
alter table exercise_alias add constraint exercise_alias_locale_check check (locale is null or locale in ('zh-CN', 'en'));

insert into exercise_translation (exercise_id, locale, name, instructions, tips, mistakes, changes)
select id, 'zh-CN', name, instructions, tips, mistakes, changes from exercise where origin = 0;

insert into exercise_translation (exercise_id, locale, name)
select id, 'en', english_name from exercise where origin = 0;

insert into exercise_media_translation (media_id, locale, caption, changes)
select media.id, 'zh-CN', media.caption, media.changes
from exercise_media media join exercise on exercise.id = media.exercise_id
where exercise.origin = 0;
