import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'

let currentThumb
let effects = []
globalThis.window = undefined
globalThis.document = undefined
globalThis.ResizeObserver = undefined
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('GlobalScrollbar.module.css')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default { scrollRoot: "scrollRoot", thumb: "thumb" }',
      }
    }
    return nextLoad(url, context)
  },
})
mock.module('react', {
  namedExports: {
    ...React,
    useRef: () => ({ current: currentThumb }),
    useEffect: (effect) => {
      effects.push(effect)
    },
  },
})
mock.module('react-i18next', {
  namedExports: { useTranslation: () => ({ t: () => 'Page scrollbar' }) },
})
mock.module('../src/shared/ui/nestedScrollbars.ts', {
  namedExports: {
    nestedScrollbars: () => () => {},
  },
})
const { GlobalScrollbar } = await import('../src/shared/ui/GlobalScrollbar.tsx')

function setup(t, { touch = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const thumb = new EventTarget()
  thumb.dataset = {}
  thumb.style = {
    setProperty: (key, value) => {
      thumb.style[key] = value
    },
  }
  thumb.setAttribute = (key, value) => {
    thumb[key] = value
  }
  let capture = null
  thumb.setPointerCapture = (id) => {
    capture = id
  }
  thumb.hasPointerCapture = (id) => capture === id
  thumb.releasePointerCapture = () => {
    capture = null
  }
  const classes = new Set()
  const root = {
    scrollTop: 0,
    scrollHeight: 4000,
    clientHeight: 1000,
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
  }
  thumb.getBoundingClientRect = () => ({ left: 984, right: 1000, top: 0, bottom: 250, height: 250 })
  const win = new EventTarget()
  const reduced = Object.assign(new EventTarget(), { matches: false })
  const touchOnly = Object.assign(new EventTarget(), { matches: touch })
  win.matchMedia = (query) =>
    query.includes('reduce')
      ? reduced
      : query.includes('coarse')
        ? touchOnly
        : Object.assign(new EventTarget(), { matches: false })
  win.setTimeout = (...args) => setTimeout(...args)
  win.clearTimeout = (...args) => clearTimeout(...args)
  win.requestAnimationFrame = (callback) => setTimeout(callback, 16)
  win.cancelAnimationFrame = (id) => clearTimeout(id)
  win.scrollTo = ({ top }) => {
    root.scrollTop = top
    win.dispatchEvent(new Event('scroll'))
  }
  t.mock.property(globalThis, 'window', win)
  t.mock.property(globalThis, 'document', {
    documentElement: root,
    scrollingElement: root,
    body: {},
    activeElement: null,
  })
  let resize
  t.mock.property(
    globalThis,
    'ResizeObserver',
    class {
      constructor(callback) {
        resize = callback
      }

      observe() {}

      disconnect() {}
    },
  )
  currentThumb = thumb
  effects = []
  GlobalScrollbar()
  const cleanups = effects.map((effect) => effect())
  const cleanup = () => cleanups.toReversed().forEach((stop) => stop?.())
  t.after(cleanup)
  const pointer = (type, extra = {}) => {
    const event = new Event(type, { cancelable: true })
    Object.assign(
      event,
      { button: 0, pointerId: 1, pointerType: 'mouse', clientX: 990, clientY: 100 },
      extra,
    )
    thumb.dispatchEvent(event)
    return event
  }
  return {
    thumb,
    root,
    win,
    pointer,
    resize: () => {
      resize()
      t.mock.timers.tick(16)
    },
    cleanup,
    classes,
    reduced,
    touchOnly,
  }
}

test('scroll feedback stays for 3 seconds, fades for 1.2 seconds and can be rescued while fading', (t) => {
  const { thumb, win, pointer } = setup(t)
  win.dispatchEvent(new Event('scroll'))
  t.mock.timers.tick(2999)
  assert.equal(thumb.dataset.visible, 'true')
  t.mock.timers.tick(1)
  assert.equal(thumb.dataset.visible, 'false')
  assert.equal(thumb.dataset.active, 'true')
  t.mock.timers.tick(600)
  pointer('pointerenter')
  t.mock.timers.tick(10000)
  assert.equal(thumb.dataset.visible, 'true')
  assert.equal(thumb.dataset.active, 'true')
  pointer('pointerleave')
  t.mock.timers.tick(3000)
  assert.equal(thumb.dataset.visible, 'false')
  t.mock.timers.tick(1199)
  assert.equal(thumb.dataset.active, 'true')
  t.mock.timers.tick(1)
  assert.equal(thumb.dataset.active, 'false')
})

test('the shared visibility lifecycle drops the hit area immediately when reduced motion skips fading', (t) => {
  const { thumb, win, reduced } = setup(t)
  win.dispatchEvent(new Event('scroll'))
  t.mock.timers.tick(3000)
  assert.equal(thumb.dataset.active, 'true')
  reduced.matches = true
  reduced.dispatchEvent(new Event('change'))
  assert.equal(thumb.dataset.active, 'false')
  win.dispatchEvent(new Event('scroll'))
  assert.equal(thumb.dataset.active, 'true')
  t.mock.timers.tick(3000)
  assert.equal(thumb.dataset.visible, 'false')
  assert.equal(thumb.dataset.active, 'false')
})

test('touch-only devices skip desktop scrollbar tracking and resume when switching to pointer mode', (t) => {
  const { thumb, win, classes, touchOnly } = setup(t, { touch: true })
  assert.equal(classes.has('scrollRoot'), true)
  assert.equal(thumb.hidden, true)
  assert.equal(thumb.dataset.scrollable, 'false')
  win.dispatchEvent(new Event('scroll'))
  assert.equal(thumb.dataset.visible, undefined)
  touchOnly.matches = false
  touchOnly.dispatchEvent(new Event('change'))
  assert.equal(thumb.hidden, false)
  assert.equal(thumb.dataset.scrollable, 'true')
  win.dispatchEvent(new Event('scroll'))
  assert.equal(thumb.dataset.visible, 'true')
})

test('captured pointer dragging uses page proportions, clamps endpoints and ignores other pointers', (t) => {
  const { thumb, root, pointer } = setup(t)
  assert.equal(pointer('pointerdown').defaultPrevented, true)
  assert.equal(thumb.hasPointerCapture(1), true)
  pointer('pointermove', { clientY: 200, pointerId: 2 })
  assert.equal(root.scrollTop, 0)
  pointer('pointermove', { clientY: 200 })
  assert.equal(root.scrollTop, 400)
  t.mock.timers.tick(10000)
  assert.equal(thumb.dataset.visible, 'true')
  pointer('pointermove', { clientY: 2000 })
  assert.equal(root.scrollTop, 3000)
  pointer('pointermove', { clientY: -1000 })
  assert.equal(root.scrollTop, 0)
  pointer('pointerup', { clientX: 400, clientY: 400 })
  assert.equal(thumb.hasPointerCapture(1), false)
  assert.equal(thumb.dataset.dragging, 'false')
  pointer('pointermove', { clientY: 200 })
  assert.equal(root.scrollTop, 0)
  t.mock.timers.tick(3000)
  assert.equal(thumb.dataset.visible, 'false')
})

test('touch cancellation and capture loss end dragging, and right click does not start it', (t) => {
  const { thumb, pointer } = setup(t)
  pointer('pointerdown', { button: 2 })
  assert.equal(thumb.hasPointerCapture(1), false)
  for (const ending of ['pointercancel', 'lostpointercapture']) {
    pointer('pointerdown', { pointerType: 'touch' })
    pointer(ending, { pointerType: 'touch' })
    assert.equal(thumb.dataset.dragging, 'false')
    assert.equal(thumb.hasPointerCapture(1), false)
  }
})

test('keyboard focus holds visibility and keyboard controls update the accessible position', (t) => {
  const { thumb, root } = setup(t)
  globalThis.document.activeElement = thumb
  thumb.dispatchEvent(new Event('focus'))
  for (const [key, expected] of [
    ['ArrowDown', 40],
    ['PageDown', 940],
    ['End', 3000],
    ['Home', 0],
    ['ArrowUp', 0],
  ]) {
    const event = new Event('keydown', { cancelable: true })
    Object.assign(event, { key })
    thumb.dispatchEvent(event)
    t.mock.timers.tick(16)
    assert.equal(event.defaultPrevented, true)
    assert.equal(root.scrollTop, expected)
    assert.equal(thumb['aria-valuenow'], String(Math.round(expected / 30)))
  }
  t.mock.timers.tick(10000)
  assert.equal(thumb.dataset.visible, 'true')
  globalThis.document.activeElement = null
  thumb.dispatchEvent(new Event('blur'))
  t.mock.timers.tick(3000)
  assert.equal(thumb.dataset.visible, 'false')
})

test('overflow changes and unmount clear interaction, scheduled work and native scrollbar override', (t) => {
  const { thumb, root, win, pointer, resize, cleanup, classes } = setup(t)
  assert.equal(thumb.tabIndex, 0)
  root.scrollHeight = 1000
  resize()
  assert.equal(thumb.hidden, true)
  assert.equal(thumb.tabIndex, -1)
  pointer('pointerdown')
  assert.equal(thumb.hasPointerCapture(1), false)
  root.scrollHeight = 4000
  resize()
  assert.equal(thumb.hidden, false)
  assert.equal(thumb.tabIndex, 0)
  pointer('pointerdown')
  win.dispatchEvent(new Event('scroll'))
  cleanup()
  assert.equal(thumb.hasPointerCapture(1), false)
  assert.equal(classes.has('scrollRoot'), false)
  const before = { ...thumb.dataset }
  t.mock.timers.tick(10000)
  win.dispatchEvent(new Event('scroll'))
  pointer('pointerenter')
  assert.deepEqual(thumb.dataset, before)
})

const { smoothPageScroll } = await import('../src/shared/ui/smoothPageScroll.ts')
globalThis.Element = undefined
globalThis.getComputedStyle = undefined

function setupSmooth(t) {
  class TestElement extends EventTarget {
    scrollHeight = 0
    clientHeight = 0
    overflowY = 'visible'
    parentElement = null
    excluded = false

    closest() {
      return this.excluded ? this : null
    }

    hasAttribute() {
      return false
    }
  }

  t.mock.property(globalThis, 'Element', TestElement)
  t.mock.property(globalThis, 'getComputedStyle', (node) => ({ overflowY: node.overflowY }))
  const root = new TestElement()
  Object.assign(root, { scrollHeight: 4000, clientHeight: 1000, scrollTop: 0 })
  const body = new TestElement()
  const win = new EventTarget()
  const desktop = Object.assign(new EventTarget(), { matches: true })
  const reduced = Object.assign(new EventTarget(), { matches: false })
  win.matchMedia = (query) => (query.includes('reduce') ? reduced : desktop)
  let clock = 0
  let nextId = 0
  const frames = new Map()
  win.requestAnimationFrame = (fn) => {
    frames.set(++nextId, fn)
    return nextId
  }
  win.cancelAnimationFrame = (id) => frames.delete(id)
  win.scrollTo = ({ top }) => {
    root.scrollTop = top
  }
  t.mock.method(performance, 'now', () => clock)
  t.mock.property(globalThis, 'window', win)
  t.mock.property(globalThis, 'document', { documentElement: root, scrollingElement: root, body })
  const cleanup = smoothPageScroll()
  t.after(cleanup)
  const advance = (count = 100) => {
    for (let i = 0; i < count; i++) {
      clock += 16
      const pending = [...frames.values()]
      frames.clear()
      pending.forEach((fn) => fn(clock))
    }
  }
  const dispatch = (type, values = {}, target) => {
    const event = new Event(type, { cancelable: true })
    Object.assign(event, { deltaX: 0, deltaY: 100, deltaMode: 0, key: 'ArrowDown' }, values)
    if (target) Object.defineProperty(event, 'target', { value: target })
    win.dispatchEvent(event)
    return event
  }
  return { root, body, win, desktop, reduced, advance, dispatch, cleanup, frames, TestElement }
}

test('Auris easing accumulates wheel input, normalizes units and clamps keyboard endpoints', (t) => {
  const { root, dispatch, advance } = setupSmooth(t)
  assert.equal(dispatch('wheel').defaultPrevented, true)
  advance(1)
  assert.ok(root.scrollTop > 0 && root.scrollTop < 100)
  dispatch('wheel')
  advance()
  assert.equal(root.scrollTop, 200)
  dispatch('wheel', { deltaMode: 1, deltaY: 2 })
  advance()
  assert.equal(root.scrollTop, 232)
  dispatch('wheel', { deltaMode: 2, deltaY: 1 })
  advance()
  assert.equal(root.scrollTop, 1232)
  dispatch('keydown', { key: 'End' })
  advance()
  assert.equal(root.scrollTop, 3000)
  dispatch('keydown', { key: 'Home' })
  advance()
  assert.equal(root.scrollTop, 0)
})

test('form controls, nested scroll, locked pages, touch and reduced motion stay native', (t) => {
  const { root, body, desktop, reduced, dispatch, TestElement } = setupSmooth(t)
  assert.equal(dispatch('wheel', { ctrlKey: true }).defaultPrevented, false)
  assert.equal(dispatch('wheel', { deltaX: 200 }).defaultPrevented, false)
  const input = new TestElement()
  input.excluded = true
  assert.equal(dispatch('wheel', {}, input).defaultPrevented, false)
  const nested = new TestElement()
  Object.assign(nested, {
    scrollHeight: 500,
    clientHeight: 100,
    overflowY: 'auto',
    parentElement: body,
  })
  assert.equal(dispatch('wheel', {}, nested).defaultPrevented, false)
  body.overflowY = 'hidden'
  assert.equal(dispatch('wheel').defaultPrevented, false)
  body.overflowY = 'visible'
  desktop.matches = false
  assert.equal(dispatch('wheel').defaultPrevented, false)
  desktop.matches = true
  reduced.matches = true
  assert.equal(dispatch('keydown').defaultPrevented, false)
  reduced.matches = false
  root.scrollHeight = root.clientHeight
  assert.equal(dispatch('wheel').defaultPrevented, false)
})

test('external scroll, pointer interaction, media changes and unmount stop pending easing', (t) => {
  const { root, win, reduced, dispatch, advance, cleanup, frames } = setupSmooth(t)
  dispatch('wheel')
  advance(1)
  dispatch('pointerdown')
  const paused = root.scrollTop
  advance()
  assert.equal(root.scrollTop, paused)
  root.scrollTop = 800
  dispatch('scroll')
  dispatch('wheel')
  advance()
  assert.equal(root.scrollTop, 900)
  dispatch('wheel')
  reduced.matches = true
  reduced.dispatchEvent(new Event('change'))
  assert.equal(frames.size, 0)
  reduced.matches = false
  dispatch('wheel')
  win.dispatchEvent(new Event('resize'))
  assert.equal(frames.size, 0)
  dispatch('wheel')
  cleanup()
  assert.equal(frames.size, 0)
  assert.equal(dispatch('wheel').defaultPrevented, false)
})
