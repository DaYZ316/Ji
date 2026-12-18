set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_connection
    add column vision_supported boolean not null default false,
    add column vision_checked_at timestamptz;

alter table ai_official_channel
    add column vision_supported boolean not null default false,
    add column vision_checked_at timestamptz;

create table ai_task_image (
    id uuid primary key,
    user_id uuid not null,
    task_id uuid not null,
    entry_id uuid not null,
    operation_id uuid not null,
    position smallint not null,
    media_type text not null,
    image_bytes bytea not null,
    created_at timestamptz not null default now(),
    constraint ai_task_image_task_fk foreign key (task_id, user_id)
        references ai_task (id, user_id) on delete cascade,
    constraint ai_task_image_entry_fk foreign key (entry_id)
        references ai_task_entry (id) on delete cascade,
    constraint ai_task_image_position_check check (position between 0 and 3),
    constraint ai_task_image_media_type_check check (media_type in ('image/jpeg', 'image/png', 'image/webp')),
    constraint ai_task_image_bytes_check check (octet_length(image_bytes) between 1 and 2097152),
    constraint ai_task_image_entry_position_unique unique (entry_id, position)
);

create index ai_task_image_task_idx on ai_task_image (task_id, entry_id, position);
