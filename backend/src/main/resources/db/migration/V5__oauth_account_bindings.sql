create table oauth_identity (
    id uuid primary key,
    user_id uuid not null references app_user(id),
    provider text not null check (provider ~ '^[a-z][a-z0-9_-]{0,63}$'),
    subject text not null check (length(subject) between 1 and 512),
    display_name text not null check (length(display_name) between 1 and 128),
    created_at timestamptz not null,
    unique (provider, subject),
    unique (user_id, provider)
);

insert into oauth_identity(id, user_id, provider, subject, display_name, created_at)
select gen_random_uuid(), id, 'github', github_id::text, coalesce(nickname, username), created_at
from app_user where github_id is not null;

alter table app_user drop constraint user_login_method, drop column github_id;
drop table github_login_attempt;

create table oauth_flow (
    id_hash text primary key,
    state_hash text not null unique,
    verifier_hash text not null,
    provider text not null,
    purpose text not null check (purpose in ('LOGIN', 'BIND', 'PASSWORD_SETUP')),
    stage text not null check (stage in ('AUTHORIZING', 'EXCHANGING', 'PENDING')),
    subject text check (length(subject) between 1 and 512),
    display_name text check (length(display_name) between 1 and 128),
    return_to text not null,
    initiator_user_id uuid references app_user(id),
    initiator_session_id uuid references login_session(id),
    expires_at timestamptz not null,
    check ((initiator_user_id is null) = (initiator_session_id is null)),
    check (purpose = 'LOGIN' or initiator_user_id is not null),
    check (stage <> 'PENDING' or (subject is not null and display_name is not null))
);
create index oauth_flow_expiry_idx on oauth_flow(expires_at);
create index oauth_flow_initiator_idx on oauth_flow(initiator_user_id);
create index oauth_flow_session_idx on oauth_flow(initiator_session_id);
