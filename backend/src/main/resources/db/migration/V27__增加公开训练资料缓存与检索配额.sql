set local lock_timeout='5s';
set local statement_timeout='30s';

create table ai_research_cache (
    url_hash text primary key,
    url text not null,
    snapshot text not null,
    content_hash text not null,
    retrieved_at timestamptz not null,
    expires_at timestamptz not null,
    constraint ai_research_cache_hash_check check (url_hash ~ '^[a-f0-9]{64}$' and content_hash ~ '^[a-f0-9]{64}$'),
    constraint ai_research_cache_bounds check (char_length(url) between 1 and 2048 and octet_length(snapshot)<=100000 and expires_at>retrieved_at)
);
create index ai_research_cache_expiry_idx on ai_research_cache(expires_at,url_hash);

-- NULL user_id is the one platform counter for the day; no synthetic user is created.
create table ai_research_daily_usage (
    id uuid primary key,
    user_id uuid references app_user(id),
    usage_date date not null,
    attempts bigint not null default 0,
    constraint ai_research_daily_usage_scope_unique unique nulls not distinct (usage_date,user_id),
    constraint ai_research_daily_usage_attempts_check check (attempts>=0)
);
create index ai_research_daily_usage_user_idx on ai_research_daily_usage(user_id,usage_date);

-- New counters default to zero for existing and new turns. Existing tool results/snapshots remain untouched.
alter table ai_task_operation add column research_searches integer not null default 0;
alter table ai_task_operation add column research_documents integer not null default 0;
alter table ai_task_operation add column research_millis bigint not null default 0;
alter table ai_task_operation add constraint ai_task_operation_research_bounds check (research_searches>=0 and research_documents>=0 and research_millis>=0);
