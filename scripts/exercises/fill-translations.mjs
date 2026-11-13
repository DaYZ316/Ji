import {readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {prepare} from './import-free-exercise-db.mjs'

export function translationSql(rows) {
  const entries = rows.filter((row) => row.nameZh || row.instructionsZh).map((row) => ({
    sourceId: row.sourceId,
    name: row.nameZh,
    instructions: row.instructionsZh
  }))
  const data = "'" + JSON.stringify(entries, null, 2).replaceAll("'", "''") + "'"
  return `set local lock_timeout = '5s';
set local statement_timeout = '60s';
select pg_advisory_xact_lock(106731, 16);

with incoming as (
    select value->>'sourceId' as source_id, value->>'name' as name, value->>'instructions' as instructions
    from jsonb_array_elements(${data}::jsonb)
), filled as (
    insert into exercise_translation (exercise_id,locale,name,instructions)
    select source.exercise_id,'zh-CN',incoming.name,incoming.instructions
    from incoming join exercise_source source on source.source='free-exercise-db' and source.source_id=incoming.source_id
    join exercise exercise on exercise.id=source.exercise_id and exercise.origin=0 and exercise.owner_id is null
    order by source.exercise_id
    on conflict (exercise_id,locale) do update set
        name=case when btrim(exercise_translation.name)='' then excluded.name else exercise_translation.name end,
        instructions=case when btrim(exercise_translation.instructions)='' then excluded.instructions else exercise_translation.instructions end
    where (btrim(exercise_translation.name)='' and excluded.name<>'')
       or (btrim(exercise_translation.instructions)='' and excluded.instructions<>'')
    returning exercise_id
)
select count(*) as chinese_translation_rows_filled from filled;
`
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const snapshot = JSON.parse(readFileSync(new URL('free-exercise-db.json', import.meta.url), 'utf8'))
  const sql = translationSql(prepare(snapshot).rows)
  if (process.argv[2] === '--verify') {
    if (readFileSync(new URL('../../backend/src/main/resources/db/migration/V18__补齐开源动作中文翻译.sql', import.meta.url), 'utf8') !== sql) throw new Error('V18 does not match reviewed translations')
  } else if (process.argv[2]) {
    writeFileSync(process.argv[2], sql)
  } else {
    throw new Error('Expected output path or --verify')
  }
}
