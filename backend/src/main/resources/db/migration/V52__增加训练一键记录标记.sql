set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table workout
    add column quick_logged boolean not null default false;
