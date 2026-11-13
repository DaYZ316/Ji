import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {uuid} from './identity.mjs'

export const revision = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5'
const source = 'free-exercise-db'
const local = (name) => new URL(name, import.meta.url)
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const quote = (value) => "'" + String(value).replaceAll("'", "''") + "'"
const muscleCodes = {
  chest: 0,
  lats: 1,
  'middle back': 1,
  'lower back': 1,
  shoulders: 2,
  traps: 2,
  biceps: 3,
  triceps: 4,
  forearms: 5,
  glutes: 6,
  quadriceps: 7,
  hamstrings: 8,
  calves: 9,
  abdominals: 10,
  adductors: 11,
  abductors: 12,
  neck: 14
}
const equipmentCodes = {
  barbell: 0,
  dumbbell: 1,
  cable: 2,
  machine: 4,
  'body only': 5,
  kettlebells: 6,
  bands: 7,
  'medicine ball': 13,
  'exercise ball': 14,
  'foam roll': 16,
  'e-z curl bar': 23,
  other: 24
}
const categoryCodes = {
  strength: 0,
  powerlifting: 0,
  strongman: 0,
  'olympic weightlifting': 0,
  plyometrics: 0,
  cardio: 1,
  stretching: 4
}
const difficultyCodes = {beginner: 0, intermediate: 1, expert: 2}
const clean = (value) => typeof value === 'string' ? value.trim() : ''
const unique = (values) => [...new Set(values)]

export function prepare(raw, mapping = readJson(local('free-exercise-mapping.json')), translations = readJson(local('free-exercise-translations.json'))) {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('Expected a nonempty exercise array')
  const seen = new Map()
  let duplicates = 0
  const rows = []
  for (const item of raw) {
    const id = clean(item.id), name = clean(item.name)
    if (!id || id.length > 200 || !name || name.length > 100) throw new Error('Invalid source id/name')
    if (!(item.category in categoryCodes) || !(item.level in difficultyCodes)) throw new Error('Unknown category/difficulty: ' + id)
    if (item.equipment != null && !(item.equipment in equipmentCodes)) throw new Error('Unknown equipment: ' + id)
    if (!Array.isArray(item.instructions) || !item.instructions.every((step) => typeof step === 'string') || !Array.isArray(item.primaryMuscles) || !item.primaryMuscles.length || !Array.isArray(item.secondaryMuscles)) throw new Error('Invalid instructions/muscles: ' + id)
    const convertMuscles = (values) => unique(values.map((value) => {
      if (!(value in muscleCodes)) throw new Error('Unknown muscle: ' + value)
      return muscleCodes[value]
    }))
    const payload = {
      id,
      name,
      force: item.force ?? null,
      level: item.level,
      mechanic: item.mechanic ?? null,
      equipment: item.equipment ?? null,
      primaryMuscles: item.primaryMuscles,
      secondaryMuscles: item.secondaryMuscles,
      instructions: item.instructions.map(clean).filter(Boolean),
      category: item.category
    }
    if (seen.has(id)) {
      if (seen.get(id) !== JSON.stringify(payload)) throw new Error('Conflicting source ID: ' + id)
      duplicates++
      continue
    }
    seen.set(id, JSON.stringify(payload))
    const old = mapping[id]
    if (old && (!old.id || !old.name || !old.englishName)) throw new Error('Invalid stable legacy mapping: ' + id)
    const zh = translations[id] ?? {}
    const primary = convertMuscles(item.primaryMuscles)
    const secondary = convertMuscles(item.secondaryMuscles).filter((code) => !primary.includes(code))
    const instructions = payload.instructions.join('\n')
    if (instructions.length > 5000 || (zh.name?.length ?? 0) > 100 || (zh.instructions?.length ?? 0) > 5000) throw new Error('Invalid translation/content length: ' + id)
    const device = item.equipment == null ? 25 : equipmentCodes[item.equipment]
    const category = categoryCodes[item.category]
    rows.push({
      sourceId: id,
      targetId: old?.id ?? uuid(source + ':' + id),
      newId: uuid(source + ':' + id),
      legacyEnglishName: old?.englishName ?? null,
      legacyName: old?.name ?? null,
      nameEn: name,
      nameZh: clean(zh.name),
      instructionsEn: instructions,
      instructionsZh: clean(zh.instructions),
      tipsZh: clean(zh.tips),
      mistakesZh: clean(zh.mistakes),
      primary,
      secondary,
      equipment: device,
      category,
      recordType: category === 1 ? 5 : category === 4 || id === 'Plank' ? 3 : device === 5 || device === 25 ? 1 : 0,
      difficulty: difficultyCodes[item.level],
      payload
    })
  }
  for (const id of [...Object.keys(mapping), ...Object.keys(translations)]) if (!seen.has(id)) throw new Error('Mapping/translation has no source: ' + id)
  if (new Set(rows.map((row) => row.targetId)).size !== rows.length) throw new Error('Multiple source records map to the same exercise')
  const mapped = rows.filter((row) => row.legacyName)
  const report = {
    source,
    revision,
    sourceRecords: raw.length,
    imported: rows.length,
    duplicates,
    newExercises: rows.length - mapped.length,
    mappedLegacy: mapped.length,
    translations: {
      chineseNames: rows.filter((row) => row.nameZh).length,
      chineseInstructions: rows.filter((row) => row.instructionsZh).length,
      englishNames: rows.length,
      englishInstructions: rows.filter((row) => row.instructionsEn).length
    },
    missingInstructions: rows.filter((row) => !row.instructionsEn).map((row) => row.sourceId),
    unknownEquipment: rows.filter((row) => row.equipment === 25).length,
    mappings: mapped.map((row) => ({
      sourceId: row.sourceId,
      exerciseId: row.targetId,
      reason: 'Reviewed stable legacy identity; no legacy display content inherited'
    }))
  }
  return {rows, report, snapshot: rows.map((row) => row.payload)}
}

export function importSql(rows, sourceRevision = revision) {
  if (!/^[a-f0-9]{40}$/.test(sourceRevision)) throw new Error('Expected an immutable Git commit SHA')
  const data = quote('[\n' + rows.map((row) => JSON.stringify(row)).join(',\n') + '\n]')
  return `set local lock_timeout = '5s';
set local statement_timeout = '60s';
select pg_advisory_xact_lock(106731, 16);
create temporary table ji_exercise_import on commit drop as
select value as data, (value->>'targetId')::uuid as exercise_id, false as inserted
from jsonb_array_elements(${data}::jsonb);

update ji_exercise_import batch set exercise_id = (batch.data->>'newId')::uuid
where batch.data->>'legacyEnglishName' is not null
and not exists (select 1 from exercise old where old.id=batch.exercise_id and old.origin=0
    and old.english_name=batch.data->>'legacyEnglishName' and old.name=batch.data->>'legacyName');
update ji_exercise_import batch set exercise_id = existing.exercise_id
from exercise_source existing where existing.source='${source}' and existing.source_id=batch.data->>'sourceId';

do $$ begin
    if exists (select 1 from ji_exercise_import batch join exercise existing on existing.id=batch.exercise_id
        where existing.origin<>0 or existing.owner_id is not null) then
        raise exception 'Import would overwrite a custom exercise';
    end if;
end $$;

-- V20+: register identities before writing the official physical library.
-- Keep generation compatible with historical migration fixtures that predate V20.
do $$ begin
    if to_regclass('exercise_identity') is not null then
        if exists(select 1 from ji_exercise_import b join exercise_identity i on i.id=b.exercise_id where i.origin<>0) then
            raise exception 'Import identity belongs to a personal exercise';
        end if;
        insert into exercise_identity(id,origin,owner_id) select exercise_id,0,null from ji_exercise_import on conflict(id) do nothing;
    end if;
end $$;

with added as (
    insert into exercise (id,name,english_name,normalized_name,normalized_english_name,origin,status,category,record_type,instructions,source_name,source_url,author,license,license_url,changes,created_at,updated_at)
    select exercise_id,coalesce(nullif(data->>'nameZh',''),data->>'nameEn'),data->>'nameEn',
        lower(coalesce(nullif(data->>'nameZh',''),data->>'nameEn')),lower(data->>'nameEn'),0,1,(data->>'category')::smallint,(data->>'recordType')::smallint,
        data->>'instructionsEn','free-exercise-db','https://github.com/yuhonas/free-exercise-db/tree/${sourceRevision}',
        'free-exercise-db contributors / wrkout','Unlicense','https://unlicense.org/','Imported text; normalized classifications; no media imported',now(),now()
    from ji_exercise_import on conflict (id) do nothing returning id
) update ji_exercise_import batch set inserted=true from added where batch.exercise_id=added.id;

insert into exercise_source (exercise_id,source,source_id,revision,difficulty,payload)
select exercise_id,'${source}',data->>'sourceId',${quote(sourceRevision)},(data->>'difficulty')::smallint,data->'payload'
from ji_exercise_import on conflict (source,source_id) do nothing;

insert into exercise_translation (exercise_id,locale,name,instructions)
select exercise_id,'en',data->>'nameEn',data->>'instructionsEn' from ji_exercise_import
on conflict (exercise_id,locale) do update set
    name=case when exercise_translation.name='' or exercise_translation.name=(select batch.data->>'legacyEnglishName' from ji_exercise_import batch where batch.exercise_id=excluded.exercise_id) then excluded.name else exercise_translation.name end,
    instructions=case when exercise_translation.instructions='' then excluded.instructions else exercise_translation.instructions end;
insert into exercise_translation (exercise_id,locale,name,instructions,tips,mistakes)
select exercise_id,'zh-CN',data->>'nameZh',data->>'instructionsZh',data->>'tipsZh',data->>'mistakesZh'
from ji_exercise_import where data->>'nameZh'<>'' or data->>'instructionsZh'<>'' or data->>'tipsZh'<>'' or data->>'mistakesZh'<>''
on conflict (exercise_id,locale) do nothing;

insert into exercise_muscle (id,exercise_id,muscle,is_primary)
select md5(batch.exercise_id::text || ':muscle:' || entry.code)::uuid,batch.exercise_id,entry.code::smallint,entry.is_primary
from ji_exercise_import batch cross join lateral (
    select jsonb_array_elements_text(batch.data->'primary') as code,true as is_primary
    union all select jsonb_array_elements_text(batch.data->'secondary'),false
) entry where batch.inserted on conflict (exercise_id,muscle) do nothing;
insert into exercise_equipment (id,exercise_id,equipment)
select md5(exercise_id::text || ':equipment')::uuid,exercise_id,(data->>'equipment')::smallint
from ji_exercise_import where inserted on conflict (exercise_id,equipment) do nothing;
insert into exercise_alias (id,exercise_id,name,normalized_name,locale)
select md5(exercise_id::text || ':source-alias')::uuid,exercise_id,data->>'nameEn',lower(data->>'nameEn'),'en'
from ji_exercise_import on conflict (exercise_id,normalized_name) do nothing;

do $$ declare added integer; mapped integer; total integer; begin
    select count(*),count(*) filter (where inserted),count(*) filter (where exercise_id=(data->>'targetId')::uuid and data->>'legacyEnglishName' is not null)
    into total,added,mapped from ji_exercise_import;
    raise notice 'free-exercise-db: processed=%, inserted=%, mapped legacy=%, retained/repeated=%',total,added,mapped,total-added;
end $$;
`
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2)
  const option = (name) => args.includes(name) ? args[args.indexOf(name) + 1] : undefined
  const input = option('--input') || local('free-exercise-db.json')
  const result = prepare(readJson(input), undefined, option('--translations') ? readJson(option('--translations')) : undefined)
  const sql = importSql(result.rows, option('--revision') || revision)
  result.report.revision = option('--revision') || revision
  if (option('--sql')) writeFileSync(option('--sql'), 'begin;\n' + sql + 'commit;\n')
  if (option('--report')) writeFileSync(option('--report'), JSON.stringify(result.report, null, 2) + '\n')
  if (args.includes('--write-snapshot')) {
    throw new Error('V16 is published and immutable; use --sql and --report for a new import')
  }
  if (args.includes('--verify') && createHash('sha256').update(readFileSync(new URL('../../backend/src/main/resources/db/migration/V16__导入开源动作文本.sql', import.meta.url))).digest('hex') !== 'ebc0913ce15d1963d7e67671ad891f88487e80e0143a1e11a37706412e9d0527') throw new Error('Published V16 migration changed')
  console.log(JSON.stringify({
    ...result.report,
    mappings: undefined,
    retained: undefined,
    sha256: createHash('sha256').update(JSON.stringify(result.snapshot)).digest('hex')
  }, null, 2))
}
