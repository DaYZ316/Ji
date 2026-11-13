import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { createStartupProgress } from '../src/shared/ui/startup/startupProgress.ts'

let progress
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, { get: (_, key) => key })',
      }
    if (new URL(url).pathname.endsWith('.svg'))
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default ${JSON.stringify(readFileSync(new URL(url), 'utf8'))}`,
      }
    return nextLoad(url, context)
  },
})
mock.module('../src/shared/ui/startup/startupProgress.ts', {
  namedExports: {
    createStartupProgress,
    startupProgress: new Proxy(
      {},
      {
        get:
          (_, key) =>
          (...args) =>
            progress[key](...args),
      },
    ),
  },
})
const { createStartupScreen } = await import('../src/shared/ui/startup/startupScreen.ts')
const { watchStartupAssets } = await import('../src/shared/ui/startup/startupAssets.ts')
const { transitionLanguage } = await import('../src/shared/ui/startup/transitionLanguage.ts')
const required = ['application', 'session', 'currentUser', 'route', 'assets']

class Element {
  attributes = new Map()
  properties = new Map()
  style = { setProperty: (key, value) => this.properties.set(key, value) }
  dataset = {}
  children = []
  events = new Map()
  inert = false
  removed = false

  setAttribute(key, value) {
    this.attributes.set(key, value)
  }

  removeAttribute(key) {
    this.attributes.delete(key)
  }

  append(...elements) {
    this.children.push(...elements)
  }

  remove() {
    this.removed = true
  }

  addEventListener(name, handler) {
    this.events.set(name, handler)
  }

  querySelector(selector) {
    return selector.includes('fill') ? fill : dot
  }

  getBoundingClientRect() {
    return { x: 600, y: 300, width: 30, height: 30 }
  }
}

let fill, dot

function setup(t, reduced = false) {
  progress = createStartupProgress()
  fill = new Element()
  dot = new Element()
  const root = new Element()
  const html = new Element()
  const body = new Element()
  const frames = new Map()
  let nextFrame = 0,
    now = 0,
    reloads = 0
  const window = {
    innerWidth: 1440,
    innerHeight: 900,
    matchMedia: (query) => ({ matches: query.includes('reduced') && reduced }),
    location: { reload: () => reloads++ },
    setTimeout,
    clearTimeout,
  }
  const document = {
    documentElement: html,
    body,
    images: [],
    fonts: { ready: Promise.resolve() },
    getElementById: () => root,
    createElement: () => new Element(),
  }
  for (const [name, value] of Object.entries({
    window,
    document,
    localStorage: { getItem: () => 'dark' },
    requestAnimationFrame: (callback) => {
      frames.set(++nextFrame, callback)
      return nextFrame
    },
    cancelAnimationFrame: (id) => frames.delete(id),
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
    })
  }

  function step(count = 1) {
    for (let i = 0; i < count; i++) {
      now += 16
      const pending = [...frames.values()]
      frames.clear()
      pending.forEach((callback) => callback(now))
    }
  }

  return { root, html, body, frames, step, window, document, reloads: () => reloads }
}

function complete(exclude = []) {
  for (const key of required) if (!exclude.includes(key)) progress.report(key, true)
}

async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve()
}

test('slow page tasks never fill the logo or move the dot just because time passes', (t) => {
  const env = setup(t)
  const screen = createStartupScreen()
  complete()
  progress.report('home', false)
  env.step(1000)
  const overlay = env.body.children[0]
  assert.equal(overlay.children.length, 0, 'normal loading has no caption')
  assert.ok(overlay.attributes.get('aria-label'))
  assert.ok(Number(fill.attributes.get('y')) > 294)
  assert.ok(Number(overlay.attributes.get('aria-valuenow')) < 100)
  assert.equal(overlay.properties.has('--startup-dot-scale'), false)
  assert.equal(overlay.dataset.revealing, undefined)
  assert.equal(env.root.inert, true)
  screen.dispose()
  assert.equal(env.frames.size, 0)
  assert.equal(env.root.inert, false)
})

test('fills completely, blooms by at most 12%, then reveals before orange fills the screen', (t) => {
  const env = setup(t)
  createStartupScreen()
  complete()
  const overlay = env.body.children[0]
  for (let i = 0; i < 200 && !overlay.properties.has('--startup-dot-scale'); i++) env.step()
  assert.equal(fill.attributes.get('y'), '294')
  assert.equal(overlay.attributes.get('aria-valuenow'), '100')
  assert.equal(overlay.dataset.expanding, undefined)
  assert.equal(overlay.dataset.revealing, undefined)
  env.step(9)
  const scale = Number(overlay.properties.get('--startup-dot-scale'))
  assert.ok(scale > 1 && scale <= 1.12)
  assert.equal(overlay.dataset.expanding, '')
  assert.equal(overlay.dataset.revealing, undefined)
  assert.equal(overlay.properties.get('--startup-x'), '615px')
  assert.equal(overlay.properties.get('--startup-y'), '315px')
  assert.equal(overlay.properties.get('--startup-radius'), '15px')
  assert.equal(overlay.properties.get('--startup-reveal-radius'), '0px')
  env.step(11)
  assert.ok(parseFloat(overlay.properties.get('--startup-radius')) > 15)
  assert.equal(overlay.dataset.revealing, undefined)
  assert.equal(overlay.properties.get('--startup-reveal-radius'), '0px')
  assert.equal(env.root.inert, true)
  env.step()
  assert.equal(overlay.dataset.revealing, '')
  assert.ok(parseFloat(overlay.properties.get('--startup-reveal-radius')) > 0)
  const radiusAtOpening = parseFloat(overlay.properties.get('--startup-radius'))
  assert.ok(radiusAtOpening > Math.hypot(825, 585) * 0.6, 'let orange spread before opening')
  assert.ok(
    radiusAtOpening < Math.hypot(825, 585) * 0.85,
    'page starts opening before orange fills the screen',
  )
  env.window.innerWidth = 2000
  env.window.innerHeight = 700
  let previousOpening = 0
  const openingSteps = []
  for (let i = 0; i < 41; i++) {
    env.step()
    const outer = parseFloat(overlay.properties.get('--startup-radius'))
    const inner = parseFloat(overlay.properties.get('--startup-reveal-radius'))
    assert.ok(inner >= previousOpening)
    assert.ok(inner < outer || overlay.removed, 'orange remains only between the expanding edges')
    openingSteps.push(inner - previousOpening)
    previousOpening = inner
  }
  assert.ok(openingSteps[10] > openingSteps[20] && openingSteps[20] > openingSteps[30])
  assert.ok(previousOpening >= Math.hypot(1385, 385))
  assert.equal(overlay.removed, true)
  assert.equal(env.root.inert, false)
  assert.equal(env.html.dataset.startup, undefined)
  assert.equal(env.frames.size, 0)
  progress.report('later-route', false)
  assert.equal(env.body.children.length, 1)
  assert.equal(progress.isClosed(), true)
})

test('disposing during expansion cancels frames and releases the startup lock', (t) => {
  const env = setup(t)
  const screen = createStartupScreen()
  complete()
  const overlay = env.body.children[0]
  for (let i = 0; i < 200 && overlay.dataset.expanding === undefined; i++) env.step()
  assert.equal(overlay.dataset.expanding, '')
  env.step(10)
  screen.dispose()
  env.step(100)
  assert.equal(overlay.removed, true)
  assert.equal(env.root.inert, false)
  assert.equal(env.html.dataset.startup, undefined)
  assert.equal(env.frames.size, 0)
})

test('dependent tasks and StrictMode replacements block premature completion', () => {
  const tracker = createStartupProgress()
  for (const key of required) tracker.report(key, true)
  const old = tracker.report('account', true)
  const current = tracker.report('account', false)
  old()
  assert.equal(tracker.snapshot().ready, false)
  tracker.report('account', true)
  current()
  assert.equal(tracker.snapshot().ready, true)
  const unmount = tracker.report('route', true)
  unmount()
  assert.equal(tracker.snapshot().ready, false)
})

test('a redirect replacing readiness before the second frame cannot finish startup', (t) => {
  const env = setup(t)
  createStartupScreen()
  complete()
  env.step()
  progress.report('route', false)
  env.step(100)
  assert.equal(progress.isClosed(), false)
  progress.report('route', true)
  env.step(200)
  assert.equal(env.body.children[0].removed, true)
})

test('reduced motion keeps the dot still and skips the completion travel', (t) => {
  const env = setup(t, true)
  createStartupScreen()
  complete(['session'])
  env.step(10)
  assert.equal(env.body.children[0].removed, false)
  progress.report('session', true)
  env.step(2)
  const overlay = env.body.children[0]
  assert.equal(overlay.removed, true)
  assert.equal(overlay.properties.has('--startup-dot-scale'), false)
  assert.equal(overlay.dataset.revealing, undefined)
})

test('application module failure offers reload without pretending loading completed', (t) => {
  const env = setup(t)
  const screen = createStartupScreen()
  screen.fail()
  const overlay = env.body.children[0]
  assert.equal(overlay.attributes.get('role'), 'alert')
  assert.equal(overlay.attributes.has('aria-valuenow'), false)
  assert.equal(env.frames.size, 0)
  overlay.children.at(-1).events.get('click')()
  assert.equal(env.reloads(), 1)
  screen.dispose()
  assert.equal(env.root.inert, false)
})

test('asset phase waits for data content, settles broken images, and ignores lazy images', async (t) => {
  const env = setup(t)
  let fontsReady
  env.document.fonts.ready = new Promise((resolve) => {
    fontsReady = resolve
  })
  let decoded = 0
  env.document.images = [
    {
      loading: 'eager',
      decode: async () => {
        decoded++
        throw new Error('broken image')
      },
    },
    {
      loading: 'lazy',
      decode: async () => {
        throw new Error('must not await lazy image')
      },
    },
  ]
  const cleanup = watchStartupAssets()
  complete(['assets', 'currentUser'])
  env.step(5)
  assert.equal(decoded, 0)
  progress.report('currentUser', true)
  progress.report('account', false)
  env.step(5)
  assert.equal(decoded, 0)
  progress.report('account', true)
  env.step(2)
  await flush()
  assert.equal(decoded, 1)
  assert.equal(progress.snapshot().ready, false)
  fontsReady()
  await flush()
  assert.equal(progress.snapshot().ready, true)
  cleanup()
  assert.equal(env.frames.size, 0)
})

test('asset cleanup ignores stale completions and the 8-second fallback ends asset waits', async (t) => {
  const env = setup(t)
  const timers = new Map()
  let timerId = 0
  env.window.setTimeout = (callback) => {
    timers.set(++timerId, callback)
    return timerId
  }
  env.window.clearTimeout = (id) => timers.delete(id)
  let finishOld
  env.document.fonts.ready = new Promise((resolve) => {
    finishOld = resolve
  })
  const cleanup = watchStartupAssets()
  complete(['assets'])
  env.step(2)
  cleanup()
  finishOld()
  await flush()
  assert.equal(progress.snapshot().ready, false)
  assert.equal(timers.size, 0)
  env.document.fonts.ready = new Promise(() => {})
  const cleanupNext = watchStartupAssets()
  env.step(2)
  for (const callback of [...timers.values()]) callback()
  assert.equal(progress.snapshot().ready, true)
  cleanupNext()
  assert.equal(timers.size, 0)
})

test('language changes paint the loader before updating, deduplicate clicks, and work repeatedly', async (t) => {
  const env = setup(t)
  let finishUpdate
  let calls = 0
  const first = transitionLanguage(() => {
    calls++
    return new Promise((resolve) => {
      finishUpdate = resolve
    })
  })
  const duplicate = transitionLanguage(async () => {
    calls++
  })
  assert.equal(first, duplicate)
  assert.equal(calls, 0)
  env.step(2)
  await flush()
  assert.equal(calls, 1)
  env.step(40)
  assert.equal(env.body.children[0].removed, false)
  finishUpdate()
  for (let i = 0; i < 200; i++) {
    env.step()
    await flush()
  }
  await first
  assert.equal(env.body.children[0].removed, true)
  assert.equal(env.root.inert, false)
  const second = transitionLanguage(async () => {
    calls++
  })
  for (let i = 0; i < 200; i++) {
    env.step()
    await flush()
  }
  await second
  assert.equal(calls, 2)
  assert.equal(env.body.children[1].removed, true)
  assert.equal(env.frames.size, 0)
})

test('a failed language update releases the overlay and remains usable', async (t) => {
  const env = setup(t)
  t.mock.method(console, 'error', () => {})
  const pending = transitionLanguage(async () => {
    throw new Error('language resource failure')
  })
  env.step(2)
  await pending
  assert.equal(env.root.inert, false)
  assert.equal(env.body.children[0].removed, true)
  assert.equal(env.frames.size, 0)
})
