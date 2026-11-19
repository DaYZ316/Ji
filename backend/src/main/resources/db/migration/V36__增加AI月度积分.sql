set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table ai_daily_usage add column points bigint not null default 0;
alter table ai_daily_usage add constraint ai_daily_usage_points check (points >= 0);
