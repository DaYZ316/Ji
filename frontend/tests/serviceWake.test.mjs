import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError } from '../src/shared/api/errors.ts'
import {
  createServiceWake,
  serviceWakeEnabled,
  ServiceUnavailableError,
} from '../src/shared/api/serviceWake.ts'

async function flush() {
  for (let i = 0; i < 30; i++) await Promise.resolve()
}

test('wake waiting is disabled without the deployment flag; legacy requests do not probe health', async () => {
  assert.equal(serviceWakeEnabled, false)
  globalThis.BroadcastChannel = undefined
  const client = await import('../src/shared/api/client.ts')
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    if (url.endsWith('/csrf')) return Response.json({ token: 'csrf', headerName: 'X-CSRF-TOKEN' })
    return Response.json({}, { status: 401 })
  }
  await client.restoreSession()
  assert.equal(client.getAuthState().status, 'anonymous')
  assert.deepEqual(calls, ['/api/v1/auth/csrf', '/api/v1/auth/refresh'])
})

test('immediate readiness is shared and stops all timers', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  let calls = 0
  const wake = createServiceWake(async () => {
    calls++
  })
  await Promise.all([wake.wait(), wake.wait()])
  assert.equal(calls, 1)
  assert.deepEqual(wake.getSnapshot(), { status: 'ready', slow: false })
  t.mock.timers.tick(200000)
  await flush()
  assert.equal(calls, 1)
  assert.equal(wake.getSnapshot().status, 'ready')
})

test('a service ready after 60 seconds stays connecting and shows the slow hint after 8 seconds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  const wake = createServiceWake(async () => {
    if (Date.now() < 60000) throw new ApiError(503, {})
  })
  const pending = wake.wait()
  await flush()
  for (let elapsed = 3000; elapsed <= 60000; elapsed += 3000) {
    t.mock.timers.tick(3000)
    await flush()
    if (elapsed === 9000) assert.deepEqual(wake.getSnapshot(), { status: 'connecting', slow: true })
  }
  await pending
  assert.deepEqual(wake.getSnapshot(), { status: 'ready', slow: false })
})

test('retries network errors, timeouts, gateway errors and unexpected health responses', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  const errors = [
    new TypeError('offline'),
    new DOMException('slow', 'TimeoutError'),
    new ApiError(502, {}),
    new ApiError(503, {}),
    new ApiError(504, {}),
    new SyntaxError('HTML instead of JSON'),
    new ServiceUnavailableError(),
  ]
  let calls = 0
  const wake = createServiceWake(async () => {
    const error = errors[calls++]
    if (error) throw error
  })
  const pending = wake.wait()
  await flush()
  for (let i = 0; i < errors.length; i++) {
    t.mock.timers.tick(3000)
    await flush()
  }
  await pending
  assert.equal(calls, errors.length + 1)
})

test('continuous failure stops at 120 seconds and explicit retry starts a fresh cycle', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  let healthy = false
  let calls = 0
  const wake = createServiceWake(async () => {
    calls++
    if (!healthy) throw new TypeError('offline')
  })
  const rejected = assert.rejects(wake.wait(), ServiceUnavailableError)
  await flush()
  for (let elapsed = 0; elapsed < 120000; elapsed += 3000) {
    t.mock.timers.tick(3000)
    await flush()
  }
  await rejected
  assert.equal(wake.getSnapshot().status, 'error')
  const stoppedAt = calls
  t.mock.timers.tick(300000)
  await flush()
  assert.equal(calls, stoppedAt)
  healthy = true
  await wake.wait()
  assert.equal(wake.getSnapshot().status, 'ready')
})

test('401/403/404 and other non-retryable HTTP errors fail immediately', async () => {
  for (const status of [401, 403, 404, 400, 500]) {
    let calls = 0
    const error = new ApiError(status, {})
    const wake = createServiceWake(async () => {
      calls++
      throw error
    })
    await assert.rejects(wake.wait(), (actual) => actual === error)
    assert.equal(calls, 1)
  }
})

test('canceling one consumer preserves another; canceling all stops retries and stale updates', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  let finish
  let probeSignal
  const wake = createServiceWake((signal) => {
    probeSignal = signal
    return new Promise((resolve) => {
      finish = resolve
    })
  })
  const first = new AbortController()
  const second = new AbortController()
  const canceledFirst = assert.rejects(wake.wait(first.signal), { name: 'AbortError' })
  const canceledSecond = assert.rejects(wake.wait(second.signal), { name: 'AbortError' })
  await flush()
  first.abort()
  await canceledFirst
  assert.equal(probeSignal.aborted, false)
  second.abort()
  await canceledSecond
  assert.equal(probeSignal.aborted, true)
  assert.equal(wake.getSnapshot().status, 'idle')
  finish()
  await flush()
  t.mock.timers.tick(200000)
  await flush()
  assert.deepEqual(wake.getSnapshot(), { status: 'idle', slow: false })
})
