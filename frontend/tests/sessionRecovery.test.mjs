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

test('expired access refresh preserves the ready session while retrying an onboarding save', async () => {
  const client = await freshClient()
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  const session = client.getAuthState()
  let notifications = 0
  const unsubscribe = client.subscribeAuth(() => notifications++)
  const calls = []
  const body = JSON.stringify({ nickname: '新昵称', email: null })
  globalThis.fetch = async (url, options) => {
    calls.push({ url, body: options.body })
    if (url.endsWith('/csrf')) return csrf()
    if (url.endsWith('/refresh')) return access()
    if (calls.filter((call) => call.url.endsWith('/identity')).length === 1)
      return Response.json({}, { status: 401 })
    return Response.json({ onboardingStep: 'BODY' })
  }
  try {
    assert.deepEqual(
      await client.requestJson('/api/v1/users/me/onboarding/identity', { method: 'PUT', body }),
      { onboardingStep: 'BODY' },
    )
    assert.equal(client.getAuthState(), session)
    assert.equal(notifications, 0)
    assert.deepEqual(
      calls.filter((call) => call.url.endsWith('/identity')).map((call) => call.body),
      [body, body],
    )
    assert.equal(calls.filter((call) => call.url.endsWith('/refresh')).length, 1)
  } finally {
    unsubscribe()
  }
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
    error: { kind: 'local', key: 'timeout' },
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
      return Response.json(
        { code: 'INVALID_CREDENTIALS', detail: 'Incorrect username or password.' },
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
      )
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
      : Response.json(
          { code: 'UNAUTHENTICATED', detail: 'Log in again.' },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        )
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

test('request boundary classifies transport and response failures without replaying writes', async () => {
  const { describeError } = await import('../src/shared/api/errors.ts')
  const client = await freshClient()
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  let calls = 0
  globalThis.fetch = async (url) => {
    if (url.endsWith('/csrf')) return csrf()
    calls++
    throw new TypeError('private transport detail')
  }
  await assert.rejects(
    client.requestJson('/api/v1/example'),
    (error) => describeError(error).key === 'network',
  )
  await assert.rejects(
    client.requestJson('/api/v1/example', { method: 'POST', body: '{}' }),
    (error) => describeError(error).key === 'unknownOutcome',
  )
  assert.equal(calls, 2)
  globalThis.fetch = async (url) =>
    url.endsWith('/csrf')
      ? csrf()
      : new Response('<html>private proxy detail</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        })
  await assert.rejects(
    client.requestJson('/api/v1/example'),
    (error) => !error.message && describeError(error).key === 'unavailable',
  )
  await assert.rejects(
    client.requestJson('/api/v1/example', { method: 'PUT', body: '{}' }),
    (error) => !error.message && describeError(error).key === 'unknownOutcome',
  )
  globalThis.fetch = async (url) =>
    url.endsWith('/csrf')
      ? csrf()
      : Response.json({ detail: { stack: 'private' }, fields: ['private'] }, { status: 400 })
  await assert.rejects(
    client.requestJson('/api/v1/example'),
    (error) => !error.message && describeError(error).key === 'request',
  )
  globalThis.fetch = async () =>
    Response.json({ detail: 'private exception text', stack: 'private stack' }, { status: 500 })
  await assert.rejects(
    client.requestJson('/api/v1/example'),
    (error) => !error.message && describeError(error).key === 'unavailable',
  )
  globalThis.fetch = async (url) =>
    url.endsWith('/csrf') ? csrf() : new Response('<html>private</html>', { status: 200 })
  await assert.rejects(
    client.requestJson('/api/v1/example'),
    (error) => describeError(error).key === 'invalidResponse',
  )
  await assert.rejects(
    client.requestJson('/api/v1/example', { method: 'PUT', body: '{}' }),
    (error) => describeError(error).key === 'unknownOutcome',
  )
})

test('a CSRF preflight failure never claims the business write might have been saved', async () => {
  const { describeError } = await import('../src/shared/api/errors.ts')
  const client = await freshClient()
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    throw new TypeError('connection')
  }
  await assert.rejects(
    client.authenticate('register', 'test_user', 'password'),
    (error) => describeError(error).key === 'network',
  )
  assert.deepEqual(calls, ['/api/v1/auth/csrf'])
})

test('a refresh failure before changing the password does not claim the password might have changed', async () => {
  const { describeError } = await import('../src/shared/api/errors.ts')
  const client = await freshClient()
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url.endsWith('/csrf')) return csrf()
    throw new TypeError('connection lost during refresh')
  }
  await assert.rejects(
    client.changePassword('current-password', 'new-password'),
    (error) => describeError(error).key === 'network',
  )
  assert.deepEqual(calls, ['/api/v1/auth/csrf', '/api/v1/auth/refresh'])
})

test('AI upstream authentication errors do not refresh the Ji session or replay requests', async () => {
  const client = await freshClient()
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    if (url.endsWith('/csrf')) return csrf()
    return Response.json(
      { status: 502, code: 'AI_UPSTREAM_AUTH_FAILED', detail: 'Provider rejected key' },
      {
        status: 502,
        headers: { 'Content-Type': 'application/problem+json' },
      },
    )
  }
  await assert.rejects(
    client.requestJson('/api/v1/ai/checks', {
      method: 'POST',
      body: JSON.stringify({ source: 'BUILTIN' }),
      timeoutMs: 25000,
    }),
    (error) => error.code === 'AI_UPSTREAM_AUTH_FAILED',
  )
  assert.deepEqual(
    calls.map((call) => call.url),
    ['/api/v1/auth/csrf', '/api/v1/ai/checks'],
  )
  assert.equal(client.getAuthState().status, 'ready')
  assert.equal(calls[1].options.timeoutMs, undefined)
})

test('concurrent authorized requests wait for an in-flight refresh and use the new token without extra 401s', async () => {
  const client = await freshClient()
  globalThis.fetch = async (url) => (url.endsWith('/csrf') ? csrf() : access())
  await client.restoreSession()
  let finishRefresh
  const calls = []
  globalThis.fetch = async (url, options = {}) => {
    const auth = new Headers(options.headers).get('Authorization')
    calls.push({ url, auth })
    if (url.endsWith('/csrf')) return csrf()
    if (url.endsWith('/refresh'))
      return new Promise((resolve) => {
        finishRefresh = () =>
          resolve(Response.json({ accessToken: 'fresh-access', expiresAt: '2026-10-27T00:00:00Z' }))
      })
    if (auth === 'Bearer access') return Response.json({}, { status: 401 })
    return Response.json({ ok: true, url })
  }
  const first = client.requestJson('/api/v1/ai/tasks/1')
  await flush()
  const canceled = new AbortController()
  const abortedWhileWaiting = client.requestJson('/api/v1/ai/tasks/aborted', {
    signal: canceled.signal,
  })
  const second = client.requestJson('/api/v1/ai/tasks/1/entries?page=0')
  const third = client.requestJson('/api/v1/ai/tasks/2')
  canceled.abort(new DOMException('Aborted', 'AbortError'))
  await assert.rejects(abortedWhileWaiting, (error) => error.name === 'AbortError')
  assert.equal(calls.filter((call) => call.url.startsWith('/api/v1/ai/tasks/')).length, 1)
  finishRefresh()
  const [r1, r2, r3] = await Promise.all([first, second, third])
  assert.equal(r1.ok, true)
  assert.equal(r2.ok, true)
  assert.equal(r3.ok, true)
  assert.equal(calls.filter((call) => call.url.endsWith('/refresh')).length, 1)
  assert.equal(
    calls.filter((call) => call.auth === 'Bearer access' && call.url.startsWith('/api/v1/ai/'))
      .length,
    1,
  )
  assert.equal(
    calls.filter(
      (call) => call.auth === 'Bearer fresh-access' && call.url.startsWith('/api/v1/ai/'),
    ).length,
    3,
  )
})
