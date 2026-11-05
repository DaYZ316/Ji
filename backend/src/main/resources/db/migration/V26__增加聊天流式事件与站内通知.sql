set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_task_operation add column confirmation_context text;
alter table ai_task_operation drop constraint ai_task_operation_kind_check;
alter table ai_task_operation add constraint ai_task_operation_kind_check check(kind in
 ('CREATE','TURN','DRAFT','SAVE','DISCARD','DELETE','MEMORY','MEMORY_UPDATE','MEMORY_DELETE','TRUST','TOOL_DECISION','CLIENT_RESULT','AGENT_DEFAULT','CONTINUE','STOP'));
alter table ai_task_entry add column operation_id uuid;
alter table ai_task_entry add constraint ai_task_entry_operation_owner_fk foreign key(operation_id,task_id,user_id)
 references ai_task_operation(id,session_id,user_id) on delete cascade;
create index ai_task_entry_operation_idx on ai_task_entry(operation_id);
alter table ai_tool_call add column assistant_entry_id uuid references ai_task_entry(id) on delete set null;
create index ai_tool_call_entry_idx on ai_tool_call(assistant_entry_id);

create table ai_chat_event (
 id bigint generated always as identity primary key,
 user_id uuid not null references app_user(id),
 task_id uuid,
 operation_id uuid,
 kind text not null,
 payload text not null,
 created_at timestamptz not null,
 constraint ai_chat_event_owner_fk foreign key(task_id,user_id) references ai_task(id,user_id) on delete cascade,
 constraint ai_chat_event_kind_check check(kind in ('TEXT','TOOLS','STATE','NOTIFICATION')),
 constraint ai_chat_event_payload_check check(jsonb_typeof(payload::jsonb)='object')
);
create index ai_chat_event_user_cursor_idx on ai_chat_event(user_id,id);
create index ai_chat_event_task_idx on ai_chat_event(task_id);
create index ai_chat_event_expiry_idx on ai_chat_event(created_at,id);

create table ai_notification (
 id uuid primary key,
 user_id uuid not null references app_user(id),
 task_id uuid,
 operation_id uuid not null unique,
 outcome smallint not null,
 content text not null,
 read_at timestamptz,
 created_at timestamptz not null,
 updated_at timestamptz not null,
 constraint ai_notification_owner_fk foreign key(task_id,user_id) references ai_task(id,user_id) on delete set null(task_id),
 constraint ai_notification_outcome_check check(outcome in (0,1,2)),
 constraint ai_notification_content_check check(jsonb_typeof(content::jsonb)='object')
);
create index ai_notification_owner_order_idx on ai_notification(user_id,created_at desc,id);
create index ai_notification_unread_idx on ai_notification(user_id) where read_at is null;
create index ai_notification_task_idx on ai_notification(task_id);
