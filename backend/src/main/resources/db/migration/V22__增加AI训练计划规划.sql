set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table ai_plan_session (
    id uuid primary key,
    user_id uuid not null references app_user(id),
    status smallint not null default 0,
    version bigint not null default 0,
    assessment text not null default '{}',
    questions text not null default '[]',
    draft text,
    preview text,
    rationale text not null default '',
    processing_operation_id uuid,
    processing_until timestamptz,
    saved_plan_id uuid references training_plan(id) on delete set null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint ai_plan_session_owner_unique unique(id,user_id),
    constraint ai_plan_session_status_check check(status between 0 and 2),
    constraint ai_plan_session_version_check check(version>=0),
    constraint ai_plan_session_processing_check check((processing_operation_id is null)=(processing_until is null)),
    constraint ai_plan_session_json_check check(jsonb_typeof(assessment::jsonb)='object' and jsonb_typeof(questions::jsonb)='array'),
    constraint ai_plan_session_rationale_check check(length(rationale)<=4000)
);
-- ACTIVE=0, SAVED=1, DISCARDED=2; one resumable planning workspace per owner.
create unique index ai_plan_session_one_open_idx on ai_plan_session(user_id) where status=0;
create index ai_plan_session_cleanup_idx on ai_plan_session(updated_at,id);
create index ai_plan_session_saved_plan_idx on ai_plan_session(saved_plan_id);

create table ai_plan_operation (
    id uuid primary key,
    user_id uuid not null,
    session_id uuid not null,
    kind text not null,
    request_hash text not null,
    status smallint not null default 0,
    message text not null default '',
    response text,
    error_code text,
    error_status smallint,
    error_message_key text,
    created_at timestamptz not null,
    completed_at timestamptz,
    constraint ai_plan_operation_owner_fk foreign key(session_id,user_id)
        references ai_plan_session(id,user_id) on delete cascade,
    constraint ai_plan_operation_hash_check check(length(request_hash)=64),
    constraint ai_plan_operation_status_check check(status between 0 and 2),
    constraint ai_plan_operation_error_check check(error_status is null or error_status between 400 and 599),
    constraint ai_plan_operation_message_check check(length(message)<=4000),
    constraint ai_plan_operation_kind_check check(kind in ('CREATE','TURN','DRAFT','SAVE','DISCARD'))
);
create index ai_plan_operation_session_idx on ai_plan_operation(session_id,created_at,id);
