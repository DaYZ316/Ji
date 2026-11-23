set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table body_weight_entry (
    id uuid primary key,
    user_id uuid not null references app_user(id) on delete restrict,
    entry_date date not null,
    weight_kg numeric(5,1) not null,
    notes text,
    version bigint not null default 1,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint body_weight_entry_user_date_unique unique (user_id, entry_date),
    constraint body_weight_entry_date_floor check (entry_date >= date '2000-01-01'),
    constraint body_weight_entry_weight_bounds check (weight_kg >= 20 and weight_kg <= 500),
    constraint body_weight_entry_notes_bounds check (
        notes is null or (char_length(notes) between 1 and 200 and btrim(notes) <> '')),
    constraint body_weight_entry_version_check check (version >= 1)
);