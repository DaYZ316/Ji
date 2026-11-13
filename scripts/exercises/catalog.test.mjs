import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {buildCatalog, coverage, seedSql, validateCatalog} from './catalog.mjs'
import {manifest as sourceMedia, verifyMedia} from './import-free-exercise-media.mjs'

const catalog = buildCatalog()
test('catalogue contains Chinese, distinct, complete exercises across gym equipment and muscles', () => {
  assert.deepEqual(validateCatalog(catalog), [])
  assert.ok(catalog.length >= 500 && catalog.length <= 800)
  for (const e of catalog) assert.match(e.name, /[\u4e00-\u9fff]/u)
  const report = coverage(catalog)
  assert.equal(report.core, 100)
  for (const equipment of ['BARBELL', 'DUMBBELL', 'SMITH', 'CABLE', 'MACHINE', 'BODYWEIGHT', 'KETTLEBELL', 'BAND']) assert.ok(report.equipment[equipment] >= 10)
  for (const muscle of ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'GLUTES', 'QUADRICEPS', 'HAMSTRINGS', 'CALVES', 'CORE']) assert.ok(report.primaryMuscles[muscle] >= 10)
  for (const category of ['STRENGTH', 'CARDIO', 'WARMUP', 'MOBILITY', 'STRETCHING']) assert.ok(report.categories[category] > 0)
  assert.ok(catalog.find((e) => e.name === '宽握高位下拉').aliases.includes('坐姿下拉'))
})
test('record types distinguish bodyweight, assisted, weighted and timed training', () => {
  const type = (name) => catalog.find((e) => e.name === name).recordType
  assert.equal(type('标准俯卧撑'), 'BODYWEIGHT_REPS')
  assert.equal(type('负重引体向上'), 'WEIGHT_REPS')
  assert.equal(type('器械辅助引体向上'), 'ASSISTED_REPS')
  assert.equal(type('前臂平板支撑'), 'DURATION')
  assert.equal(type('哥本哈根支撑'), 'DURATION')
  assert.equal(type('哑铃农夫行走'), 'WEIGHT_DURATION')
  assert.equal(type('划船机'), 'DISTANCE_DURATION')
})
test('distributed images match attributed manifests, hashes and the server media allowlist', () => {
  const assets = JSON.parse(readFileSync(new URL('./media.json', import.meta.url), 'utf8'))
  const credits = JSON.parse(readFileSync(new URL('../../frontend/public/exercise-media/ATTRIBUTION.json', import.meta.url), 'utf8'))
  for (const asset of Object.values(assets)) {
    const bytes = readFileSync(new URL('../../frontend/public' + asset.path, import.meta.url))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256)
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert.ok(asset.width <= 640 && asset.height <= 640)
    const credit = credits[asset.path.split('/').at(-1)]
    assert.ok(credit.author && credit.license && credit.sourceUrl.startsWith('https:'))
  }
  const allowlist = readFileSync(new URL('../../backend/src/main/resources/exercises/media-paths.txt', import.meta.url), 'utf8').trim().split('\n')
  assert.deepEqual(allowlist, [...new Set([...catalog.flatMap((e) => e.media.map((m) => m.path)), ...sourceMedia.exercises.flatMap((e) => e.images.map((m) => m.path))])].sort())
  const sourceCoverage = verifyMedia()
  assert.equal(sourceCoverage.exercises, 876)
  assert.equal(sourceCoverage.withMedia, 873)
  assert.equal(sourceCoverage.images, 1746)
})
test('initial migration is reproducible and references existing media without runtime downloads', () => {
  const sql = readFileSync(new URL('../../backend/src/main/resources/db/migration/V7__导入初始动作目录.sql', import.meta.url), 'utf8')
  assert.equal(sql, seedSql(catalog))
  assert.doesNotMatch(sql, /on conflict|delete from|truncate|update exercise/iu)
})
