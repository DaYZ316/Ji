import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLivePainter } from '../src/pages/training/livePainter.ts'

function scheduler() {
  let id = 0
  const queue = new Map()
  return {
    frames: {
      request(callback) {
        const key = ++id
        queue.set(key, callback)
        return key
      },
      cancel(key) {
        queue.delete(key)
      },
    },
    run() {
      const pending = [...queue.entries()]
      queue.clear()
      for (const [, callback] of pending) callback()
      return pending.length
    },
    size: () => queue.size,
  }
}
function host() {
  return { textContent: '' }
}

test('a token-sized arrival is painted on the next frame', () => {
  const node = host()
  const time = scheduler()
  let grown = 0
  const painter = createLivePainter(node, { frames: time.frames, onGrow: () => grown++ })
  painter.push('你')
  assert.equal(node.textContent, '')
  assert.equal(time.run(), 1)
  assert.equal(node.textContent, '你')
  assert.equal(grown, 1)
  assert.equal(time.size(), 0)
})

test('a large burst catches up over several frames without dropping text', () => {
  const node = host()
  const time = scheduler()
  const target = '一'.repeat(120)
  const painter = createLivePainter(node, { frames: time.frames })
  painter.push(target)
  let rendered = 1
  while (time.size() > 0 && rendered < 100) {
    const before = node.textContent.length
    time.run()
    assert.ok(node.textContent.length > before)
    assert.ok(target.startsWith(node.textContent))
    rendered++
  }
  assert.equal(node.textContent, target)
  assert.ok(rendered > 1)
})

test('snapshots that do not extend the visible prefix reset instead of duplicating', () => {
  const node = host()
  const time = scheduler()
  const painter = createLivePainter(node, { frames: time.frames })
  painter.push('abc')
  time.run()
  assert.equal(node.textContent, 'abc')
  painter.push('xyz')
  assert.equal(node.textContent, '')
  time.run()
  assert.equal(node.textContent, 'xyz')
})

test('grapheme clusters are revealed whole', () => {
  const node = host()
  const time = scheduler()
  const painter = createLivePainter(node, { frames: time.frames })
  const family = '👨‍👩‍👧‍👦'
  painter.push(family + '好')
  while (time.size() > 0) time.run()
  assert.equal(node.textContent, family + '好')
  painter.push(family + '好👍🏽')
  time.run()
  assert.equal(node.textContent, family + '好👍🏽')
})

test('reduced motion and flush show the whole target immediately', () => {
  const node = host()
  const time = scheduler()
  const painter = createLivePainter(node, { frames: time.frames, reduced: true })
  painter.push('直接显示')
  assert.equal(node.textContent, '直接显示')
  assert.equal(time.size(), 0)
  const second = host()
  const other = createLivePainter(second, { frames: scheduler().frames })
  other.push('一'.repeat(40))
  other.flush()
  assert.equal(second.textContent, '一'.repeat(40))
})

test('a shorter final snapshot truncates the painted text', () => {
  const node = host()
  const time = scheduler()
  const painter = createLivePainter(node, { frames: time.frames })
  painter.push('第一版完整文字')
  while (time.size() > 0) time.run()
  painter.push('第一版')
  time.run()
  assert.equal(node.textContent, '第一版')
})
