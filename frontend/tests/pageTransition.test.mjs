import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import * as React from 'react'

let refs,
  cursor,
  effect,
  location,
  displayedLocation,
  navType = 'PUSH'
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
    useState: (value) => {
      displayedLocation ??= value
      return [displayedLocation, (next) => (displayedLocation = next)]
    },
    useRef: (value) => {
      const index = cursor++
      return (refs[index] ??= { current: value })
    },
    useLayoutEffect: (callback) => {
      effect = callback
    },
  },
})
mock.module('react-dom', {
  namedExports: { flushSync: (callback) => callback() },
})
mock.module('react-router', {
  namedExports: {
    useLocation: () => location,
    useNavigationType: () => navType,
    Route: () => null,
    Routes: () => null,
  },
})
const { Route } = await import('react-router')
const { PageTransition } = await import('../src/shared/ui/PageTransition.tsx')
const { resolveRouteDirection } = await import('../src/shared/ui/routeDirection.ts')

function setup(
  t,
  { reduced = false, startup = false, supported = true, busy = false, layout } = {},
) {
  refs = []
  displayedLocation = undefined
  location = { pathname: '/', hash: '' }
  navType = 'PUSH'
  const attributes = new Map(startup ? [['data-startup', '']] : [])
  const transitions = []
  let scrolls = 0
  t.mock.property(globalThis, 'window', {
    matchMedia: () => ({ matches: reduced }),
    scrollTo: () => scrolls++,
  })
  t.mock.property(globalThis, 'document', {
    documentElement: {
      hasAttribute: (name) => attributes.has(name),
      setAttribute: (name, value = '') => attributes.set(name, value),
      removeAttribute: (name) => attributes.delete(name),
      matches: () => startup || busy,
    },
    startViewTransition: supported
      ? (update) => {
          let finish
          const transition = {
            update,
            captured: displayedLocation.pathname,
            ready: Promise.resolve(),
            finished: new Promise((resolve) => (finish = resolve)),
            finish: () => finish(),
            skipped: false,
            skipTransition() {
              this.skipped = true
            },
          }
          transitions.push(transition)
          return transition
        }
      : undefined,
  })
  let cleanup
  function render(pathname, hash = '', search = '', nextNavType = 'PUSH') {
    cleanup?.()
    navType = nextNavType
    location = { pathname, hash, search }
    cursor = 0
    const element = PageTransition({ children: 'routes', layout })
    cleanup = effect()
    return element
  }

  render('/')
  t.after(() => cleanup?.())
  return {
    render,
    transitions,
    attributes,
    stop: () => cleanup?.(),
    displayed: () => displayedLocation,
    scrolls: () => scrolls,
  }
}

test('initial entry keeps the startup screen and renders routes without a transition', (t) => {
  const env = setup(t)
  assert.equal(env.transitions.length, 0)
  const element = env.render('/')
  assert.equal(element.props.children, 'routes')
  assert.equal(env.scrolls(), 0)
})

test('route snapshot captures the old page before committing and scrolling the destination', async (t) => {
  const env = setup(t)
  const element = env.render('/account')
  const transition = env.transitions[0]
  assert.equal(element.props.location.pathname, '/')
  assert.equal(transition.captured, '/')
  assert.equal(env.displayed().pathname, '/')
  assert.equal(env.scrolls(), 0)
  assert.equal(env.attributes.has('data-route-transition'), true)
  transition.update()
  assert.equal(env.displayed().pathname, '/account')
  assert.equal(env.scrolls(), 1)
  transition.finish()
  await transition.finished
  assert.equal(env.attributes.has('data-route-transition'), false)
})

test('a superseded snapshot callback cannot commit a stale destination', async (t) => {
  const env = setup(t)
  env.render('/account')
  const first = env.transitions[0]
  env.render('/membership')
  const second = env.transitions[1]
  assert.equal(first.skipped, true)
  first.update()
  assert.equal(env.displayed().pathname, '/')
  first.finish()
  await first.finished
  assert.equal(env.attributes.has('data-route-transition'), true)
  second.update()
  assert.equal(env.displayed().pathname, '/membership')
  assert.equal(env.scrolls(), 1)
})

test('back navigation captures the last committed page', (t) => {
  const env = setup(t)
  env.render('/account')
  env.transitions[0].update()
  env.render('/')
  assert.equal(env.transitions[1].captured, '/account')
  env.transitions[1].update()
  assert.equal(env.displayed().pathname, '/')
})

test('route changes keep shared navigation in the same layout without View Transition support', (t) => {
  const layout = React.createElement('nav')
  const env = setup(t, { supported: false, layout })
  for (const path of ['/home', '/training', '/exercises', '/home']) {
    const route = env.render(path).props.children
    assert.equal(env.displayed().pathname, path)
    assert.equal(env.transitions.length, 0)
    assert.equal(route.type, Route)
    assert.equal(route.props.element, layout)
    assert.equal(route.props.children, 'routes')
  }
})

test('unmount skips the transition and prevents pending route commits', (t) => {
  const env = setup(t)
  env.render('/account')
  env.stop()
  const transition = env.transitions[0]
  assert.equal(transition.skipped, true)
  assert.equal(env.attributes.has('data-route-transition'), false)
  transition.update()
  assert.equal(env.displayed().pathname, '/')
})

for (const [label, options] of [
  ['reduced motion', { reduced: true }],
  ['unsupported browser', { supported: false }],
  ['active startup', { startup: true }],
  ['another active transition', { busy: true }],
]) {
  test(`${label} commits the destination without starting a page transition`, (t) => {
    const env = setup(t, options)
    env.render('/account')
    assert.equal(env.transitions.length, 0)
    assert.equal(env.displayed().pathname, '/account')
    assert.equal(env.scrolls(), options.startup ? 0 : 1)
  })
}

test('hash and query navigation update routes without a transition or scroll reset', (t) => {
  const env = setup(t)
  env.render('/account', '#password')
  env.transitions[0].update()
  assert.equal(env.scrolls(), 0)
  env.render('/account', '#profile', '?tab=profile')
  assert.equal(env.transitions.length, 1)
  assert.equal(env.displayed().hash, '#profile')
  assert.equal(env.displayed().search, '?tab=profile')
  assert.equal(env.scrolls(), 0)
})

test('resolveRouteDirection classifies tab slides, detail pushes, pops and fades', () => {
  assert.equal(resolveRouteDirection('/home', '/training', 'PUSH'), 'tab-next')
  assert.equal(resolveRouteDirection('/progress', '/nutrition', 'PUSH'), 'tab-prev')
  assert.equal(resolveRouteDirection('/training', '/training/plans/1', 'PUSH'), 'forward')
  assert.equal(resolveRouteDirection('/home', '/account', 'PUSH'), 'forward')
  assert.equal(resolveRouteDirection('/account', '/home', 'PUSH'), 'back')
  assert.equal(resolveRouteDirection('/training/plans/1', '/training', 'POP'), 'back')
  assert.equal(resolveRouteDirection('/', '/login', 'PUSH'), 'fade')
})

test('directional attribute tracks route direction and clears after transition completion', async (t) => {
  const env = setup(t)
  env.render('/home')
  env.transitions[0].update()
  env.transitions[0].finish()
  await env.transitions[0].finished

  env.render('/nutrition')
  assert.equal(env.attributes.get('data-route-direction'), 'tab-next')
  env.transitions[1].update()
  env.transitions[1].finish()
  await env.transitions[1].finished
  assert.equal(env.attributes.has('data-route-direction'), false)

  env.render('/account', '', '', 'POP')
  assert.equal(env.attributes.get('data-route-direction'), 'back')
})
