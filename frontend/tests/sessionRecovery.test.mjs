import assert from 'node:assert/strict'
import { test } from 'node:test'

globalThis.BroadcastChannel = undefined
Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true })
let moduleId = 0
const freshClient = () => import(`../src/shared/api/client.ts?test=${moduleId++}`)
const csrf = () => Response.json({ token: 'csrf', headerName: 'X-CSRF-TOKEN' })
const access = () => Response.json({ accessToken: 'access', expiresAt: '2026-10-26T00:00:00Z' })
async function flush() {
  for (let i = 0; i < 60; i++) await Promise.resolve()
}

test('startup restores directly without health probes; concurrent recovery sends one refresh', async () => {
  const client = await freshClient()
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    return url.endsWith('/csrf') ? csrf() : access()
  }
  await Promise.all([client.restoreSession(), client.restoreSession()])
  assert.equal(client.getAuthState().status, 'ready')
  assert.deepEqual(calls, ['/api/v1/auth/csrf', '/api/v1/auth/refresh'])
})

test('refresh 401 means anonymous; server failures remain errors without polling', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  for (const status of [401, 503]) {
    const client = await freshClient()
    const calls = []
    globalThis.fetch = async (url) => {
      calls.push(url)
      return url.endsWith('/csrf') ? csrf() : Response.json({}, { status })
    }
    await client.restoreSession()
    assert.equal(client.getAuthState().status, status === 401 ? 'anonymous' : 'error')
    t.mock.timers.tick(120000)
    await flush()
    assert.deepEqual(calls, ['/api/v1/auth/csrf', '/api/v1/auth/refresh'])
  }
})

test('a health request never starts or resumes session recovery', async () => {
  const client = await freshClient()
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url === '/actuator/health') return Response.json({ status: 'UP' })
    return Response.json({}, { status: 503 })
  }
  await client.restoreSession()
  const failed = client.getAuthState()
  assert.equal(failed.status, 'error')
  assert.deepEqual(await client.requestJson('/actuator/health'), { status: 'UP' })
  assert.equal(client.getAuthState(), failed)
  assert.deepEqual(calls, ['/api/v1/auth/csrf', '/actuator/health'])
})

test('canceled startup cannot publish late results over a new session', async () => {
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
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  const state = client.getAuthState()
  finish(csrf())
  await pending
  assert.equal(client.getAuthState(), state)
  assert.equal(state.status, 'ready')
})

test('logout during a queued refresh cannot restore stale credentials', async () => {
  const client = await freshClient()
  let finish
  globalThis.fetch = async (url) => {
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

test('session recovery retains the single-request 8-second timeout and does not retry', async (t) => {
  const timeouts = []
  const timeout = new AbortController()
  t.mock.method(AbortSignal, 'timeout', (milliseconds) => {
    timeouts.push(milliseconds)
    return timeout.signal
  })
  const client = await freshClient()
  const calls = []
  globalThis.fetch = async (url, { signal }) => {
    calls.push(url)
    return new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  }
  const pending = client.restoreSession()
  await flush()
  timeout.abort(new DOMException('Timed out', 'TimeoutError'))
  await pending
  assert.deepEqual(client.getAuthState(), {
    status: 'error',
    error: { kind: 'local', key: 'network' },
  })
  assert.deepEqual(timeouts, [8000])
  assert.deepEqual(calls, ['/api/v1/auth/csrf'])
})

test('OAuth credential failures and uncertain writes are never replayed or treated as logout', async () => {
  const client = await freshClient()
  const calls = []
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url.endsWith('/csrf')) return csrf()
    if (url.endsWith('/refresh')) return access()
    if (url.endsWith('/bind'))
      return Response.json({ code: 'INVALID_CREDENTIALS' }, { status: 401 })
    throw new TypeError('uncertain write result')
  }
  await assert.rejects(
    client.oauthWrite('/api/v1/auth/oauth/pending/bind', 'POST', {}),
    (error) => error.code === 'INVALID_CREDENTIALS',
  )
  assert.equal(client.getAuthState().status, 'ready')
  await assert.rejects(client.oauthWrite('/api/v1/auth/oauth/bindings/example', 'DELETE', {}))
  assert.equal(calls.filter((url) => url.endsWith('/bind')).length, 1)
  assert.equal(calls.filter((url) => url.endsWith('/bindings/example')).length, 1)
})

test('expired session recovery stops OAuth writes before submission', async () => {
  const client = await freshClient()
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    return url.endsWith('/csrf')
      ? csrf()
      : Response.json({ code: 'UNAUTHENTICATED' }, { status: 401 })
  }
  await assert.rejects(client.oauthWrite('/api/v1/auth/oauth/pending/bind', 'POST', {}))
  assert.equal(client.getAuthState().status, 'anonymous')
  assert.equal(
    calls.some((url) => url.endsWith('/pending/bind')),
    false,
  )
})

test('OAuth replacement confirmation does not publish a new session; successful completion does', async () => {
  const client = await freshClient()
  globalThis.fetch = async (url) =>
    url.endsWith('/csrf')
      ? csrf()
      : Response.json({ replacement: { username: 'target' }, accessToken: null })
  await client.oauthWrite('/api/v1/auth/oauth/pending/bind', 'POST', {})
  assert.equal(client.getAuthState().status, 'loading')
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.oauthWrite('/api/v1/auth/oauth/pending/bind', 'POST', {})
  assert.equal(client.getAuthState().status, 'ready')
})
