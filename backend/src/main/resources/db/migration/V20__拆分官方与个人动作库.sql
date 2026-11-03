set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- Stable identities hold no exercise content. Both physical libraries retain their UUIDs.
create table exercise_identity (
    id uuid primary key,
    origin smallint not null,
    owner_id uuid references app_user(id),
    constraint exercise_identity_origin_check check (origin in (0, 1)),
    constraint exercise_identity_owner_check check ((origin = 0 and owner_id is null) or (origin = 1 and owner_id is not null)),
    constraint exercise_identity_kind_unique unique (id, origin)
);
insert into exercise_identity select id, origin, owner_id from exercise;
create index exercise_identity_owner_idx on exercise_identity(owner_id);

alter table exercise add column copied_from_id uuid references exercise_identity(id);
alter table exercise add column official_source_id uuid references exercise_identity(id);
alter table exercise add column copied_from_name text;
create table personal_exercise (like exercise including all);
alter table personal_exercise add constraint personal_exercise_owner_fk foreign key (owner_id) references app_user(id);
alter table personal_exercise add constraint personal_exercise_identity_fk foreign key (id, origin) references exercise_identity(id, origin);
alter table personal_exercise add constraint personal_exercise_copy_fk foreign key (copied_from_id) references exercise_identity(id);
alter table personal_exercise add constraint personal_exercise_official_source_fk foreign key (official_source_id) references exercise(id);
alter table personal_exercise add constraint personal_exercise_copy_check check (
    (copied_from_id is null and official_source_id is null and copied_from_name is null)
    or (copied_from_id is not null and length(trim(copied_from_name)) between 1 and 160)
);
insert into personal_exercise select * from exercise where origin = 1;

-- Move every content relationship before removing the old personal rows.
do $$
declare relation_name text;
begin
    foreach relation_name in array array['alias', 'muscle', 'equipment', 'media'] loop
        execute format('create table personal_exercise_%s (like exercise_%s including all)', relation_name, relation_name);
        execute format('alter table personal_exercise_%s add constraint personal_exercise_%s_owner_fk foreign key (exercise_id) references personal_exercise(id) on delete cascade', relation_name, relation_name);
        execute format('insert into personal_exercise_%s select r.* from exercise_%s r join personal_exercise p on p.id=r.exercise_id', relation_name, relation_name);
    end loop;
end $$;
create table personal_exercise_media_translation (like exercise_media_translation including all);
alter table personal_exercise_media_translation add constraint personal_exercise_media_translation_fk
    foreign key (media_id) references personal_exercise_media(id) on delete cascade;
insert into personal_exercise_media_translation select t.* from exercise_media_translation t
    join personal_exercise_media m on m.id=t.media_id;
-- Preserve unusual legacy personal translations too; personal display continues using the user's own text.
create table personal_exercise_translation (like exercise_translation including all);
alter table personal_exercise_translation add constraint personal_exercise_translation_fk
    foreign key (exercise_id) references personal_exercise(id) on delete cascade;
insert into personal_exercise_translation select t.* from exercise_translation t join personal_exercise p on p.id=t.exercise_id;

alter table exercise_favorite drop constraint exercise_favorite_exercise_id_fkey;
alter table exercise_favorite add constraint exercise_favorite_identity_fk foreign key (exercise_id) references exercise_identity(id) on delete cascade;
delete from exercise where origin=1;
alter table exercise add constraint exercise_official_only_check check (origin=0 and owner_id is null and copied_from_id is null and official_source_id is null and copied_from_name is null);
alter table exercise add constraint exercise_identity_fk foreign key (id, origin) references exercise_identity(id, origin);
alter table personal_exercise add constraint personal_exercise_only_check check (origin=1 and owner_id is not null and status in (1,2));
create index personal_exercise_copy_idx on personal_exercise(copied_from_id);
create index personal_exercise_source_idx on personal_exercise(official_source_id);
create view exercise_catalog as select * from exercise union all select * from personal_exercise;
create view exercise_alias_catalog as select * from exercise_alias union all select * from personal_exercise_alias;
create view exercise_muscle_catalog as select * from exercise_muscle union all select * from personal_exercise_muscle;
create view exercise_equipment_catalog as select * from exercise_equipment union all select * from personal_exercise_equipment;
create view exercise_media_catalog as select * from exercise_media union all select * from personal_exercise_media;
