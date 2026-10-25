import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { createServiceWake, ServiceUnavailableError } from '../src/shared/api/serviceWake.ts'

mock.module('../src/shared/api/serviceWake.ts', {
  namedExports: { serviceWakeEnabled: true, createServiceWake, ServiceUnavailableError },
})
globalThis.BroadcastChannel = undefined
Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true })
let moduleId = 0
const freshClient = () => import(`../src/shared/api/client.ts?test=${moduleId++}`)
const csrf = () => Response.json({ token: 'csrf', headerName: 'X-CSRF-TOKEN' })
const access = () => Response.json({ accessToken: 'access', expiresAt: '2026-10-26T00:00:00Z' })
async function flush() {
  for (let i = 0; i < 60; i++) await Promise.resolve()
}

test('startup and homepage share readiness; concurrent recovery sends one refresh', async () => {
  const client = await freshClient()
  const calls = []
  let ready
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url === '/actuator/health')
      return new Promise((resolve) => {
        ready = () => resolve(Response.json({ status: 'UP' }))
      })
    return url.endsWith('/csrf') ? csrf() : access()
  }
  const controller = new AbortController()
  const pending = Promise.all([
    client.restoreSession(),
    client.restoreSession(),
    client.checkServiceConnection(controller.signal),
  ])
  await flush()
  assert.deepEqual(calls, ['/actuator/health'])
  assert.equal(client.getAuthState().phase, 'connecting')
  ready()
  await pending
  assert.equal(client.getAuthState().status, 'ready')
  assert.deepEqual(calls, ['/actuator/health', '/api/v1/auth/csrf', '/api/v1/auth/refresh'])
})

test('health ready then refresh 401 means anonymous; a health 401 is a connection failure', async () => {
  for (const healthStatus of [200, 401]) {
    const client = await freshClient()
    const calls = []
    globalThis.fetch = async (url) => {
      calls.push(url)
      if (url === '/actuator/health')
        return Response.json({ status: 'UP' }, { status: healthStatus })
      return url.endsWith('/csrf') ? csrf() : Response.json({}, { status: 401 })
    }
    await client.restoreSession()
    assert.equal(client.getAuthState().status, healthStatus === 200 ? 'anonymous' : 'error')
    if (healthStatus === 401) assert.deepEqual(calls, ['/actuator/health'])
  }
})

test('homepage check automatically resumes a recovery interrupted by connection failure', async () => {
  const client = await freshClient()
  let healthy = false
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url === '/actuator/health')
      return Response.json({ status: 'UP' }, { status: healthy ? 200 : 404 })
    return url.endsWith('/csrf') ? csrf() : access()
  }
  await client.restoreSession()
  assert.equal(client.getAuthState().status, 'error')
  healthy = true
  const controller = new AbortController()
  await Promise.all([
    client.checkServiceConnection(controller.signal),
    client.checkServiceConnection(controller.signal),
  ])
  assert.equal(client.getAuthState().status, 'ready')
  assert.equal(calls.filter((url) => url === '/actuator/health').length, 2)
  assert.equal(calls.filter((url) => url.endsWith('/refresh')).length, 1)
})

test('canceled startup cannot publish late results; the next startup can recover', async () => {
  const client = await freshClient()
  let finish
  globalThis.fetch = async () =>
    new Promise((resolve) => {
      finish = resolve
    })
  const controller = new AbortController()
  const pending = client.restoreSession(controller.signal)
  await flush()
  controller.abort()
  await pending
  globalThis.fetch = async (url) =>
    url === '/actuator/health'
      ? Response.json({ status: 'UP' })
      : url.endsWith('/csrf')
        ? csrf()
        : access()
  await client.restoreSession()
  const state = client.getAuthState()
  finish(Response.json({ status: 'DOWN' }))
  await flush()
  assert.equal(client.getAuthState(), state)
  assert.equal(state.status, 'ready')
})

test('logout during a queued refresh cannot restore stale credentials', async () => {
  const client = await freshClient()
  let finish
  globalThis.fetch = async (url) => {
    if (url === '/actuator/health') return Response.json({ status: 'UP' })
    if (url.endsWith('/csrf')) return csrf()
    if (url.endsWith('/refresh'))
      return new Promise((resolve) => {
        finish = resolve
      })
    return new Response(null, { status: 204 })
  }
  const pending = client.restoreSession()
  await flush()
  await client.logout()
  finish(access())
  await pending
  assert.equal(client.getAuthState().status, 'anonymous')
})

test('login, registration and other submitted requests are never replayed on network failure', async () => {
  const client = await freshClient()
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url.endsWith('/csrf')) return csrf()
    throw new TypeError('connection lost after submission')
  }
  for (const mode of ['login', 'register'])
    await assert.rejects(client.authenticate(mode, 'tester', 'password'))
  await assert.rejects(client.requestJson('/api/v1/example', { method: 'POST', body: '{}' }))
  assert.equal(calls.filter((url) => url.endsWith('/login')).length, 1)
  assert.equal(calls.filter((url) => url.endsWith('/register')).length, 1)
  assert.equal(calls.filter((url) => url === '/api/v1/example').length, 1)
  assert.equal(calls.includes('/actuator/health'), false)
})

test('health request keeps its 8-second timeout and a pending probe is cut off at the 120-second deadline', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  const timeouts = []
  t.mock.method(AbortSignal, 'timeout', (milliseconds) => {
    timeouts.push(milliseconds)
    return new AbortController().signal
  })
  const client = await freshClient()
  globalThis.fetch = async (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  const pending = client.restoreSession()
  await flush()
  t.mock.timers.tick(119999)
  await flush()
  assert.equal(client.getAuthState().status, 'loading')
  t.mock.timers.tick(1)
  await pending
  assert.deepEqual(client.getAuthState(), {
    status: 'error',
    error: { kind: 'local', key: 'unavailable' },
  })
  assert.deepEqual(timeouts, [8000])
})

test('HTML, missing health status and DOWN responses retry without starting authentication early', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  const client = await freshClient()
  const replies = [
    new Response('<html>Starting</html>'),
    Response.json({}),
    Response.json({ status: 'DOWN' }),
    Response.json({ status: 'UP' }),
  ]
  let probes = 0
  let refreshes = 0
  globalThis.fetch = async (url) => {
    if (url === '/actuator/health') return replies[probes++]
    if (url.endsWith('/csrf')) return csrf()
    refreshes++
    return access()
  }
  const pending = client.restoreSession()
  await flush()
  for (let i = 0; i < 3; i++) {
    assert.equal(refreshes, 0)
    t.mock.timers.tick(3000)
    await flush()
  }
  await pending
  assert.equal(probes, 4)
  assert.equal(refreshes, 1)
  assert.equal(client.getAuthState().status, 'ready')
})
