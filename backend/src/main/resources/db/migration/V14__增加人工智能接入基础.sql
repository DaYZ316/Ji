create table ai_connection (
    id uuid primary key,
    user_id uuid not null references app_user(id),
    name text not null,
    base_url text not null,
    model text not null,
    key_version integer not null,
    key_nonce bytea not null,
    key_ciphertext bytea not null,
    checked_at timestamptz,
    checked_model text,
    check_duration_ms bigint,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint ai_connection_name_length check (length(trim(name)) between 1 and 100),
    constraint ai_connection_url_length check (length(base_url) between 1 and 2048),
    constraint ai_connection_model_length check (length(trim(model)) between 1 and 255),
    constraint ai_connection_nonce_length check (octet_length(key_nonce) = 12),
    constraint ai_connection_ciphertext_length check (octet_length(key_ciphertext) > 16),
    constraint ai_connection_key_version check (key_version > 0),
    constraint ai_connection_check_duration check (check_duration_ms is null or check_duration_ms >= 0),
    constraint ai_connection_user_id_unique unique (user_id, id)
);

create table ai_selection (
    user_id uuid primary key references app_user(id),
    source smallint not null,
    connection_id uuid,
    constraint ai_selection_source check ((source = 0 and connection_id is null) or (source = 1 and connection_id is not null)),
    constraint ai_selection_connection_fk foreign key (user_id, connection_id) references ai_connection(user_id, id)
);

create table ai_daily_usage (
    user_id uuid not null references app_user(id),
    usage_date date not null,
    source smallint not null,
    attempts bigint not null default 0,
    successes bigint not null default 0,
    failures bigint not null default 0,
    input_tokens bigint,
    output_tokens bigint,
    primary key (user_id, usage_date, source),
    constraint ai_daily_usage_source check (source in (0, 1)),
    constraint ai_daily_usage_counts check (attempts >= 0 and successes >= 0 and failures >= 0 and successes + failures <= attempts),
    constraint ai_daily_usage_tokens check ((input_tokens is null or input_tokens >= 0) and (output_tokens is null or output_tokens >= 0))
);
create index ai_daily_usage_date_idx on ai_daily_usage(usage_date);

create table ai_daily_budget (
    usage_date date primary key,
    attempts bigint not null default 0,
    constraint ai_daily_budget_attempts check (attempts >= 0)
);
