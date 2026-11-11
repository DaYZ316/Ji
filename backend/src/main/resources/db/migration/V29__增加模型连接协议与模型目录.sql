set local lock_timeout='5s';
set local statement_timeout='30s';

-- Existing connections keep the historical Chat Completions behaviour; new columns carry defaults so an
-- older backend process that is still finishing requests can insert rows during the deployment switch.
alter table ai_connection add column provider text not null default 'custom';
alter table ai_connection add constraint ai_connection_provider_length
    check (length(trim(provider)) between 1 and 40);

alter table ai_connection add column protocol smallint not null default 0;
alter table ai_connection add constraint ai_connection_protocol
    check (protocol in (0, 1, 2));

alter table ai_connection add column model_catalog_url text;
alter table ai_connection add constraint ai_connection_catalog_length
    check (model_catalog_url is null or length(model_catalog_url) between 1 and 2048);
