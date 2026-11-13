set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_task add column title_attempted boolean not null default true;
alter table ai_task add column title_source smallint;
alter table ai_task add column title_connection_id uuid;
alter table ai_task add column title_model text;
alter table ai_task add constraint ai_task_title_source_check check(title_source in (0, 1));
alter table ai_task add constraint ai_task_title_model_check
    check(title_model is null or length(trim(title_model)) between 1 and 255);
