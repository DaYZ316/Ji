alter table app_user add column role text not null default 'USER' check (role in ('USER', 'ADMIN'));
