set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table ai_workout_report (
    workout_id uuid primary key references workout (id) on delete cascade,
    user_id uuid not null references app_user (id),
    schema_version smallint not null default 1
        constraint ai_workout_report_schema_version_check check (schema_version >= 1),
    payload text not null
        constraint ai_workout_report_payload_check check (length(btrim(payload)) > 0 and length(payload) <= 32000),
    source smallint not null
        constraint ai_workout_report_source_check check (source in (0, 1)),
    model text not null
        constraint ai_workout_report_model_check check (length(btrim(model)) > 0 and length(model) <= 160),
    generated_at timestamptz not null,
    updated_at timestamptz not null
);

create index ai_workout_report_user_generated_idx
    on ai_workout_report (user_id, generated_at desc);
