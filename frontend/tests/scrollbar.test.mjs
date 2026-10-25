import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'

let currentThumb
let mount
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
      mount = effect
    },
  },
})
mock.module('react-i18next', {
  namedExports: { useTranslation: () => ({ t: () => 'Page scrollbar' }) },
})
const { GlobalScrollbar } = await import('../src/shared/ui/GlobalScrollbar.tsx')

function setup(t) {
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
  GlobalScrollbar()
  const cleanup = mount()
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
