import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activeSeconds, timerLabel } from '../src/pages/training/timing.ts'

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
