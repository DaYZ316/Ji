import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'
import {
  applyLive,
  clearLive,
  flushLiveOperation,
  readLive,
  syncSavedReplies,
} from '../src/pages/training/liveReplies.ts'

registerHooks({
  load(url, context, next) {
    if (url.endsWith('/JioReply.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default {reply:"reply",messageActions:"actions"}',
      }
    return next(url, context)
  },
})
let slots = [],
  cursor = 0,
  effects = [],
  frames = new Map(),
  sequence = 0,
  media,
  visibility,
  motionChange
const changed = (before, dependencies) =>
  !before || dependencies.some((value, index) => before.dependencies[index] !== value)
mock.module('react', {
  namedExports: {
    ...React,
    memo: (component) => component,
    useState(initial) {
      const index = cursor++
      if (!Object.hasOwn(slots, index))
        slots[index] = typeof initial === 'function' ? initial() : initial
      return [
        slots[index],
        (value) => {
          slots[index] = typeof value === 'function' ? value(slots[index]) : value
        },
      ]
    },
    useRef(initial) {
      const index = cursor++
      if (!Object.hasOwn(slots, index)) slots[index] = { current: initial }
      return slots[index]
    },
    useCallback(callback) {
      return callback
    },
    useEffect(create, dependencies) {
      const index = cursor++
      if (changed(slots[index], dependencies)) {
        slots[index]?.cleanup?.()
        const effect = { create, dependencies }
        slots[index] = effect
        effects.push(effect)
      }
    },
  },
})
mock.module('../src/pages/training/JioMarkdown.tsx', {
  namedExports: {
    JioMarkdown() {
      return null
    },
  },
})
mock.module('../src/pages/training/JioCopyButton.tsx', {
  namedExports: {
    JioCopyButton() {
      return null
    },
  },
})
const { LiveReply } = await import('../src/pages/training/LiveReply.tsx')
const grow = () => {}
const render = () => {
  cursor = 0
  const view = LiveReply({ entryId: 'reply', onGrow: grow })
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return view.props.children[0].props
}

function tick() {
  for (const [id, callback] of [...frames]) {
    frames.delete(id)
    callback()
  }
  return render()
}

function begin() {
  slots.forEach((slot) => slot?.cleanup?.())
  clearLive()
  slots = []
  effects = []
  frames = new Map()
  globalThis.requestAnimationFrame = (callback) => {
    const id = ++sequence
    frames.set(id, callback)
    return id
  }
  globalThis.cancelAnimationFrame = (id) => frames.delete(id)
  media = {
    matches: false,
    addEventListener(_, callback) {
      motionChange = callback
    },
    removeEventListener() {
      motionChange = undefined
    },
  }
  globalThis.window = { matchMedia: () => media }
  globalThis.document = {
    hidden: false,
    addEventListener(_, callback) {
      visibility = callback
    },
    removeEventListener() {
      visibility = undefined
    },
  }
  applyLive({ type: 'entry', entryId: 'reply', operationId: 'turn', createdAt: '' })
}

const saved = (text, streamState = 'COMPLETE') => ({
  id: 'reply',
  kind: 'ASSISTANT',
  operationId: 'turn',
  createdAt: '',
  content: { rationale: text, streamState },
})

test('a terminal reply is retired only after its rendered version has committed', () => {
  begin()
  render()
  tick()
  syncSavedReplies([saved('完整 **正文**')])
  assert.ok(readLive('reply'))
  const markdown = tick()
  assert.equal(markdown.text, '完整 **正文**')
  assert.equal(markdown.streaming, false)
  assert.ok(readLive('reply'))
  markdown.onRendered()
  assert.equal(readLive('reply'), undefined)
})

test('recovered snapshots are immediate; only new content enables a fade', () => {
  begin()
  applyLive({ type: 'snapshot', entryId: 'reply', text: '恢复内容', state: 'STREAMING' }, true)
  assert.equal(render().animate, false)
  assert.equal(tick().animate, false)
  applyLive({ type: 'append', entryId: 'reply', text: '新增内容' })
  const markdown = tick()
  assert.equal(markdown.text, '恢复内容新增内容')
  assert.equal(markdown.animate, true)
})

test('burst events coalesce into one frame and stale render callbacks cannot retire revised text', () => {
  begin()
  render()
  tick()
  for (const text of ['a', 'b', 'c']) applyLive({ type: 'append', entryId: 'reply', text })
  assert.equal(frames.size, 1)
  assert.equal(tick().text, 'abc')
  applyLive({ type: 'done', entryId: 'reply', text: '旧版', state: 'COMPLETE' })
  const old = tick()
  syncSavedReplies([saved('最终修订')])
  old.onRendered()
  assert.equal(readLive('reply').text, '最终修订')
  const final = tick()
  final.onRendered()
  assert.equal(readLive('reply'), undefined)
})

test('stop, visibility and reduced motion cancel delayed presentation; cleanup removes listeners', () => {
  begin()
  render()
  tick()
  applyLive({ type: 'append', entryId: 'reply', text: '$$未闭合' })
  globalThis.document.hidden = true
  visibility()
  assert.equal(frames.size, 0)
  assert.equal(render().animate, false)
  globalThis.document.hidden = false
  visibility()
  tick()
  media.matches = true
  motionChange()
  assert.equal(render().animate, false)
  media.matches = false
  motionChange()
  tick()
  flushLiveOperation('turn')
  assert.equal(render().animate, false)
  syncSavedReplies([saved('$$未闭合', 'INTERRUPTED')])
  const interrupted = tick()
  assert.equal(interrupted.streaming, false)
  interrupted.onRendered()
  assert.equal(readLive('reply'), undefined)
  slots.forEach((slot) => slot?.cleanup?.())
  assert.equal(visibility, undefined)
  assert.equal(motionChange, undefined)
  assert.equal(frames.size, 0)
})
