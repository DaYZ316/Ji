import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { importSql, prepare } from './import-free-exercise-db.mjs'

const snapshot = JSON.parse(readFileSync(new URL('free-exercise-db.json', import.meta.url), 'utf8'))

test('pinned dataset has stable identities, explicit legacy matches and no images', () => {
  const first = prepare(snapshot)
  const again = prepare([...snapshot].reverse())
  assert.equal(first.rows.length, 876)
  assert.equal(first.report.mappedLegacy, 22)
  assert.equal(first.report.retainedLegacy, 683)
  assert.equal(first.report.newExercises, 854)
  assert.equal(first.report.translations.englishInstructions, 871)
  const ids = new Map(again.rows.map((row) => [row.sourceId, row.targetId]))
  for (const row of first.rows) {
    assert.equal(row.targetId, ids.get(row.sourceId))
    assert.equal(Object.hasOwn(row.payload, 'images'), false)
    assert.equal(row.secondary.some((muscle) => row.primary.includes(muscle)), false)
  }
})

test('exact duplicates are removed and conflicting source identities fail', () => {
  const item = snapshot[0]
  assert.equal(prepare([item, item], {}, {}).report.duplicates, 1)
  assert.throws(() => prepare([item, { ...item, name: 'Different movement' }], {}, {}), /Conflicting/)
  assert.throws(() => prepare([{ ...item, equipment: 'unrecognized' }], {}, {}), /equipment/)
  assert.throws(() => prepare([{ ...item, primaryMuscles: ['invented'] }], {}, {}), /muscle/)
})

test('offline translations keep IDs and unknown equipment never becomes bodyweight', () => {
  const item = { ...snapshot[0], equipment: null }
  const plain = prepare([item], {}, {})
  const translated = prepare([item], {}, { [item.id]: { name: '四分之三仰卧起坐', instructions: '人工校订步骤' } })
  assert.equal(plain.rows[0].targetId, translated.rows[0].targetId)
  assert.equal(translated.rows[0].nameZh, '四分之三仰卧起坐')
  assert.equal(translated.rows[0].equipment, 25)
  assert.equal(translated.rows[0].instructionsEn, plain.rows[0].instructionsEn)
})

test('generated migration is pinned and import SQL does not delete exercises', () => {
  const sql = importSql(prepare(snapshot).rows)
  assert.equal(readFileSync(new URL('../../backend/src/main/resources/db/migration/V16__导入开源动作文本.sql', import.meta.url), 'utf8'), sql)
  assert.doesNotMatch(sql, /delete from|truncate table|drop table/i)
  assert.match(sql, /Import would overwrite a custom exercise/)
})
