set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_task drop constraint ai_task_type_check;
alter table ai_task add constraint ai_task_type_check check(task_type in (0,1,2));
alter table ai_task add column trust_level smallint not null default 1;
alter table ai_task add constraint ai_task_trust_check check(trust_level in (0,1,2));
alter table ai_task_operation add column agent_state text;
alter table ai_task_operation add constraint ai_task_operation_owner_unique unique(id,session_id,user_id);
alter table ai_task_operation drop constraint ai_task_operation_kind_check;
alter table ai_task_operation add constraint ai_task_operation_kind_check check(kind in
 ('CREATE','TURN','DRAFT','SAVE','DISCARD','DELETE','MEMORY','MEMORY_UPDATE','MEMORY_DELETE','TRUST','TOOL_DECISION','CLIENT_RESULT','AGENT_DEFAULT','CONTINUE'));
alter table ai_task_entry drop constraint ai_task_entry_kind_check;
alter table ai_task_entry add constraint ai_task_entry_kind_check check(kind in
 ('USER','ASSISTANT','EDIT','APPLY','CANCEL','MEMORY','ERROR','AGENT_MESSAGE','TOOL'));

create table ai_agent_preference (
 user_id uuid primary key references app_user(id),
 trust_level smallint not null default 1,
 version bigint not null default 0,
 constraint ai_agent_preference_trust_check check(trust_level in (0,1,2)),
 constraint ai_agent_preference_version_check check(version>=0)
);
create table ai_tool_call (
 id uuid primary key,
 user_id uuid not null,
 task_id uuid not null,
 operation_id uuid not null,
 call_id text not null,
 sequence integer not null,
 name text not null,
 arguments text not null,
 preview text,
 manual_evidence text,
 result text,
 state smallint not null default 0,
 revision bigint not null default 0,
 created_at timestamptz not null,
 updated_at timestamptz not null,
 constraint ai_tool_call_owner_fk foreign key(task_id,user_id) references ai_task(id,user_id) on delete cascade,
 constraint ai_tool_call_operation_owner_fk foreign key(operation_id,task_id,user_id) references ai_task_operation(id,session_id,user_id) on delete cascade,
 constraint ai_tool_call_identity_unique unique(operation_id,call_id),
 constraint ai_tool_call_sequence_unique unique(operation_id,sequence),
 constraint ai_tool_call_state_check check(state between 0 and 7),
 constraint ai_tool_call_revision_check check(revision>=0),
 constraint ai_tool_call_arguments_check check(jsonb_typeof(arguments::jsonb)='object'),
 constraint ai_tool_call_name_check check(length(name) between 1 and 80),
 constraint ai_tool_call_call_id_check check(length(call_id) between 1 and 200)
);
create index ai_tool_call_owner_order_idx on ai_tool_call(task_id,created_at,id);
create index ai_tool_call_operation_idx on ai_tool_call(operation_id,created_at,id);
