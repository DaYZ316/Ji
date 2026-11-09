import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as React from 'react'

let slots = [],
  cursor = 0,
  effects = [],
  now = 0,
  nextId = 0
const timers = new Map()
const originalSet = globalThis.setTimeout,
  originalClear = globalThis.clearTimeout
globalThis.setTimeout = (callback, delay) => {
  const id = ++nextId
  timers.set(id, { callback, at: now + delay })
  return id
}
globalThis.clearTimeout = (id) => timers.delete(id)
mock.method(performance, 'now', () => now)
const motion = Object.assign(new EventTarget(), { matches: false })
globalThis.window = { matchMedia: () => motion }
const document = Object.assign(new EventTarget(), { hidden: false })
globalThis.document = document
mock.module('react', {
  namedExports: {
    ...React,
    useState(initial) {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = typeof initial === 'function' ? initial() : initial
      return [
        slots[i],
        (next) => {
          slots[i] = typeof next === 'function' ? next(slots[i]) : next
        },
      ]
    },
    useRef(initial) {
      const i = cursor++
      return (slots[i] ??= { current: initial })
    },
    useEffect(create, deps) {
      const i = cursor++,
        previous = slots[i]
      if (!previous || deps.some((value, index) => value !== previous.deps[index])) {
        previous?.cleanup?.()
        const effect = { create, deps }
        slots[i] = effect
        effects.push(effect)
      }
    },
  },
})
const { useStreamingReply } = await import('../src/pages/training/useStreamingReply.ts')
const unmount = () => slots.forEach((slot) => slot?.cleanup?.())
function setup() {
  unmount()
  slots = []
  effects = []
  timers.clear()
  now = 0
  motion.matches = false
  document.hidden = false
}
function render(text, streaming = true, active = true, interrupted = false) {
  cursor = 0
  const value = useStreamingReply(text, streaming, active, interrupted)
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return value
}
function advance(next) {
  for (;;) {
    const first = [...timers].sort((a, b) => a[1].at - b[1].at)[0]
    if (!first || first[1].at > next) break
    now = first[1].at
    timers.delete(first[0])
    first[1].callback()
  }
  now = next
}

test('the hook retains the clock across snapshots and immediately settles terminal or stopped replies', () => {
  setup()
  render('历史', false)
  render('历史新增')
  advance(20)
  render('历史新增内容')
  assert.equal(render('历史新增内容').visible, '历史')
  advance(50)
  assert.equal(render('历史新增内容').visible, '历史新增内容')
  render('历史新增内容仍在处理')
  assert.equal(render('历史新增内容已完成', false).visible, '历史新增内容已完成')
  assert.equal(timers.size, 0)
  render('历史新增内容已完成继续')
  assert.equal(render('历史新增内容已完成继续', true, true, true).visible, '历史新增内容已完成继续')
  assert.equal(timers.size, 0)
  unmount()
})

test('visibility, reduced motion and inactive panels flush pending content and disable fades', () => {
  setup()
  render('一')
  render('一二')
  document.hidden = true
  document.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(render('一二'), { visible: '一二', animate: false })
  assert.equal(timers.size, 0)
  document.hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  render('一二三')
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  assert.deepEqual(render('一二三'), { visible: '一二三', animate: false })
  assert.equal(timers.size, 0)
  assert.equal(render('后台最新', true, false).visible, '后台最新')
  unmount()
  advance(500)
  assert.equal(timers.size, 0)
})

test.after(() => {
  unmount()
  globalThis.setTimeout = originalSet
  globalThis.clearTimeout = originalClear
  mock.restoreAll()
})
