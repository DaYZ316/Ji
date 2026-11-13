import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {buildCatalog, uuid} from './catalog.mjs'

const fingerprint = (value) => createHash('md5').update(value).digest('hex')
const quote = (value) => "'" + value.replaceAll("'", "''") + "'"

export function cleanupSql() {
  const catalog = buildCatalog()
  const manifest = catalog.map((row) => ({
    id: row.id,
    name: row.name,
    englishName: row.englishName,
    instructions: fingerprint(row.instructions),
    tips: fingerprint(row.tips),
    mistakes: fingerprint(row.mistakes),
    changes: fingerprint(row.credit.changes)
  }))
  const media = catalog.flatMap((row) => row.media.map((item, position) => uuid(row.id + ':media:' + position)))
  return `set local lock_timeout = '5s';
set local statement_timeout = '60s';
select pg_advisory_xact_lock(106731, 16);
lock table exercise in share row exclusive mode;
lock table exercise_favorite in share row exclusive mode;
create temporary table ji_legacy_seed on commit drop as
select (value->>'id')::uuid as id,value as data from jsonb_array_elements(${quote(JSON.stringify(manifest))}::jsonb);
create unique index on ji_legacy_seed(id);

do $$ declare removed integer; archived integer; begin
    delete from exercise old using ji_legacy_seed seed
    where old.id=seed.id and old.origin=0 and old.owner_id is null
        and not exists (select 1 from exercise_source source where source.exercise_id=old.id)
        and not exists (select 1 from exercise_favorite favorite where favorite.exercise_id=old.id)
        and old.name=seed.data->>'name' and old.english_name=seed.data->>'englishName'
        and md5(old.instructions)=seed.data->>'instructions' and md5(old.tips)=seed.data->>'tips'
        and md5(old.mistakes)=seed.data->>'mistakes'
        and not exists (select 1 from exercise_translation text where text.exercise_id=old.id and (
            (text.locale='zh-CN' and (text.name<>seed.data->>'name' or md5(text.instructions)<>seed.data->>'instructions'
                or md5(text.tips)<>seed.data->>'tips' or md5(text.mistakes)<>seed.data->>'mistakes' or md5(text.changes)<>seed.data->>'changes'))
            or (text.locale='en' and (text.name<>seed.data->>'englishName' or text.instructions<>'' or text.tips<>'' or text.mistakes<>'' or text.changes<>''))
            or text.locale not in ('zh-CN','en')));
    get diagnostics removed = row_count;
    update exercise old set status=2,updated_at=now() from ji_legacy_seed seed
    where old.id=seed.id and old.origin=0 and old.owner_id is null
        and not exists (select 1 from exercise_source source where source.exercise_id=old.id);
    get diagnostics archived = row_count;
    raise notice 'Legacy catalog cleanup: deleted=%, archived referenced/edited=%',removed,archived;
end $$;

update exercise_translation text set
    name=case when text.name=seed.data->>'name' then '' else text.name end,
    instructions=case when md5(text.instructions)=seed.data->>'instructions' then '' else text.instructions end,
    tips=case when md5(text.tips)=seed.data->>'tips' then '' else text.tips end,
    mistakes=case when md5(text.mistakes)=seed.data->>'mistakes' then '' else text.mistakes end,
    changes=case when md5(text.changes)=seed.data->>'changes' then '' else text.changes end
from ji_legacy_seed seed join exercise old on old.id=seed.id
where text.exercise_id=seed.id and text.locale='zh-CN' and old.origin=0 and old.owner_id is null;
delete from exercise_translation text using ji_legacy_seed seed,exercise old
where text.exercise_id=seed.id and old.id=seed.id and old.origin=0 and old.owner_id is null
    and text.locale='zh-CN' and text.name='' and text.instructions='' and text.tips='' and text.mistakes='' and text.changes='';

insert into exercise_alias(id,exercise_id,name,normalized_name,locale)
select md5(seed.id::text || ':legacy-search:' || entry.name)::uuid,seed.id,entry.name,lower(entry.name),entry.locale
from ji_legacy_seed seed join exercise_source source on source.exercise_id=seed.id and source.source='free-exercise-db'
join exercise old on old.id=seed.id and old.origin=0 and old.owner_id is null
cross join lateral (values (seed.data->>'name','zh-CN'),(seed.data->>'englishName','en')) entry(name,locale)
on conflict(exercise_id,normalized_name) do nothing;

update exercise old set
    name=case when old.name=seed.data->>'name' then coalesce(source.payload->>'name',old.english_name) else old.name end,
    normalized_name=case when old.name=seed.data->>'name' then lower(coalesce(source.payload->>'name',old.english_name)) else old.normalized_name end,
    english_name=case when old.english_name=seed.data->>'englishName' then coalesce(source.payload->>'name',old.english_name) else old.english_name end,
    normalized_english_name=case when old.english_name=seed.data->>'englishName' then lower(coalesce(source.payload->>'name',old.english_name)) else old.normalized_english_name end,
    instructions=case when md5(old.instructions)=seed.data->>'instructions' then coalesce(english.instructions,'') else old.instructions end,
    tips=case when md5(old.tips)=seed.data->>'tips' then '' else old.tips end,
    mistakes=case when md5(old.mistakes)=seed.data->>'mistakes' then '' else old.mistakes end,
    updated_at=now()
from ji_legacy_seed seed
left join exercise_source source on source.exercise_id=seed.id and source.source='free-exercise-db'
left join exercise_translation english on english.exercise_id=seed.id and english.locale='en'
where old.id=seed.id and old.origin=0 and old.owner_id is null;

delete from exercise_media media using ji_legacy_seed seed,exercise old
where media.exercise_id=seed.id and old.id=seed.id and old.origin=0 and old.owner_id is null
    and media.id in (${media.map((id) => quote(id) + '::uuid').join(',')});
`
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const sql = cleanupSql()
  const target = new URL('../../backend/src/main/resources/db/migration/V17__清理旧动作与旧译文.sql', import.meta.url)
  if (process.argv.includes('--write')) writeFileSync(target, sql)
  if (process.argv.includes('--verify') && readFileSync(target, 'utf8') !== sql) throw new Error('Legacy cleanup migration differs from the exact seed manifest')
}
