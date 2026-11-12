import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'
import {
  applyLive,
  clearLive,
  readLive,
  syncSavedReplies,
  flushLiveOperation,
} from '../src/pages/training/liveReplies.ts'

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/JioReply.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default {reply: "reply", character: "character"}',
      }
    return nextLoad(url, context)
  },
})
let cleanup, painter, media, visibility, motionChange
mock.module('react', {
  namedExports: {
    ...React,
    memo: (component) => component,
    useRef: (current) => ({ current: current === null ? {} : current }),
    useEffect: (create) => {
      cleanup = create()
    },
  },
})
mock.module('../src/pages/training/livePainter.ts', {
  namedExports: {
    createLivePainter(_, options) {
      painter = {
        pushes: [],
        reduced: [],
        callback: undefined,
        disposed: false,
        flushed: 0,
        push(text, snap) {
          this.pushes.push({ text, snap })
        },
        setReduced(value) {
          this.reduced.push(value)
        },
        finish(callback) {
          this.callback = callback
        },
        flush() {
          this.flushed++
        },
        dispose() {
          this.disposed = true
        },
        options,
      }
      return painter
    },
  },
})
const { LiveReply } = await import('../src/pages/training/LiveReply.tsx')
function mount() {
  media = {
    matches: false,
    addEventListener(_, listener) {
      motionChange = listener
    },
    removeEventListener(_, listener) {
      if (motionChange === listener) motionChange = undefined
    },
  }
  globalThis.window = { matchMedia: () => media }
  globalThis.document = {
    hidden: false,
    addEventListener(_, listener) {
      visibility = listener
    },
    removeEventListener(_, listener) {
      if (visibility === listener) visibility = undefined
    },
  }
  LiveReply({ entryId: 'reply', onGrow() {} })
  return painter
}
const saved = (text, streamState = 'COMPLETE') => ({
  id: 'reply',
  kind: 'ASSISTANT',
  operationId: 'turn',
  createdAt: '2026-11-12T00:00:00Z',
  content: { rationale: text, streamState },
})
function begin() {
  cleanup?.()
  clearLive()
  applyLive({ type: 'entry', entryId: 'reply', operationId: 'turn', createdAt: '' })
}

test('a final snapshot waits for the painter callback instead of forcing a flush', () => {
  begin()
  const view = mount()
  applyLive({ type: 'append', entryId: 'reply', text: '逐字播放' })
  syncSavedReplies([saved('逐字播放完毕')])
  assert.equal(view.flushed, 0)
  assert.equal(view.pushes.at(-1).text, '逐字播放完毕')
  assert.ok(readLive('reply'))
  view.callback()
  assert.equal(readLive('reply'), undefined)
  cleanup()
})

test('existing recovered text is snapped once and only the new suffix is animated', () => {
  begin()
  applyLive({ type: 'snapshot', entryId: 'reply', text: '恢复正文', state: 'STREAMING' }, true)
  const view = mount()
  assert.deepEqual(view.pushes[0], { text: '恢复正文', snap: true })
  applyLive({ type: 'append', entryId: 'reply', text: '新增文字' })
  assert.deepEqual(view.pushes.at(-1), { text: '恢复正文新增文字', snap: undefined })
  assert.equal(view.pushes.filter((push) => push.snap).length, 1)
  cleanup()
})

test('visibility, motion preference and stop update the painter and cleanup removes subscriptions', () => {
  begin()
  const view = mount()
  globalThis.document.hidden = true
  visibility()
  assert.equal(view.reduced.at(-1), true)
  globalThis.document.hidden = false
  visibility()
  assert.equal(view.reduced.at(-1), false)
  media.matches = true
  motionChange()
  assert.equal(view.reduced.at(-1), true)
  media.matches = false
  motionChange()
  flushLiveOperation('turn')
  assert.equal(view.reduced.at(-1), true)
  cleanup()
  assert.equal(view.disposed, true)
  assert.equal(motionChange, undefined)
  assert.equal(visibility, undefined)
  const before = view.pushes.length
  applyLive({ type: 'append', entryId: 'reply', text: '卸载后的内容' })
  assert.equal(view.pushes.length, before)
})

test('interrupted replies flush immediately and stale completion callbacks cannot retire revised text', () => {
  begin()
  const view = mount()
  applyLive({ type: 'done', entryId: 'reply', text: '第一版', state: 'COMPLETE' })
  const oldCallback = view.callback
  syncSavedReplies([saved('修订版')])
  oldCallback()
  assert.equal(readLive('reply').text, '修订版')
  syncSavedReplies([saved('保留的部分', 'INTERRUPTED')])
  assert.equal(view.flushed, 1)
  view.callback()
  assert.equal(readLive('reply'), undefined)
  cleanup()
})
