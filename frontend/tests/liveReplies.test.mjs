import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyLive,
  clearLive,
  flushLiveOperation,
  liveReplies,
  markLivePainted,
  pruneSavedReplies,
  readLive,
  releaseLive,
  subscribeLive,
  subscribeLiveMeta,
  syncSavedReplies,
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
const saved = (text, streamState = 'COMPLETE', id = 'reply', operationId = 'turn') => ({
  id,
  operationId,
  kind: 'ASSISTANT',
  createdAt: '2026-11-12T00:00:00Z',
  content: { rationale: text, streamState },
})

test('replaced operations lose live replies and cannot revive them from late frames', () => {
  clearLive()
  applyLive(entry('old', '2026-11-12T00:00:01Z'))
  applyLive({ type: 'snapshot', entryId: 'old', text: '旧回复', state: 'COMPLETE' })
  applyLive({
    type: 'entry',
    entryId: 'next',
    operationId: 'next-turn',
    createdAt: '2026-11-12T00:00:02Z',
  })
  applyLive({ type: 'snapshot', entryId: 'next', text: '新回复', state: 'STREAMING' })
  pruneSavedReplies(
    [
      {
        id: 'next',
        operationId: 'next-turn',
        kind: 'ASSISTANT',
        createdAt: '2026-11-12T00:00:02Z',
        content: { rationale: '新回复', streamState: 'STREAMING' },
      },
    ],
    'next-turn',
  )
  assert.equal(readLive('old'), undefined)
  assert.equal(readLive('next').text, '新回复')
  applyLive(entry('old', '2026-11-12T00:00:01Z'))
  assert.equal(readLive('old'), undefined)
  clearLive()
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

test('saved completion arriving first cannot release the reply before the last fade', () => {
  clearLive()
  let notices = 0
  const off = subscribeLiveMeta(() => notices++)
  applyLive(entry('saved', '2026-11-12T00:00:00Z'))
  applyLive({ type: 'snapshot', entryId: 'saved', text: '已保存', state: 'COMPLETE' })
  syncSavedReplies([saved('已保存', 'COMPLETE', 'saved')])
  const before = notices
  assert.equal(releaseLive('saved'), false)
  assert.ok(readLive('saved'))
  markLivePainted('saved', readLive('saved').version)
  assert.equal(readLive('saved'), undefined)
  assert.equal(notices, before + 1)
  off()
  clearLive()
})

test('painting completion arriving first still waits for matching durable content', () => {
  clearLive()
  applyLive(entry())
  applyLive(done('完成'))
  markLivePainted('reply', readLive('reply').version)
  assert.ok(readLive('reply'))
  syncSavedReplies([saved('完成')])
  assert.equal(readLive('reply'), undefined)
  applyLive(entry())
  applyLive(done('迟到回放'))
  syncSavedReplies([saved('完成')])
  assert.equal(readLive('reply'), undefined)
})

test('a corrected final snapshot invalidates the older painting acknowledgement', () => {
  clearLive()
  applyLive(entry())
  applyLive(done('第一版'))
  const old = readLive('reply').version
  syncSavedReplies([saved('最终版')])
  markLivePainted('reply', old)
  assert.equal(readLive('reply').text, '最终版')
  markLivePainted('reply', readLive('reply').version)
  assert.equal(readLive('reply'), undefined)
  clearLive()
  syncSavedReplies([saved('新会话同 ID')])
  markLivePainted('reply', old)
  assert.ok(readLive('reply'), 'clear must not reuse an older presentation version')
})

test('history is static, recovered running text is immediate, and new local turns start empty', () => {
  clearLive()
  syncSavedReplies(
    [
      saved('历史正文', 'COMPLETE', 'history'),
      saved('已有片段', 'STREAMING', 'running'),
      { ...saved('旧消息', 'COMPLETE', 'legacy'), operationId: undefined },
    ],
    true,
  )
  assert.equal(readLive('history'), undefined)
  assert.equal(readLive('legacy'), undefined)
  assert.equal(readLive('running').initialText, '已有片段')
  applyLive({ type: 'snapshot', entryId: 'running', text: '已有片段继续', state: 'STREAMING' })
  assert.equal(readLive('running').initialText, '已有片段')
  clearLive()
  syncSavedReplies([saved('本页新轮次', 'COMPLETE')], true, 'turn')
  assert.equal(readLive('reply').initialText, '')
  assert.equal(readLive('reply').text, '本页新轮次')
})

test('polling supplements streaming without rewinding a newer live prefix or reopening a terminal reply', () => {
  clearLive()
  syncSavedReplies([], true)
  syncSavedReplies([saved('轮询首段', 'STREAMING')])
  applyLive(append('实时'))
  syncSavedReplies([saved('轮询首段', 'STREAMING')])
  assert.equal(readLive('reply').text, '轮询首段实时')
  applyLive(entry())
  assert.equal(readLive('reply').text, '轮询首段实时')
  syncSavedReplies([saved('最终正文')])
  const version = readLive('reply').version
  applyLive({ type: 'snapshot', entryId: 'reply', text: '轮询首段', state: 'STREAMING' })
  syncSavedReplies([saved('轮询首段', 'STREAMING')])
  assert.equal(readLive('reply').version, version)
  assert.equal(readLive('reply').text, '最终正文')
})

test('a polling snapshot ahead of SSE does not cause later append frames to duplicate its prefix', () => {
  clearLive()
  applyLive(entry())
  applyLive({ type: 'snapshot', entryId: 'reply', text: '', state: 'STREAMING' })
  syncSavedReplies([saved('你好世界', 'STREAMING')])
  applyLive(append('你好'))
  assert.equal(readLive('reply').text, '你好世界')
  applyLive(append('世界'))
  assert.equal(readLive('reply').text, '你好世界')
  applyLive(append('继续'))
  assert.equal(readLive('reply').text, '你好世界继续')
})

test('stop flushes only the initiating operation without inventing a server terminal state', () => {
  clearLive()
  applyLive(entry())
  applyLive({ ...entry('other'), operationId: 'another-turn' })
  flushLiveOperation('turn')
  assert.equal(readLive('reply').instant, true)
  assert.equal(readLive('reply').state, 'STREAMING')
  assert.equal(readLive('other').instant, false)
  applyLive(append('停止回执前的片段'))
  assert.equal(readLive('reply').instant, true)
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
