import assert from 'node:assert/strict'
import { test } from 'node:test'

globalThis.Element = undefined
globalThis.window = undefined
globalThis.document = undefined

const { installTouchHoverAction, TOUCH_HOVER_EVENT } =
  await import('../src/shared/ui/touchHoverAction.ts')

function setupTouchHover(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })

  class TestElement extends EventTarget {
    attributes = new Map()
    isConnected = true
    immediate = false

    hasAttribute(name) {
      return this.attributes.has(name)
    }

    getAttribute(name) {
      return this.attributes.get(name) ?? null
    }

    setAttribute(name, value = '') {
      this.attributes.set(name, String(value))
    }

    removeAttribute(name) {
      this.attributes.delete(name)
    }

    matches() {
      return false
    }

    closest(selector) {
      if (selector === '[data-touch-hover-immediate]' && this.immediate) return this
      if (selector.includes('[data-button-motion]') && this.attributes.has('data-button-motion')) {
        return this
      }
      return null
    }
  }

  const doc = new EventTarget()
  doc.hidden = false
  doc.documentElement = {
    matches: () => false,
  }
  const win = new EventTarget()
  win.setTimeout = (...args) => setTimeout(...args)
  win.clearTimeout = (...args) => clearTimeout(...args)
  win.matchMedia = () => ({ matches: false })

  t.mock.property(globalThis, 'Element', TestElement)
  t.mock.property(globalThis, 'document', doc)
  t.mock.property(globalThis, 'window', win)

  const cleanup = installTouchHoverAction()
  t.after(cleanup)

  const dispatchPointer = (type, target, extra = {}) => {
    const event = new Event(type, { cancelable: true })
    Object.assign(event, { pointerType: 'touch', pointerId: 1, clientX: 50, clientY: 50 }, extra)
    Object.defineProperty(event, 'target', { value: target })
    doc.dispatchEvent(event)
    return event
  }

  return { TestElement, doc, dispatchPointer, cleanup }
}

test('touch tap shows immediate feedback without blocking click and releases after hold', (t) => {
  const { TestElement, doc, dispatchPointer } = setupTouchHover(t)
  const button = new TestElement()
  button.setAttribute('data-button-motion', 'expand')

  let hoverEvents = 0
  button.addEventListener(TOUCH_HOVER_EVENT, () => hoverEvents++)

  dispatchPointer('pointerdown', button)
  assert.equal(button.hasAttribute('data-touch-hover'), true)
  assert.equal(hoverEvents, 1)

  dispatchPointer('pointerup', button)
  const clickEvent = new Event('click', { cancelable: true })
  let stopped = false
  clickEvent.stopImmediatePropagation = () => {
    stopped = true
  }
  Object.defineProperty(clickEvent, 'target', { value: button })
  doc.dispatchEvent(clickEvent)

  assert.equal(clickEvent.defaultPrevented, false)
  assert.equal(stopped, false)
  assert.equal(button.hasAttribute('data-touch-hover'), true)

  t.mock.timers.tick(119)
  assert.equal(button.hasAttribute('data-touch-hover'), true)
  t.mock.timers.tick(1)
  assert.equal(button.hasAttribute('data-touch-hover'), false)
  assert.equal(hoverEvents, 2)
})

test('dragging past threshold cancels touch hover immediately', (t) => {
  const { TestElement, dispatchPointer } = setupTouchHover(t)
  const button = new TestElement()
  button.setAttribute('data-button-motion', 'expand')

  dispatchPointer('pointerdown', button, { clientX: 50, clientY: 50 })
  assert.equal(button.hasAttribute('data-touch-hover'), true)

  dispatchPointer('pointermove', button, { clientX: 50, clientY: 65 })
  assert.equal(button.hasAttribute('data-touch-hover'), false)
})

test('immediate touch targets skip data-touch-hover attribute', (t) => {
  const { TestElement, dispatchPointer } = setupTouchHover(t)
  const button = new TestElement()
  button.setAttribute('data-button-motion', 'expand')
  button.immediate = true

  dispatchPointer('pointerdown', button)
  assert.equal(button.hasAttribute('data-touch-hover'), false)
})
