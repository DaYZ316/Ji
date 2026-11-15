import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

globalThis.window = undefined
globalThis.document = undefined
globalThis.getComputedStyle = undefined
globalThis.MutationObserver = undefined

let refs, effects, cursor
mock.module('react', {
  namedExports: {
    useRef: (value) => (refs[cursor++] ??= { current: value }),
    useEffect: (callback) => effects.push(callback),
  },
})
const { useWelcomeStepMotion } = await import('../src/pages/account/useWelcomeStepMotion.ts')

function setup(t, { startup = true, reduced = false } = {}) {
  refs = []
  effects = []
  cursor = 0
  const mutations = new Set()
  const animations = []
  const node = {
    inert: false,
    animate: () => {
      const animation = {
        playState: 'running',
        pause() {
          this.playState = 'paused'
        },
        play() {
          this.playState = 'running'
        },
        cancel() {
          this.playState = 'idle'
        },
      }
      animations.push(animation)
      return animation
    },
  }
  t.mock.property(globalThis, 'window', { matchMedia: () => ({ matches: reduced }) })
  t.mock.property(globalThis, 'document', {
    documentElement: { hasAttribute: () => startup },
  })
  t.mock.property(globalThis, 'getComputedStyle', () => ({
    getPropertyValue: (key) => (key === '--motion-move' ? '300ms' : 'ease-out'),
  }))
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
  const { panel } = useWelcomeStepMotion('identity', true)
  panel.current = node
  const cleanups = effects.map((effect) => effect())
  const cleanup = () => cleanups.forEach((stop) => stop?.())
  t.after(cleanup)
  return {
    animations,
    mutations,
    cleanup,
    reduceMotion: () => (reduced = true),
    finishStartup: () => {
      startup = false
      for (const callback of mutations) callback()
    },
  }
}

test('Welcome Web Animation stays at its beginning until startup completes', (t) => {
  const env = setup(t)
  assert.equal(env.animations[0].playState, 'paused')
  env.finishStartup()
  assert.equal(env.animations[0].playState, 'running')
  assert.equal(env.mutations.size, 0)
})

test('Welcome entrance without a curtain starts immediately', (t) => {
  const env = setup(t, { startup: false })
  assert.equal(env.animations[0].playState, 'running')
  assert.equal(env.mutations.size, 0)
})

test('unmount during startup never resumes a departed Welcome entrance', (t) => {
  const env = setup(t)
  env.cleanup()
  env.finishStartup()
  assert.equal(env.animations[0].playState, 'idle')
  assert.equal(env.mutations.size, 0)
})

test('reduced motion creates no Welcome entrance or pending startup listener', (t) => {
  const env = setup(t, { reduced: true })
  assert.equal(env.animations.length, 0)
  assert.equal(env.mutations.size, 0)
})

test('enabling reduced motion during startup cancels the held entrance', (t) => {
  const env = setup(t)
  env.reduceMotion()
  env.finishStartup()
  assert.equal(env.animations[0].playState, 'idle')
  assert.equal(env.mutations.size, 0)
})
