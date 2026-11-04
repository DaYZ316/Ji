set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_plan_session rename to ai_task;
alter table ai_plan_operation rename to ai_task_operation;
drop index ai_plan_session_one_open_idx;
alter table ai_task add column task_type smallint not null default 0;
alter table ai_task add column title text not null default '制定训练计划';
alter table ai_task add column workout_id uuid references workout(id) on delete set null;
alter table ai_task add column context_plan_id uuid references training_plan(id) on delete set null;
alter table ai_task add column parent_task_id uuid references ai_task(id) on delete set null;
alter table ai_task add column current_artifact_id uuid;
alter table ai_task add column last_turn_operation_id uuid;
alter table ai_task add constraint ai_task_type_check check(task_type in (0,1));
alter table ai_task add constraint ai_task_title_check check(length(title) between 1 and 100);
alter table ai_task_operation add column stage text not null default 'DONE';
alter table ai_task_operation alter column session_id drop not null;
alter table ai_task_operation add constraint ai_task_operation_user_fk foreign key(user_id) references app_user(id);
alter table ai_task_operation drop constraint ai_plan_operation_kind_check;
alter table ai_task_operation add constraint ai_task_operation_kind_check
    check(kind in ('CREATE','TURN','DRAFT','SAVE','DISCARD','DELETE','MEMORY','MEMORY_UPDATE','MEMORY_DELETE'));
create index ai_task_owner_activity_idx on ai_task(user_id,updated_at desc,id);
create index ai_task_workout_idx on ai_task(workout_id);
create index ai_task_context_plan_idx on ai_task(context_plan_id);
create index ai_task_parent_idx on ai_task(parent_task_id);
create index ai_task_operation_pending_idx on ai_task_operation(created_at,id) where status=0;
create index ai_task_processing_expiry_idx on ai_task(processing_until,id) where processing_operation_id is not null;

create table ai_task_entry (
    id uuid primary key,
    user_id uuid not null,
    task_id uuid not null,
    kind text not null,
    content text not null,
    created_at timestamptz not null,
    constraint ai_task_entry_owner_fk foreign key(task_id,user_id) references ai_task(id,user_id) on delete cascade,
    constraint ai_task_entry_kind_check check(kind in ('USER','ASSISTANT','EDIT','APPLY','CANCEL','MEMORY','ERROR'))
);
create index ai_task_entry_order_idx on ai_task_entry(task_id,created_at,id);

create table ai_artifact_revision (
    id uuid primary key,
    user_id uuid not null,
    task_id uuid not null,
    revision bigint not null,
    source text not null,
    payload text not null,
    created_at timestamptz not null,
    constraint ai_artifact_revision_owner_fk foreign key(task_id,user_id) references ai_task(id,user_id) on delete cascade,
    constraint ai_artifact_revision_number_unique unique(task_id,revision),
    constraint ai_artifact_revision_owner_unique unique(id,task_id),
    constraint ai_artifact_revision_number_check check(revision>=0),
    constraint ai_artifact_revision_source_check check(source in ('MODEL','USER','MIGRATED')),
    constraint ai_artifact_revision_payload_check check(jsonb_typeof(payload::jsonb)='object')
);
alter table ai_task add constraint ai_task_current_artifact_owner_fk foreign key(current_artifact_id,id)
    references ai_artifact_revision(id,task_id) deferrable initially deferred;
create index ai_task_artifact_idx on ai_task(current_artifact_id);

create table ai_memory (
    id uuid primary key,
    user_id uuid not null references app_user(id),
    source_task_id uuid,
    content text not null,
    version bigint not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint ai_memory_source_owner_fk foreign key(source_task_id,user_id) references ai_task(id,user_id) on delete set null(source_task_id),
    constraint ai_memory_content_check check(length(content) between 1 and 1000),
    constraint ai_memory_version_check check(version>=0)
);
create index ai_memory_owner_idx on ai_memory(user_id,updated_at desc,id);
create index ai_memory_source_idx on ai_memory(source_task_id);

-- Preserve original turn and operation UUIDs. Only snapshots that actually exist are imported.
insert into ai_task_entry(id,user_id,task_id,kind,content,created_at)
select id,user_id,session_id,'USER',to_json(message)::text,created_at from ai_task_operation where kind='TURN';
insert into ai_task_entry(id,user_id,task_id,kind,content,created_at)
select gen_random_uuid(),user_id,session_id,'ASSISTANT',response,coalesce(completed_at,created_at)
from ai_task_operation where kind='TURN' and status=1 and response is not null;
insert into ai_artifact_revision(id,user_id,task_id,revision,source,payload,created_at)
select gen_random_uuid(),user_id,session_id,
    row_number() over(partition by session_id order by created_at,id)-1,'MIGRATED',
    jsonb_build_object('legacy',true,'sourceOperationId',id,'draft',response::jsonb->'draft')::text,
    coalesce(completed_at,created_at)
from ai_task_operation where kind='TURN' and status=1 and response is not null
    and jsonb_typeof(response::jsonb->'draft')='object';
insert into ai_artifact_revision(id,user_id,task_id,revision,source,payload,created_at)
select id,user_id,id,version,'MIGRATED',preview,updated_at from ai_task where preview is not null;
update ai_task set current_artifact_id=id where preview is not null;
update ai_task t set last_turn_operation_id=o.id from (
    select distinct on (session_id) session_id,id from ai_task_operation where kind='TURN'
    order by session_id,created_at desc,id desc
) o where t.id=o.session_id;
update ai_task_operation set status=2,error_code='AI_PLANNING_INTERRUPTED',error_status=504,
    error_message_key='problem.ai.AI_PLANNING_INTERRUPTED',completed_at=now() where status=0;
update ai_task set processing_operation_id=null,processing_until=null;

-- Keep the previous application able to finish requests while Render replaces it.
create view ai_plan_session with (security_invoker=true) as
select id,user_id,status,version,assessment,questions,draft,preview,rationale,processing_operation_id,
    processing_until,saved_plan_id,created_at,updated_at from ai_task where task_type=0;
create view ai_plan_operation with (security_invoker=true) as
select id,user_id,session_id,kind,request_hash,status,message,response,error_code,error_status,error_message_key,
    created_at,completed_at from ai_task_operation where session_id is not null;
