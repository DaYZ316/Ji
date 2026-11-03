set local lock_timeout = '5s';
set local statement_timeout = '30s';
create table training_plan (
    id uuid primary key, user_id uuid not null references app_user(id),
    name text not null, notes text not null default '', version bigint not null default 0,
    created_at timestamptz not null, updated_at timestamptz not null,
    constraint training_plan_name_check check (length(trim(name)) between 1 and 100),
    constraint training_plan_notes_check check (length(notes)<=2000),
    constraint training_plan_version_check check (version>=0)
);
create index training_plan_user_idx on training_plan(user_id, updated_at desc, id);
create table training_plan_exercise (
    id uuid primary key, plan_id uuid not null references training_plan(id) on delete cascade,
    exercise_id uuid not null references exercise_identity(id),
    position integer not null, name text not null, record_type smallint not null,
    snapshot text not null, rest_seconds integer not null default 90, notes text not null default '',
    constraint training_plan_exercise_position_check check (position between 0 and 49),
    constraint training_plan_exercise_position_unique unique (plan_id,position),
    constraint training_plan_exercise_type_check check (record_type between 0 and 5),
    constraint training_plan_exercise_rest_check check (rest_seconds between 0 and 3600),
    constraint training_plan_exercise_notes_check check (length(notes)<=1000)
);
create index training_plan_exercise_reference_idx on training_plan_exercise(exercise_id);
create table training_plan_set (
    id uuid primary key, plan_exercise_id uuid not null references training_plan_exercise(id) on delete cascade,
    position integer not null, reps integer, weight numeric(10,3), duration_seconds numeric(12,3), distance_meters numeric(12,3),
    rest_seconds integer,
    constraint training_plan_set_position_check check (position between 0 and 29),
    constraint training_plan_set_position_unique unique (plan_exercise_id,position),
    constraint training_plan_set_values_check check (
        (reps is null or reps between 1 and 100000) and (weight is null or weight between 0 and 100000)
        and (duration_seconds is null or duration_seconds between 0.001 and 604800)
        and (distance_meters is null or distance_meters between 0.001 and 10000000)
        and (rest_seconds is null or rest_seconds between 0 and 3600))
);
create table workout (
    id uuid primary key, user_id uuid not null references app_user(id),
    plan_id uuid references training_plan(id) on delete set null,
    name text not null, notes text not null default '', status smallint not null,
    version bigint not null default 0, started_at timestamptz not null, ended_at timestamptz,
    last_event_at timestamptz not null, received_at timestamptz not null,
    constraint workout_status_check check (status between 0 and 4),
    constraint workout_time_check check (ended_at is null or ended_at>=started_at),
    constraint workout_version_check check (version>=0),
    constraint workout_notes_check check (length(notes)<=2000)
);
-- IN_PROGRESS=0, PAUSED=1, COMPLETED=2, ENDED_EARLY=3, ABANDONED=4.
create unique index workout_one_open_per_user_idx on workout(user_id) where status in (0,1);
create index workout_history_idx on workout(user_id,started_at desc,id);
create index workout_plan_idx on workout(plan_id);
create table workout_exercise (
    id uuid primary key, workout_id uuid not null references workout(id) on delete cascade,
    exercise_id uuid not null references exercise_identity(id),
    position integer not null, name text not null, record_type smallint not null,
    snapshot text not null, rest_seconds integer not null, notes text not null default '',
    constraint workout_exercise_position_check check (position between 0 and 49),
    constraint workout_exercise_position_unique unique (workout_id,position),
    constraint workout_exercise_type_check check (record_type between 0 and 5),
    constraint workout_exercise_rest_check check (rest_seconds between 0 and 3600),
    constraint workout_exercise_notes_check check (length(notes)<=1000)
);
create index workout_exercise_reference_idx on workout_exercise(exercise_id);
create table workout_set (
    id uuid primary key, workout_exercise_id uuid not null references workout_exercise(id) on delete cascade,
    position integer not null, status smallint not null default 0,
    target_reps integer, target_weight numeric(10,3), target_duration_seconds numeric(12,3), target_distance_meters numeric(12,3),
    reps integer, weight numeric(10,3), duration_seconds numeric(12,3), distance_meters numeric(12,3),
    rest_seconds integer not null, started_at timestamptz, completed_at timestamptz,
    constraint workout_set_position_check check (position between 0 and 29),
    constraint workout_set_position_unique unique (workout_exercise_id,position),
    constraint workout_set_status_check check (status between 0 and 4),
    constraint workout_set_time_check check (completed_at is null or started_at is null or completed_at>=started_at),
    constraint workout_set_rest_check check (rest_seconds between 0 and 3600),
    constraint workout_set_values_check check (
        (reps is null or reps between 1 and 100000) and (weight is null or weight between 0 and 100000)
        and (duration_seconds is null or duration_seconds between 0.001 and 604800)
        and (distance_meters is null or distance_meters between 0.001 and 10000000)),
    constraint workout_set_targets_check check (
        (target_reps is null or target_reps between 1 and 100000) and (target_weight is null or target_weight between 0 and 100000)
        and (target_duration_seconds is null or target_duration_seconds between 0.001 and 604800)
        and (target_distance_meters is null or target_distance_meters between 0.001 and 10000000))
);
-- PENDING=0, RUNNING=1, COMPLETED=2, SKIPPED=3.
create table workout_rest (
    id uuid primary key, workout_id uuid not null references workout(id) on delete cascade,
    after_set_id uuid not null references workout_set(id), before_set_id uuid references workout_set(id),
    target_seconds integer not null, started_at timestamptz not null, ended_at timestamptz,
    actual_seconds numeric(12,3),
    constraint workout_rest_target_check check (target_seconds between 0 and 3600),
    constraint workout_rest_time_check check (ended_at is null or ended_at>=started_at),
    constraint workout_rest_actual_check check (actual_seconds is null or actual_seconds>=0)
);
create index workout_rest_workout_idx on workout_rest(workout_id,started_at,id);
create index workout_rest_after_idx on workout_rest(after_set_id);
create index workout_rest_before_idx on workout_rest(before_set_id);
create unique index workout_rest_one_open_idx on workout_rest(workout_id) where ended_at is null;
create table workout_pause (
    id uuid primary key, workout_id uuid not null references workout(id) on delete cascade,
    started_at timestamptz not null, ended_at timestamptz,
    constraint workout_pause_time_check check (ended_at is null or ended_at>=started_at)
);
create index workout_pause_workout_idx on workout_pause(workout_id,started_at,id);
create unique index workout_pause_one_open_idx on workout_pause(workout_id) where ended_at is null;
create table training_operation (
    id uuid primary key, user_id uuid not null references app_user(id),
    resource_id uuid not null, kind text not null, request_hash text not null,
    occurred_at timestamptz not null, received_at timestamptz not null,
    constraint training_operation_hash_check check (length(request_hash)=64)
);
create index training_operation_user_idx on training_operation(user_id);
