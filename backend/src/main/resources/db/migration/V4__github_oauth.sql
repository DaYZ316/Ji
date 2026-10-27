alter table app_user
    alter column password_hash drop not null,
    add column github_id bigint unique check (github_id > 0),
    add constraint user_login_method check (password_hash is not null or github_id is not null);

create table github_login_attempt (
    state_hash text primary key,
    verifier_hash text not null,
    return_to text not null,
    expires_at timestamptz not null
);
create index github_login_attempt_expiry_idx on github_login_attempt(expires_at);
