import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer as createHttpServer } from 'node:http'
import { createServer as createViteServer } from 'vite'
import { readSse } from '../src/shared/api/sse.ts'

globalThis.BroadcastChannel = undefined
Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true })
const encode = (value) => new TextEncoder().encode(value)

test('SSE decoder preserves split UTF-8 and CRLF frames and ignores heartbeat comments', async () => {
  const wire = encode(
    ': heartbeat\r\n\r\ndata: {"text":"今天轻松一点"}\r\n\r\ndata: {"done":true}\n\n',
  )
  const stream = new ReadableStream({
    start(controller) {
      for (let i = 0; i < wire.length; i += 2) controller.enqueue(wire.slice(i, i + 2))
      controller.close()
    },
  })
  const received = []
  await readSse(stream, (value) => received.push(JSON.parse(value)))
  assert.deepEqual(received, [{ text: '今天轻松一点' }, { done: true }])
})

test('Vite same-origin proxy delivers the first event before the upstream response ends', async () => {
  let finish
  const gate = new Promise((resolve) => {
    finish = resolve
  })
  const backend = createHttpServer(async (request, response) => {
    assert.equal(request.url, '/api/v1/ai/events')
    assert.equal(request.headers.authorization, 'Bearer test-token')
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
    response.write('data: {"text":"先收到这一段"}\n\n')
    await gate
    response.end('data: {"text":"然后完成"}\n\n')
  })
  await new Promise((resolve) => backend.listen(0, '127.0.0.1', resolve))
  const vite = await createViteServer({
    configFile: false,
    root: new URL('../', import.meta.url).pathname,
    logLevel: 'silent',
    server: {
      host: '127.0.0.1',
      port: 0,
      proxy: { '/api': 'http://127.0.0.1:' + backend.address().port },
    },
  })
  const abort = new AbortController()
  try {
    await vite.listen()
    const response = await fetch(
      'http://127.0.0.1:' + vite.httpServer.address().port + '/api/v1/ai/events',
      {
        headers: { Authorization: 'Bearer test-token' },
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]),
      },
    )
    const received = []
    await readSse(response.body, (data) => {
      received.push(JSON.parse(data).text)
      if (received.length === 1) finish()
    })
    assert.deepEqual(received, ['先收到这一段', '然后完成'])
  } finally {
    finish()
    abort.abort()
    await vite.close()
    await new Promise((resolve) => backend.close(resolve))
  }
})

test('authenticated streaming refreshes only the GET subscription and never replays a model turn', async () => {
  const client = await import('../src/shared/api/client.ts?chat=refresh')
  const original = globalThis.fetch
  const calls = []
  let streamAttempts = 0
  globalThis.fetch = async (url, options) => {
    calls.push({ url, method: options.method ?? 'GET' })
    if (url.endsWith('/csrf')) return Response.json({ token: 'csrf', headerName: 'X-CSRF-TOKEN' })
    if (url.endsWith('/refresh')) return Response.json({ accessToken: 'refreshed' })
    if (streamAttempts++ === 0) return Response.json({}, { status: 401 })
    assert.equal(options.headers.get('Authorization'), 'Bearer refreshed')
    return new Response('data: {"cursor":"7","kind":"TEXT"}\n\n', {
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }
  try {
    const events = []
    await client.requestEvents(
      '/api/v1/ai/events?after=6',
      (event) => events.push(event),
      new AbortController().signal,
    )
    assert.equal(events[0].cursor, '7')
    assert.equal(calls.filter((call) => call.url.includes('/events')).length, 2)
    assert.equal(calls.filter((call) => call.url.endsWith('/refresh')).length, 1)
    assert.ok(calls.every((call) => !call.url.includes('/turns')))
  } finally {
    globalThis.fetch = original
  }
})

test('a session change blocks late stream events from the previous account', async () => {
  const client = await import('../src/shared/api/client.ts?chat=logout')
  const original = globalThis.fetch
  let stream
  globalThis.fetch = async (url) => {
    if (url.endsWith('/events'))
      return new Response(
        new ReadableStream({
          start(controller) {
            stream = controller
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      )
    if (url.endsWith('/csrf')) return Response.json({ token: 'csrf', headerName: 'X-CSRF-TOKEN' })
    return new Response(null, { status: 204 })
  }
  try {
    const events = []
    const running = client.requestEvents(
      '/api/v1/ai/events',
      (event) => events.push(event),
      new AbortController().signal,
    )
    while (!stream) await Promise.resolve()
    await client.logout()
    stream.enqueue(encode('data: {"cursor":"9","kind":"TEXT"}\n\n'))
    await assert.rejects(running, (error) => error.code === 'SESSION_CHANGED')
    assert.deepEqual(events, [])
  } finally {
    globalThis.fetch = original
  }
})

test('requestEvents bounds only handshake with connectTimeoutMs and keeps SSE open on keepalive', async () => {
  const originalFetch = globalThis.fetch
  const originalTimers = {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  }
  const encoder = new TextEncoder()
  let controllerRef
  let fetchAborted = false
  const body = new ReadableStream({
    start(controller) {
      controllerRef = controller
    },
  })
  globalThis.fetch = async (_url, init) => {
    init.signal.addEventListener('abort', () => {
      fetchAborted = true
      controllerRef?.error(new DOMException('Aborted', 'AbortError'))
    })
    return new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }
  const clientMod = await import('../src/shared/api/client.ts')
  const events = []
  const callerAbort = new AbortController()
  const promise = clientMod.requestEvents(
    '/api/v1/ai/tasks/t1/stream',
    (value, name) => events.push({ name, value }),
    callerAbort.signal,
    30,
    120,
  )
  await new Promise((r) => originalTimers.setTimeout(r, 50))
  assert.equal(fetchAborted, false, 'connect timeout must be cleared once headers arrive')
  controllerRef.enqueue(encoder.encode(': keepalive\n\n'))
  await new Promise((r) => originalTimers.setTimeout(r, 50))
  controllerRef.enqueue(encoder.encode('event: title_updated\ndata: {"title":"完成"}\n\n'))
  await new Promise((r) => originalTimers.setTimeout(r, 30))
  assert.equal(events.length, 1)
  assert.equal(events[0].name, 'title_updated')

  // Caller abort cancels the underlying fetch stream immediately.
  callerAbort.abort()
  await assert.rejects(() => promise)
  assert.equal(fetchAborted, true)
  globalThis.fetch = originalFetch
})

test('requestEvents idle watchdog aborts stalled SSE connections after idleTimeoutMs', async () => {
  const originalFetch = globalThis.fetch
  let controllerRef
  let fetchAborted = false
  const body = new ReadableStream({
    start(controller) {
      controllerRef = controller
    },
  })
  globalThis.fetch = async (_url, init) => {
    init.signal.addEventListener('abort', () => {
      fetchAborted = true
      controllerRef?.error(new DOMException('Aborted', 'AbortError'))
    })
    return new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }
  const clientMod = await import('../src/shared/api/client.ts')
  const callerAbort = new AbortController()
  await assert.rejects(
    () =>
      clientMod.requestEvents('/api/v1/ai/tasks/t1/stream', () => {}, callerAbort.signal, 200, 40),
    (err) => err?.kind === 'timeout',
  )
  assert.equal(fetchAborted, true)
  globalThis.fetch = originalFetch
})
