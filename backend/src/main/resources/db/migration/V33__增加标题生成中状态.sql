set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_task add column title_generating boolean not null default false;
