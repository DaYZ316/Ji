import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

let slots, cursor, effect, cleanup, requests, respond
Object.defineProperty(globalThis, 'document', {
  configurable: true,
  writable: true,
  value: undefined,
})
mock.module('react', {
  exports: {
    useState(initial) {
      const index = cursor++
      slots[index] ??= initial
      return [
        slots[index],
        (update) => {
          slots[index] = update(slots[index])
        },
      ]
    },
    useRef(initial) {
      const index = cursor++
      return (slots[index] ??= { current: initial })
    },
    useEffect(create) {
      effect = create
    },
  },
})
mock.module('../src/shared/api/client.ts', {
  exports: {
    requestJson: async (url, options) => {
      requests.push({ url, ...options })
      return respond(url, options)
    },
  },
})
const { useOfficialQuotas } = await import('../src/pages/account/useOfficialQuotas.ts')
const tick = () => new Promise((resolve) => setImmediate(resolve))
const view = { status: 'OK', windows: [{ remainingPercent: 70 }], checkedAt: 'saved' }

function setup(t) {
  slots = []
  cursor = 0
  requests = []
  let interval, visibility
  const document = {
    visibilityState: 'visible',
    addEventListener: (_, callback) => {
      visibility = callback
    },
    removeEventListener: () => {
      visibility = undefined
    },
  }
  t.mock.property(globalThis, 'document', document)
  t.mock.method(globalThis, 'setInterval', (callback) => {
    interval = callback
    return 1
  })
  t.mock.method(globalThis, 'clearInterval', () => {
    interval = undefined
  })
  t.after(() => cleanup?.())
  return { document, poll: () => interval?.(), visibility: () => visibility?.() }
}

test('only the active channel is queried; manual and visible refresh retain last success on failure', async (t) => {
  const env = setup(t)
  const releases = []
  respond = () => new Promise((resolve) => releases.push(resolve))
  const hook = useOfficialQuotas({ id: '0' })
  cleanup = effect()
  assert.equal(requests.length, 1)
  assert.ok(requests.every(({ url }) => url.startsWith('/api/v1/admin/ai/connections/')))
  releases.splice(0).forEach((resolve) => resolve(view))
  await tick()
  assert.equal(requests.length, 1)
  hook.refresh('standby')
  assert.equal(requests.length, 1)
  respond = async () => {
    throw new Error('offline')
  }
  hook.refresh('0')
  await tick()
  assert.ok(requests.at(-1).url.endsWith('/0/quota?refresh=true'))
  assert.equal(slots[0]['0'].stale, true)
  assert.equal(slots[0]['0'].windows[0].remainingPercent, 70)
  env.document.visibilityState = 'hidden'
  const count = requests.length
  env.poll()
  assert.equal(requests.length, count)
  env.document.visibilityState = 'visible'
  env.visibility()
  await tick()
  assert.equal(requests.length, count + 1)
})

test('cleanup cancels requests and a late response cannot restore old channel quotas', async (t) => {
  const env = setup(t)
  let release
  respond = () =>
    new Promise((resolve) => {
      release = resolve
    })
  useOfficialQuotas({ id: 'old' })
  cleanup = effect()
  cleanup()
  assert.equal(requests[0].signal.aborted, true)
  release(view)
  await tick()
  assert.equal(slots[0].old, undefined)
  const count = requests.length
  env.poll()
  env.visibility()
  assert.equal(requests.length, count)
})

test('disabled or environment-only service does not query saved standby channels', (t) => {
  setup(t)
  useOfficialQuotas(undefined)
  cleanup = effect()
  assert.equal(requests.length, 0)
})
