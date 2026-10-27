alter table app_user
    add column nickname text check (nickname is null or (length(nickname) between 1 and 32 and nickname = trim(nickname))),
    add column status text not null default 'ACTIVE' check (status in ('ACTIVE', 'DISABLED'));

create table user_profile (
    user_id uuid primary key references app_user(id),
    gender text check (gender in ('MALE', 'FEMALE', 'OTHER')),
    birth_date date,
    height_cm numeric(4,1) check (height_cm > 0 and height_cm <= 300),
    weight_kg numeric(6,2) check (weight_kg > 0 and weight_kg <= 1000),
    updated_at timestamptz not null
);

create table user_status_change (
    id uuid primary key,
    change_order bigint generated always as identity,
    user_id uuid not null references app_user(id),
    actor_id uuid not null references app_user(id),
    previous_status text not null check (previous_status in ('ACTIVE', 'DISABLED')),
    status text not null check (status in ('ACTIVE', 'DISABLED')),
    reason text not null check (length(trim(reason)) between 1 and 200),
    created_at timestamptz not null,
    check (previous_status <> status)
);
create index user_status_change_user_time_idx on user_status_change(user_id, created_at desc, change_order desc);
