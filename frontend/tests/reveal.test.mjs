import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'

globalThis.window = undefined
globalThis.document = undefined
globalThis.IntersectionObserver = undefined
globalThis.MutationObserver = undefined

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default { reveal: "reveal" }',
      }
    return nextLoad(url, context)
  },
})
mock.module('react', {
  namedExports: {
    useCallback: (callback) => callback,
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  },
})
const { useReveal } = await import('../src/shared/ui/reveal/useReveal.ts')

let intersection
const observed = new Set()
class VisibilityObserver {
  constructor(callback) {
    intersection = callback
  }
  observe(node) {
    observed.add(node)
  }
  unobserve(node) {
    observed.delete(node)
  }
}

function setup(t, { mask = 'data-startup', reduced = false, supported = true } = {}) {
  const masks = new Set(mask ? [mask] : [])
  const mutations = new Set()
  const listeners = new Map()
  const attributes = new Map()
  const node = {
    dataset: {},
    classList: { add() {} },
    setAttribute: (name, value) => attributes.set(name, value),
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: (name) => listeners.delete(name),
  }
  t.mock.property(globalThis, 'window', { matchMedia: () => ({ matches: reduced }) })
  t.mock.property(globalThis, 'document', {
    documentElement: {
      matches: (selector) => [...masks].some((mask) => selector.includes('[' + mask + ']')),
    },
  })
  t.mock.property(globalThis, 'IntersectionObserver', supported ? VisibilityObserver : undefined)
  t.mock.property(
    globalThis,
    'MutationObserver',
    class {
      constructor(callback) {
        this.callback = callback
      }
      observe() {
        mutations.add(this.callback)
      }
      disconnect() {
        mutations.delete(this.callback)
      }
    },
  )
  const cleanup = useReveal()(node)
  t.after(() => cleanup?.())
  return {
    node,
    mutations,
    listeners,
    revealed: () => attributes.has('data-revealed'),
    visible: (visible) => intersection([{ target: node, isIntersecting: visible }]),
    unmask: () => {
      masks.clear()
      for (const callback of mutations) callback()
    },
    focus: () => listeners.get('focusin')?.(),
    cleanup,
  }
}

for (const mask of ['data-startup', 'data-route-transition', 'data-theme-transition']) {
  test(`${mask}: loaded visible content waits for the complete curtain`, (t) => {
    const env = setup(t, { mask })
    env.visible(true)
    assert.equal(env.revealed(), false)
    env.unmask()
    assert.equal(env.revealed(), true)
    assert.equal(observed.has(env.node), false)
    assert.equal(env.mutations.size, 0)
  })
}

test('content scrolled out behind the curtain waits for its next visible entry', (t) => {
  const env = setup(t)
  env.visible(true)
  env.visible(false)
  env.unmask()
  assert.equal(env.revealed(), false)
  env.visible(true)
  assert.equal(env.revealed(), true)
})

test('offscreen content after startup remains pending', (t) => {
  const env = setup(t, { mask: '' })
  env.visible(false)
  assert.equal(env.revealed(), false)
  env.visible(true)
  assert.equal(env.revealed(), true)
  env.visible(false)
  env.visible(true)
  assert.equal(observed.has(env.node), false)
})

test('focus reveals content immediately and releases pending observers', (t) => {
  const env = setup(t)
  env.visible(true)
  env.focus()
  assert.equal(env.revealed(), true)
  assert.equal(env.mutations.size, 0)
  assert.equal(env.listeners.size, 0)
})

test('unmount cancels a pending reveal before startup ends', (t) => {
  const env = setup(t)
  env.visible(true)
  env.cleanup()
  env.unmask()
  env.visible(true)
  assert.equal(env.revealed(), false)
  assert.equal(observed.has(env.node), false)
  assert.equal(env.listeners.size, 0)
})

for (const [name, options] of [
  ['reduced motion', { reduced: true }],
  ['unsupported visibility observer', { supported: false }],
]) {
  test(`${name} displays the final state immediately`, (t) => {
    const env = setup(t, options)
    assert.equal(env.revealed(), true)
    assert.equal(observed.has(env.node), false)
  })
}
