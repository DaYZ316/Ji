import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createReplyPainter } from '../src/pages/training/replyPainter.ts'
import { createReplyScheduler } from './fixtures/replyScheduler.mjs'

function fakeTime() {
  let now = 0,
    id = 0
  const tasks = new Map()
  const set = (fn, delay) => {
    const key = ++id
    tasks.set(key, { fn, at: now + delay })
    return key
  }
  const cancel = (key) => tasks.delete(key)
  return {
    now: () => now,
    set,
    clear: cancel,
    cancel,
    request: (fn) => set(() => fn(now), 16),
    size: () => tasks.size,
    advance(end) {
      for (;;) {
        const first = [...tasks].sort((a, b) => a[1].at - b[1].at)[0]
        if (!first || first[1].at > end) break
        now = first[1].at
        tasks.delete(first[0])
        first[1].fn()
      }
      now = end
    },
  }
}

test('100ms snapshot bursts paint between snapshots without extra Markdown / React publications', () => {
  for (const prefix of ['', '长'.repeat(20000)]) {
    const time = fakeTime(),
      paints = [],
      publications = []
    let previous = prefix
    const painter = createReplyPainter(
      prefix,
      (text) => {
        if (text !== previous) paints.push({ at: time.now(), length: text.length })
        previous = text
      },
      time,
    )
    const scheduler = createReplyScheduler(
      prefix,
      (text) => {
        publications.push(time.now())
        painter.push(text)
      },
      time,
    )
    for (let i = 1; i <= 6; i++) {
      time.advance(i * 100)
      scheduler.push(prefix + '字'.repeat(i * 15))
    }
    time.advance(850)
    assert.equal(publications.length, 6)
    assert.ok(paints.length > 20)
    const regular = paints.filter((item) => item.at >= 150 && item.at <= 650)
    for (let i = 1; i < regular.length; i++) assert.ok(regular[i].at - regular[i - 1].at <= 48)
    assert.equal(previous, prefix + '字'.repeat(90))
    assert.ok(paints.at(-1).at <= 816)
    painter.dispose()
    scheduler.dispose()
    assert.equal(time.size(), 0)
  }
})

test('token-sized arrivals show on the next frame instead of waiting for a large batch', () => {
  const time = fakeTime(),
    seen = []
  const painter = createReplyPainter('', (value) => seen.push({ at: time.now(), value }), time)
  for (let i = 1; i <= 6; i++) {
    painter.push('字'.repeat(i))
    assert.equal(seen.at(-1).value, '字'.repeat(i))
    time.advance(16)
  }
  assert.equal(seen.at(-1).value, '字'.repeat(6))
  assert.equal(time.size(), 0)
  painter.dispose()
})

test('completion, hidden / reduced motion flush, replacement and unmount cancel pending paints', () => {
  const time = fakeTime(),
    seen = []
  const painter = createReplyPainter(
    '历史',
    (value, pending) => seen.push({ value, pending }),
    time,
  )
  painter.push('历史新增'.repeat(8))
  time.advance(32)
  painter.flush()
  assert.deepEqual(seen.at(-1), { value: '历史新增'.repeat(8), pending: false })
  assert.equal(time.size(), 0)
  painter.push('修正')
  assert.equal(seen.at(-1).value, '修正')
  painter.push('修正后继续')
  time.advance(300)
  assert.equal(seen.at(-1).value, '修正后继续')
  painter.push('修正后继续但取消')
  painter.dispose()
  const count = seen.length
  time.advance(1000)
  assert.equal(seen.length, count)
  assert.equal(time.size(), 0)
})

test('the painter keeps extended emoji in one tail and caps recovery backlog', () => {
  const time = fakeTime(),
    seen = []
  const painter = createReplyPainter(
    '训练👨',
    (value, pending, from) => seen.push({ value, pending, from }),
    time,
  )
  painter.push('训练👨\u200d👩\u200d👧 e\u0301')
  assert.equal(seen[0].from, 2)
  time.advance(220)
  assert.equal(seen.at(-1).value, '训练👨\u200d👩\u200d👧 e\u0301')
  for (const { value } of seen) assert.ok(!value.endsWith('\u200d'))
  painter.push('训练👨\u200d👩\u200d👧 e\u0301' + '字'.repeat(5000))
  assert.equal(seen.at(-1).value.length, '训练👨\u200d👩\u200d👧 e\u0301'.length + 5000)
  assert.equal(time.size(), 0)
  painter.dispose()
})
