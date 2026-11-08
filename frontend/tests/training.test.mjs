import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activeSeconds, timerLabel } from '../src/pages/training/timing.ts'
import { exerciseName } from '../src/pages/training/exerciseName.ts'

test('saved exercise names follow the display language without changing the snapshot', () => {
  const item = {
    name: 'Barbell Bench Press',
    snapshot: {
      origin: 'SYSTEM',
      englishName: 'Barbell Bench Press',
      translations: {
        'zh-CN': { name: '杠铃卧推' },
        en: { name: 'Bench Press' },
      },
    },
  }
  const saved = structuredClone(item)
  assert.equal(exerciseName(item, 'zh-CN'), '杠铃卧推')
  assert.equal(exerciseName(item, 'en'), 'Bench Press')
  assert.equal(exerciseName(item, 'zh-CN'), '杠铃卧推')
  assert.deepEqual(item, saved)

  item.snapshot.translations['zh-CN'].name = ' '
  assert.equal(exerciseName(item, 'zh-CN'), 'Bench Press')
  item.snapshot.translations.en.name = ''
  assert.equal(exerciseName(item, 'zh-CN'), 'Barbell Bench Press')
  assert.equal(exerciseName({ name: '旧动作', snapshot: { origin: 'SYSTEM' } }, 'en'), '旧动作')
  item.snapshot.origin = 'CUSTOM'
  item.name = '我的卧推'
  assert.equal(exerciseName(item, 'en'), '我的卧推')
})

const start = '2026-11-03T00:00:00Z'
const time = (seconds) => Date.parse(start) + seconds * 1000
const iso = (seconds) => new Date(time(seconds)).toISOString()
const pause = (from, to) => ({
  id: String(from),
  startedAt: iso(from),
  endedAt: to === null ? null : iso(to),
})

test('rest continues beyond its target, across background gaps and refreshes', () => {
  assert.equal(activeSeconds(start, time(120), []), 120)
  assert.equal(timerLabel(90 - activeSeconds(start, time(120), [])), '+00:30')
  assert.equal(activeSeconds(start, time(3600), []), 3600)
  assert.equal(timerLabel(0), '00:00')
})
test('only explicit overlapping pauses are excluded, including an unfinished pause', () => {
  const pauses = [pause(-10, 5), pause(20, 40), pause(80, null)]
  assert.equal(activeSeconds(start, time(100), pauses), 55)
  assert.equal(activeSeconds(start, time(200), pauses), 55)
  assert.equal(activeSeconds(start, time(200), [...pauses.slice(0, 2), pause(80, 150)]), 105)
})
test('an operation before the timer starts cannot produce negative elapsed time', () => {
  assert.equal(activeSeconds(start, time(-10), []), 0)
  assert.equal(timerLabel(3661), '61:01')
})
