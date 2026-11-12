set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_agent_preference
 add column expand_reasoning boolean not null default false,
 add column expand_tools boolean not null default false,
 add column auto_collapse boolean not null default true;
