set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table ai_edit_proposal (
    id uuid primary key,
    user_id uuid not null references app_user (id),
    target_type smallint not null
        constraint ai_edit_proposal_target_type_check check (target_type between 0 and 6),
    target_id uuid,
    target_key text not null
        constraint ai_edit_proposal_target_key_check check (length(btrim(target_key)) > 0 and length(target_key) <= 64),
    target_name text not null
        constraint ai_edit_proposal_target_name_check check (length(target_name) <= 120),
    time_zone text not null
        constraint ai_edit_proposal_time_zone_check check (length(btrim(time_zone)) > 0 and length(time_zone) <= 64),
    base_version bigint not null default 0
        constraint ai_edit_proposal_base_version_check check (base_version >= 0),
    status smallint not null
        constraint ai_edit_proposal_status_check check (status in (0, 1, 2)),
    turn_count smallint not null default 1
        constraint ai_edit_proposal_turn_count_check check (turn_count between 1 and 6),
    summary text not null default ''
        constraint ai_edit_proposal_summary_check check (length(summary) <= 400),
    before_json text not null
        constraint ai_edit_proposal_before_json_check check (jsonb_typeof(before_json::jsonb) = 'object'),
    after_json text
        constraint ai_edit_proposal_after_json_check check (after_json is null or jsonb_typeof(after_json::jsonb) = 'object'),
    diff_json text
        constraint ai_edit_proposal_diff_json_check check (diff_json is null or jsonb_typeof(diff_json::jsonb) = 'array'),
    apply_payload text
        constraint ai_edit_proposal_apply_payload_check check (apply_payload is null or jsonb_typeof(apply_payload::jsonb) = 'object'),
    turns_json text not null
        constraint ai_edit_proposal_turns_json_check check (jsonb_typeof(turns_json::jsonb) = 'array'),
    failure_code text
        constraint ai_edit_proposal_failure_code_check check (failure_code is null or length(failure_code) <= 80),
    expires_at timestamptz not null,
    created_at timestamptz not null,
    updated_at timestamptz not null
);

create unique index ai_edit_proposal_owner_target_uidx
    on ai_edit_proposal (user_id, target_type, target_key);

create index ai_edit_proposal_user_status_idx
    on ai_edit_proposal (user_id, status, updated_at desc);

create index ai_edit_proposal_expires_idx
    on ai_edit_proposal (expires_at);
