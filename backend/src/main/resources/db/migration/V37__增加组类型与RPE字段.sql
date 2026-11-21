set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table training_plan_set
    add column set_type smallint not null default 0,
    add column rpe numeric(3,1),
    add constraint training_plan_set_type_check check (set_type between 0 and 3),
    add constraint training_plan_set_rpe_check check (rpe is null or (rpe between 5.0 and 10.0));

alter table workout_set
    add column set_type smallint not null default 0,
    add column rpe numeric(3,1),
    add constraint workout_set_type_check check (set_type between 0 and 3),
    add constraint workout_set_rpe_check check (rpe is null or (rpe between 5.0 and 10.0));
