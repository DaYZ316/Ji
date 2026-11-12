import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyLive,
  clearLive,
  liveReplies,
  readLive,
  releaseLive,
  subscribeLive,
  subscribeLiveMeta,
} from '../src/pages/training/liveReplies.ts'

const entry = (entryId = 'reply', createdAt = '2026-11-12T00:00:00Z') => ({
  type: 'entry',
  entryId,
  operationId: 'turn',
  createdAt,
})
const append = (text, entryId = 'reply') => ({ type: 'append', entryId, text })
const done = (text, state = 'COMPLETE', entryId = 'reply') => ({
  type: 'done',
  entryId,
  text,
  state,
})

test('entry, append, snapshot and done update one live reply', () => {
  clearLive()
  applyLive(entry())
  assert.equal(readLive('reply').text, '')
  assert.equal(readLive('reply').state, 'STREAMING')
  applyLive(append('你'))
  applyLive(append('好'))
  assert.equal(readLive('reply').text, '你好')
  applyLive({ type: 'snapshot', entryId: 'reply', text: '你好呀', state: 'STREAMING' })
  assert.equal(readLive('reply').text, '你好呀')
  applyLive(done('你好呀'))
  assert.equal(readLive('reply').state, 'COMPLETE')
  assert.equal(liveReplies().length, 1)
})

test('only the first text and terminal state wake the message list', () => {
  clearLive()
  let notices = 0
  const off = subscribeLiveMeta(() => notices++)
  applyLive(entry())
  applyLive(append('逐'))
  applyLive(append('字'))
  applyLive(append('到'))
  assert.equal(notices, 2)
  applyLive(done('逐字到达'))
  assert.equal(notices, 3)
  off()
  applyLive(append('迟到'))
  assert.equal(readLive('reply').text, '逐字到达')
})

test('per-entry listeners receive every delta but not other replies', () => {
  clearLive()
  let changes = 0
  const off = subscribeLive('reply', () => changes++)
  applyLive(entry())
  applyLive(append('一'))
  applyLive(append('二', 'other'))
  assert.equal(changes, 2)
  off()
  applyLive(append('三'))
  assert.equal(changes, 2)
})

test('releasing a saved reply removes it from the list', () => {
  clearLive()
  let notices = 0
  const off = subscribeLiveMeta(() => notices++)
  applyLive(entry('saved', '2026-11-12T00:00:00Z'))
  applyLive({ type: 'snapshot', entryId: 'saved', text: '已保存', state: 'COMPLETE' })
  const before = notices
  releaseLive('saved')
  assert.equal(readLive('saved'), undefined)
  assert.equal(notices, before + 1)
  off()
  clearLive()
})

test('liveReplies keeps arrival order regardless of the append order', () => {
  clearLive()
  applyLive(entry('second', '2026-11-12T00:00:02Z'))
  applyLive(entry('first', '2026-11-12T00:00:01Z'))
  assert.deepEqual(
    liveReplies().map((reply) => reply.entryId),
    ['first', 'second'],
  )
  clearLive()
})
