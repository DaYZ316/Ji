create table app_user (
    id uuid primary key,
    username text not null,
    normalized_username text not null unique,
    password_hash text not null,
    created_at timestamptz not null,
    failed_attempts integer not null default 0 check (failed_attempts >= 0),
    locked_until timestamptz,
    constraint username_format check (username ~ '^[A-Za-z0-9_]{3,32}$'),
    constraint username_normalized check (normalized_username = lower(username))
);
create table login_session (
    id uuid primary key,
    user_id uuid not null references app_user(id),
    refresh_hash text not null unique,
    previous_refresh_hash text unique,
    created_at timestamptz not null,
    expires_at timestamptz not null,
    revoked_at timestamptz,
    version bigint not null default 0,
    check (expires_at > created_at)
);
create index login_session_user_idx on login_session(user_id);
create table membership_subscription (
    id uuid primary key,
    user_id uuid not null references app_user(id),
    tier text not null check (tier in ('MEMBER', 'PREMIUM')),
    starts_at timestamptz not null,
    expires_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz not null,
    reason text not null check (length(trim(reason)) > 0),
    revocation_reason text,
    check (expires_at is null or expires_at > starts_at)
);
create index membership_subscription_user_idx on membership_subscription(user_id);
create unique index membership_one_current_idx on membership_subscription(user_id) where revoked_at is null;
