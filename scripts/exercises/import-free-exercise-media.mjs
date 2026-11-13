import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {revision} from './import-free-exercise-db.mjs'

const local = (path) => new URL(path, import.meta.url)
const readJson = (path) => JSON.parse(readFileSync(local(path), 'utf8'))
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
export const manifest = readJson('free-exercise-media.json')
const migration = local('../../backend/src/main/resources/db/migration/V19__补齐开源动作演示图片.sql')

export function mediaSql(data = manifest) {
  if (data.revision !== revision || data.source !== 'free-exercise-db') throw new Error('Unexpected media source/revision')
  const entries = data.exercises.filter((e) => e.images.length).map((e) => ({
    sourceId: e.sourceId,
    images: e.images.map((m) => m.path)
  }))
  const literal = "'" + JSON.stringify(entries, null, 2).replaceAll("'", "''") + "'"
  return `-- 固定来源版本的本地图片补空；不覆盖已有素材，不修改动作、翻译或个人数据。
set local lock_timeout = '5s';
set local statement_timeout = '60s';
select pg_advisory_xact_lock(106731, 16);
lock table exercise_media in share row exclusive mode;

with incoming as (
    select value->>'sourceId' as source_id,value->'images' as images
    from jsonb_array_elements(${literal}::jsonb)
), filled as (
    insert into exercise_media (id,exercise_id,position,path,caption,source_name,source_url,author,license,license_url,changes)
    select md5(source.exercise_id::text || ':free-exercise-db:media:' || (image.position-1)::text)::uuid,
        source.exercise_id,(image.position-1)::integer,image.path,
        '动作示范 ' || image.position::text,'free-exercise-db / ' || source.source_id,
        'https://raw.githubusercontent.com/yuhonas/free-exercise-db/${revision}/exercises/' || source.source_id || '/' || (image.position-1)::text || '.jpg',
        'free-exercise-db contributors / wrkout','Unlicense','https://unlicense.org/',
        '${data.changes.replaceAll("'", "''")}'
    from incoming join exercise_source source on source.source='free-exercise-db'
        and source.source_id=incoming.source_id and source.revision='${revision}'
    join exercise exercise on exercise.id=source.exercise_id and exercise.origin=0 and exercise.owner_id is null
    cross join lateral jsonb_array_elements_text(incoming.images) with ordinality as image(path,position)
    where not exists (select 1 from exercise_media existing where existing.exercise_id=source.exercise_id)
    order by source.exercise_id,image.position
    on conflict do nothing
    returning exercise_id
)
select count(*) as exercise_images_filled,count(distinct exercise_id) as exercises_with_images_filled from filled;
`
}

export function verifyMedia() {
  const snapshot = readJson('free-exercise-db.json')
  if (JSON.stringify(manifest.exercises.map((e) => e.sourceId).sort()) !== JSON.stringify(snapshot.map((e) => e.id).sort())) throw new Error('Media/text identities differ')
  const credits = readJson('../../frontend/public/exercise-media/free-exercise-db/ATTRIBUTION.json')
  const license = readFileSync(local('free-exercise-db.LICENSE'))
  if (hash(license) !== manifest.licenseSha256 || !license.equals(readFileSync(local('../../frontend/public/exercise-media/free-exercise-db/LICENSE.txt')))) throw new Error('Media license differs')
  if (credits.revision !== revision || credits.license !== 'Unlicense' || credits.changes !== manifest.changes) throw new Error('Incorrect attribution')
  const paths = new Set()
  for (const e of manifest.exercises) {
    for (const [position, m] of e.images.entries()) {
      if (m.sourcePath !== `${e.sourceId}/${position}.jpg` || m.path !== `/exercise-media/free-exercise-db/${e.sourceId}-${position}.webp` || paths.has(m.path)) throw new Error('Invalid or duplicate media path')
      paths.add(m.path)
      const bytes = readFileSync(local('../../frontend/public' + m.path))
      if (hash(bytes) !== m.sha256 || bytes.length !== m.bytes || bytes.toString('ascii', 8, 12) !== 'WEBP') throw new Error('Invalid media: ' + m.path)
      if (!(m.width > 0 && m.width <= 640 && m.height > 0 && m.height <= 640)) throw new Error('Invalid image dimensions')
      const filename = m.path.split('/').at(-1)
      if (credits.images[filename] !== `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${revision}/exercises/${m.sourcePath}`) throw new Error('Missing source attribution')
    }
  }
  if (Object.keys(credits.images).length !== paths.size) throw new Error('Unexpected attribution entries')
  const legacy = Object.values(readJson('media.json')).map((m) => m.path)
  const allowlist = [...new Set([...legacy, ...paths])].sort().join('\n') + '\n'
  if (readFileSync(local('../../backend/src/main/resources/exercises/media-paths.txt'), 'utf8') !== allowlist) throw new Error('Media allowlist differs')
  if (readFileSync(migration, 'utf8') !== mediaSql()) throw new Error('V19 differs from media manifest')
  return {
    exercises: manifest.exercises.length,
    withMedia: manifest.exercises.filter((e) => e.images.length).length,
    images: paths.size,
    bytes: manifest.exercises.flatMap((e) => e.images).reduce((sum, m) => sum + m.bytes, 0)
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  if (process.argv[2] === '--verify') console.log(JSON.stringify(verifyMedia()))
  else if (process.argv[2]) writeFileSync(resolve(process.argv[2]), mediaSql())
  else throw new Error('Expected output SQL path or --verify')
}
