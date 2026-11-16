set local lock_timeout='5s';
set local statement_timeout='30s';

create table ai_official_channel (
    id uuid primary key,
    name text not null,
    base_url text not null,
    model text not null,
    provider text not null,
    protocol smallint not null,
    model_catalog_url text,
    key_version integer not null,
    key_nonce bytea not null,
    key_ciphertext bytea not null,
    checked_at timestamptz,
    check_duration_ms bigint,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint ai_official_channel_name_length check (length(trim(name)) between 1 and 100),
    constraint ai_official_channel_url_length check (length(base_url) between 1 and 2048),
    constraint ai_official_channel_model_length check (length(trim(model)) between 1 and 255),
    constraint ai_official_channel_provider_length check (length(trim(provider)) between 1 and 40),
    constraint ai_official_channel_protocol check (protocol in (0, 1, 2)),
    constraint ai_official_channel_catalog_length check (model_catalog_url is null or length(model_catalog_url) between 1 and 2048),
    constraint ai_official_channel_key_version check (key_version > 0),
    constraint ai_official_channel_nonce_length check (octet_length(key_nonce) = 12),
    constraint ai_official_channel_ciphertext_length check (octet_length(key_ciphertext) > 16),
    constraint ai_official_channel_check_duration check (check_duration_ms is null or check_duration_ms >= 0)
);

-- The singleton serializes administrator changes. Until explicitly configured, retain the environment provider.
create table ai_official_selection (
    id integer primary key,
    configured boolean not null default false,
    channel_id uuid,
    constraint ai_official_selection_singleton check (id = 1),
    constraint ai_official_selection_configured check (configured or channel_id is null),
    constraint ai_official_selection_channel_fk foreign key (channel_id) references ai_official_channel(id) on delete restrict
);
insert into ai_official_selection(id) values (1);
