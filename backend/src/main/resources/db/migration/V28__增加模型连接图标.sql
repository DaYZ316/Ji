set local lock_timeout='5s';
set local statement_timeout='30s';

-- Optional per-connection icon kept as a small image data URI. NULL means the provider mark is used.
alter table ai_connection add column icon_data text;
alter table ai_connection add constraint ai_connection_icon_scheme
    check (icon_data is null or icon_data like 'data:image/%');
alter table ai_connection add constraint ai_connection_icon_size
    check (icon_data is null or char_length(icon_data)<=200000);
