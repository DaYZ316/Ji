set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table ai_connection_usage (
    user_id uuid not null references app_user(id),
    usage_date date not null,
    source smallint not null,
    connection_key text not null,
    connection_id uuid,
    connection_name text not null default '',
    provider text not null default '',
    model text not null,
    request_kind smallint not null,
    attempts bigint not null default 0,
    successes bigint not null default 0,
    failures bigint not null default 0,
    input_tokens bigint,
    output_tokens bigint,
    unknown_tokens bigint not null default 0,
    deleted boolean not null default false,
    primary key (user_id, usage_date, source, connection_key, model, request_kind),
    constraint ai_connection_usage_source check (source in (0, 1)),
    constraint ai_connection_usage_key check (length(connection_key) between 1 and 64),
    constraint ai_connection_usage_name check (length(connection_name) <= 100),
    constraint ai_connection_usage_provider check (length(provider) <= 40),
    constraint ai_connection_usage_model check (length(trim(model)) between 1 and 255),
    constraint ai_connection_usage_kind check (request_kind between 0 and 3),
    constraint ai_connection_usage_counts check (attempts >= 0 and successes >= 0 and failures >= 0 and successes + failures <= attempts),
    constraint ai_connection_usage_tokens check ((input_tokens is null or input_tokens >= 0) and (output_tokens is null or output_tokens >= 0)),
    constraint ai_connection_usage_unknown check (unknown_tokens >= 0 and unknown_tokens <= attempts)
);
create index ai_connection_usage_owner_date_idx on ai_connection_usage(user_id, usage_date);
create index ai_connection_usage_connection_idx on ai_connection_usage(user_id, connection_id, usage_date);
create index ai_connection_usage_date_idx on ai_connection_usage(usage_date);
