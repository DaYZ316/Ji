import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'

let refs, cursor, effect, location
globalThis.window = undefined
globalThis.document = undefined
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, { get: (_, key) => key })',
      }
    return nextLoad(url, context)
  },
})
mock.module('react', {
  namedExports: {
    ...React,
    useRef: (value) => {
      const index = cursor++
      return (refs[index] ??= { current: value })
    },
    useLayoutEffect: (callback) => {
      effect = callback
    },
  },
})
mock.module('react-router', {
  namedExports: { useLocation: () => location },
})
mock.module('react-i18next', {
  namedExports: { useTranslation: () => ({ t: () => '正在加载' }) },
})
mock.module('../src/shared/i18n/i18n.ts', {
  namedExports: { getLocale: () => 'zh-CN' },
})
const { PageTransition } = await import('../src/shared/ui/PageTransition.tsx')

function setup(t, { reduced = false, startup = false, enabled = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  refs = []
  location = { pathname: '/', hash: '' }
  const overlay = {
    hidden: true,
    dataset: {},
  }
  let scrolls = 0
  t.mock.property(globalThis, 'window', {
    matchMedia: () => ({ matches: reduced }),
    scrollTo: () => scrolls++,
    setTimeout,
    clearTimeout,
  })
  t.mock.property(globalThis, 'document', {
    documentElement: { hasAttribute: () => startup },
  })
  let cleanup

  function render(pathname, hash = '') {
    cleanup?.()
    location = { pathname, hash }
    cursor = 0
    const element = PageTransition({ enabled })
    element.props.ref.current = overlay
    cleanup = effect()
  }

  render('/')
  t.after(() => cleanup?.())
  return { overlay, render, stop: () => cleanup?.(), scrolls: () => scrolls }
}

test('disabled route animation keeps the overlay hidden and still resets scroll', (t) => {
  const env = setup(t, { enabled: false })
  env.render('/account')
  assert.equal(env.scrolls(), 1)
  assert.equal(env.overlay.hidden, true)
  t.mock.timers.tick(2000)
  assert.equal(env.overlay.dataset.state, undefined)
})

test('route starts the orange wave immediately, then reveals and removes the overlay', (t) => {
  const env = setup(t)
  assert.equal(env.overlay.hidden, true, 'initial entry keeps the startup transition')
  env.render('/account')
  assert.equal(env.overlay.hidden, false)
  assert.equal(env.overlay.dataset.state, 'wave')
  assert.equal(env.scrolls(), 1)
  t.mock.timers.tick(93)
  assert.equal(env.overlay.dataset.state, 'wave')
  t.mock.timers.tick(1)
  assert.equal(env.overlay.dataset.state, 'revealing')
  assert.equal(env.overlay.hidden, false)
  t.mock.timers.tick(626)
  assert.equal(env.overlay.hidden, true)
  assert.equal(env.overlay.dataset.state, undefined)
})

test('a second route restarts the sequence without an old timer hiding the new transition', (t) => {
  const env = setup(t)
  env.render('/account')
  t.mock.timers.tick(600)
  env.render('/membership')
  assert.equal(env.overlay.dataset.state, 'wave')
  t.mock.timers.tick(120)
  assert.equal(env.overlay.hidden, false)
  assert.equal(env.overlay.dataset.state, 'revealing')
  t.mock.timers.tick(600)
  assert.equal(env.overlay.hidden, true)
})

test('unmount cancels the reveal and completion timers and hides the overlay', (t) => {
  const env = setup(t)
  env.render('/account')
  t.mock.timers.tick(100)
  env.stop()
  assert.equal(env.overlay.hidden, true)
  assert.equal(env.overlay.dataset.state, undefined)
  t.mock.timers.tick(2000)
  assert.equal(env.overlay.dataset.state, undefined)
})

test('reduced motion skips the route animation entirely', (t) => {
  const env = setup(t, { reduced: true })
  env.render('/account')
  assert.equal(env.overlay.hidden, true)
  assert.equal(env.overlay.dataset.state, undefined)
  t.mock.timers.tick(2000)
  assert.equal(env.overlay.dataset.state, undefined)
})

test('active startup skips the route animation entirely', (t) => {
  const env = setup(t, { startup: true })
  env.render('/account')
  assert.equal(env.overlay.hidden, true)
  t.mock.timers.tick(2000)
  assert.equal(env.overlay.dataset.state, undefined)
})

test('hash navigation keeps scroll position and does not trigger a new pathname transition', (t) => {
  const env = setup(t)
  env.render('/account', '#password')
  assert.equal(env.scrolls(), 0)
  env.render('/account', '#profile')
  assert.equal(env.overlay.hidden, true)
  t.mock.timers.tick(2000)
  assert.equal(env.overlay.dataset.state, undefined)
})
