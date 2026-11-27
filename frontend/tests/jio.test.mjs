import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as React from 'react'
import { ApiError, RequestFailure } from '../src/shared/api/errors.ts'

let slots = [],
  cursor = 0,
  effects = [],
  calls = [],
  timers = new Map(),
  timerId = 0
let responder
const originalSetTimeout = globalThis.setTimeout
const originalClearTimeout = globalThis.clearTimeout
globalThis.setTimeout = (fn, delay = 0) => {
  const id = ++timerId
  timers.set(id, { fn, delay })
  return id
}
globalThis.clearTimeout = (id) => timers.delete(id)
const handlers = new Map()
globalThis.window = {
  addEventListener(name, handler) {
    if (!handlers.has(name)) handlers.set(name, new Set())
    handlers.get(name).add(handler)
  },
  removeEventListener(name, handler) {
    handlers.get(name)?.delete(handler)
  },
  dispatchEvent(event) {
    handlers.get(event.type)?.forEach((handler) => handler(event))
  },
}
const changed = (old, dependencies) =>
  !old || dependencies.some((value, i) => old.dependencies[i] !== value)
mock.module('react', {
  namedExports: {
    ...React,
    useState(initial) {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = typeof initial === 'function' ? initial() : initial
      return [
        slots[i],
        (next) => {
          slots[i] = typeof next === 'function' ? next(slots[i]) : next
        },
      ]
    },
    useRef(initial) {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = { current: initial }
      return slots[i]
    },
    useCallback(fn, dependencies) {
      const i = cursor++
      if (changed(slots[i], dependencies)) slots[i] = { fn, dependencies }
      return slots[i].fn
    },
    useEffect(create, dependencies) {
      const i = cursor++,
        old = slots[i]
      if (changed(old, dependencies)) {
        old?.cleanup?.()
        const effect = { create, dependencies }
        slots[i] = effect
        effects.push(effect)
      }
    },
  },
})
mock.module('../src/shared/api/client.ts', {
  namedExports: {
    ApiError,
    describeError: () => ({ kind: 'local', key: 'unavailable' }),
    requestJson(path, options = {}) {
      calls.push({ path, options })
      return responder(path, options)
    },
    requestEvents() {
      return Promise.resolve()
    },
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: {
    useErrorNotification() {},
  },
})
const { useJioTask } = await import('../src/pages/training/useJioTask.ts')
const task = (changes = {}) => ({
  id: 'task',
  version: 0,
  status: 'OPEN',
  processing: false,
  lastTurnOperationId: null,
  errorCode: null,
  ...changes,
})
const unmount = () => slots.forEach((slot) => slot?.cleanup?.())
const render = (active = true, accumulate = false, onSnapshot, liveConnected = false) => {
  cursor = 0
  const hook = useJioTask('task', active, accumulate, onSnapshot, liveConnected)
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return hook
}
const flush = async () => {
  for (let i = 0; i < 16; i++) await Promise.resolve()
}

async function setup() {
  unmount()
  slots = []
  effects = []
  calls = []
  timers = new Map()
  responder = async (path) => (path.includes('/entries') ? { items: [], totalPages: 0 } : task())
  render()
  await flush()
  return render()
}

test('accepted turn survives polling setup without aborting its write signal', async () => {
  let hook = await setup()
  let server = task()
  responder = async (path, options) => {
    if (options.method === 'POST') {
      server = task({ version: 1, processing: true, lastTurnOperationId: 'turn' })
      return server
    }
    return path.includes('/entries') ? { items: [], totalPages: 0 } : server
  }
  const accepted = await hook.run('turns', 'POST', {
    operationId: 'turn',
    version: 0,
    message: '缩短训练',
  })
  assert.equal(accepted.processing, true)
  render()
  await flush()
  hook = render()
  assert.equal(calls.find((call) => call.options.method === 'POST').options.signal.aborted, false)
  assert.equal(hook.task.processing, true)
  assert.ok(timers.size > 0)
  unmount()
})

test('uncertain writes are read back without replaying model requests', async () => {
  let hook = await setup()
  responder = async (path, options) => {
    if (options.method) throw new RequestFailure('timeout', true)
    return path.includes('/entries')
      ? { items: [], totalPages: 0 }
      : task({ version: 2, lastTurnOperationId: 'original' })
  }
  await hook.run('turns', 'POST', { operationId: 'original', version: 0, message: '安排训练' })
  hook = render()
  assert.equal(hook.blocked, 'uncertain')
  const recovered = await hook.reconcile()
  assert.equal(recovered.turnAccepted, true)
  assert.equal(calls.filter((call) => call.options.method === 'POST').length, 1)
  unmount()
})

test('uncertain resubmit reads back the edited request as accepted', async () => {
  let hook = await setup()
  responder = async (path, options) => {
    if (options.method) throw new RequestFailure('timeout', true)
    if (path.includes('/entries'))
      return {
        items: [
          {
            id: 'user',
            operationId: 'resubmitted',
            kind: 'USER',
            content: '修改后',
            createdAt: '2026-11-05T03:00:00Z',
          },
        ],
        totalPages: 1,
      }
    return task({ version: 1, lastTurnOperationId: 'resubmitted' })
  }
  await hook.run('entries/user/resubmit', 'POST', {
    operationId: 'resubmitted',
    version: 0,
    message: '修改后',
  })
  hook = render()
  assert.equal(hook.blocked, 'uncertain')
  const recovered = await hook.reconcile()
  assert.equal(recovered.turnAccepted, true)
  assert.equal(calls.filter((call) => call.options.method === 'POST').length, 1)
  unmount()
})

test('stale accumulated entries disappear while loaded older pages remain', async () => {
  unmount()
  slots = []
  effects = []
  calls = []
  timers = new Map()
  let page = [
    {
      id: 'stale',
      operationId: 'turn',
      kind: 'ASSISTANT',
      content: { rationale: '旧回复' },
      createdAt: '2026-11-05T03:00:02Z',
    },
    {
      id: 'older',
      operationId: 'old',
      kind: 'USER',
      content: '更早',
      createdAt: '2026-11-05T03:00:00Z',
    },
  ]
  responder = async (path) =>
    path.includes('/entries') ? { items: page, totalPages: 2 } : task({ version: 1 })
  render(true, true)
  await flush()
  page = [
    {
      id: 'fresh',
      operationId: 'new',
      kind: 'USER',
      content: '新请求',
      createdAt: '2026-11-05T03:00:04Z',
    },
    {
      id: 'boundary',
      operationId: 'old',
      kind: 'USER',
      content: '边界',
      createdAt: '2026-11-05T03:00:01Z',
    },
  ]
  globalThis.window.dispatchEvent({ type: 'focus' })
  await flush()
  const hook = render(true, true)
  const ids = hook.entries.map((entry) => entry.id)
  assert.ok(ids.includes('fresh'))
  assert.ok(ids.includes('older'))
  assert.equal(ids.includes('stale'), false)
  unmount()
})

test('a replaced historical turn discards accumulated pages even when the request left page zero', async () => {
  await setup()
  const stale = {
    id: 'deleted-user',
    operationId: 'deleted-turn',
    kind: 'USER',
    content: '已删除的后续请求',
    createdAt: '2026-11-05T03:00:00Z',
  }
  let server = task({ agent: true, version: 1, lastTurnOperationId: 'deleted-turn' })
  let items = [stale]
  responder = async (path) => (path.includes('/entries') ? { items, totalPages: 3 } : server)
  render(true, true)
  await flush()
  assert.equal(render(true, true).entries[0].id, stale.id)
  server = task({ agent: true, version: 2, lastTurnOperationId: 'replacement' })
  items = [{ ...stale, id: 'new-reply', kind: 'ASSISTANT', createdAt: '2026-11-05T04:00:00Z' }]
  globalThis.window.dispatchEvent({ type: 'focus' })
  await flush()
  assert.deepEqual(
    render(true, true).entries.map((entry) => entry.id),
    ['new-reply'],
  )
  unmount()
})

test('a late snapshot cannot restore deleted messages after an accepted resubmit', async () => {
  await setup()
  let finishOld
  let readingOld = true
  let server = task()
  const observations = []
  const observe = (row) => observations.push(row.version)
  responder = async (path, options) => {
    if (options.method) {
      server = task({ agent: true, version: 2, lastTurnOperationId: 'replacement' })
      return server
    }
    if (path.includes('/entries')) {
      if (readingOld)
        return new Promise((resolve) => {
          finishOld = resolve
        })
      return { items: [], totalPages: 0 }
    }
    return server
  }
  let hook = render(true, true, observe)
  readingOld = false
  await hook.run('entries/user/resubmit', 'POST', {
    operationId: 'replacement',
    version: 0,
    message: '修改后',
  })
  finishOld({ items: [{ id: 'deleted', kind: 'USER', createdAt: '' }], totalPages: 1 })
  await flush()
  hook = render(true, true, observe)
  assert.equal(hook.task.version, 2)
  assert.equal(hook.entries.length, 0)
  assert.equal(observations.includes(0), false)
  unmount()
})

test('stopping keeps partial output with its interrupted state in subsequent reads', async () => {
  await setup()
  const partial = {
    id: 'partial',
    operationId: 'stopped-turn',
    kind: 'ASSISTANT',
    content: { rationale: '已经输出的部分', streamState: 'INTERRUPTED' },
    createdAt: '2026-11-05T03:00:00Z',
  }
  responder = async (path) =>
    path.includes('/entries')
      ? { items: [partial], totalPages: 1 }
      : task({
          agent: true,
          version: 2,
          displayState: 'STOPPED',
          lastTurnOperationId: 'stopped-turn',
        })
  render(true, true)
  await flush()
  globalThis.window.dispatchEvent({ type: 'focus' })
  await flush()
  const hook = render(true, true)
  assert.equal(hook.task.processing, false)
  assert.equal(hook.task.displayState, 'STOPPED')
  assert.equal(hook.entries[0].content.rationale, '已经输出的部分')
  assert.equal(hook.entries[0].content.streamState, 'INTERRUPTED')
  unmount()
})

test('version conflicts block further writes until the user reads latest state', async () => {
  let hook = await setup()
  responder = async (path, options) => {
    if (options.method) throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT' })
    return path.includes('/entries') ? { items: [], totalPages: 0 } : task({ version: 3 })
  }
  await hook.run('apply', 'POST', { operationId: 'apply', version: 0, artifactRevisionId: 'old' })
  hook = render()
  assert.equal(hook.blocked, 'conflict')
  await hook.run('apply', 'POST', { operationId: 'again', version: 0 })
  assert.equal(calls.filter((call) => call.options.method).length, 1)
  await hook.reconcile()
  hook = render()
  assert.equal(hook.blocked, undefined)
  assert.equal(hook.task.version, 3)
  unmount()
})

test('204 deletion is acknowledged without reading a deleted resource', async () => {
  const hook = await setup()
  calls = []
  responder = async () => undefined
  assert.equal((await hook.run('', 'DELETE', { operationId: 'delete', version: 0 })).id, 'task')
  assert.equal(calls.length, 1)
  unmount()
})

test('saved entries load without creating or overwriting messages from stream events', async () => {
  await setup()
  const createdAt = '2026-11-05T03:00:00Z'
  globalThis.window.dispatchEvent({
    type: 'ji:jio-stream',
    detail: {
      kind: 'TEXT',
      taskId: 'task',
      operationId: 'turn',
      data: { entryId: 'reply', text: '今天', streamState: 'STREAMING', createdAt },
    },
  })
  let hook = render()
  assert.equal(hook.entries.length, 0)
  responder = async (path) =>
    path.includes('/entries')
      ? {
          items: [
            {
              id: 'reply',
              operationId: 'turn',
              kind: 'ASSISTANT',
              createdAt,
              content: {
                rationale: '今天轻松一点',
                questions: [],
                memories: [],
                streamState: 'COMPLETE',
              },
            },
          ],
          totalPages: 1,
        }
      : task({ version: 1, agent: true })
  await hook.reconcile()
  hook = render()
  assert.equal(hook.entries[0].content.rationale, '今天轻松一点')
  assert.equal(hook.entries[0].content.streamState, 'COMPLETE')
  assert.equal(calls.filter((call) => call.options.method).length, 0)
  unmount()
})
test('new first-page snapshots retain messages already loaded in the sidebar', async () => {
  await setup()
  const entry = (id, date) => ({ id, kind: 'USER', content: id, createdAt: date })
  responder = async (path) =>
    path.includes('/entries')
      ? { items: [entry('older', '2026-11-05T03:00:00Z')], totalPages: 2 }
      : task({ agent: true })
  render(true, true)
  await flush()
  let hook = render(true, true)
  responder = async (path) =>
    path.includes('/entries')
      ? { items: [entry('newest', '2026-11-05T03:01:00Z')], totalPages: 2 }
      : task({ agent: true, version: 1 })
  await hook.reconcile()
  hook = render(true, true)
  assert.deepEqual(
    hook.entries.map((item) => item.id),
    ['newest', 'older'],
  )
  unmount()
})

test('uncertain chat consent is recognized from its durable user entry after the original tool turn resumes', async () => {
  let hook = await setup()
  responder = async (path, options) => {
    if (options.method) throw new RequestFailure('timeout', true)
    return path.includes('/entries')
      ? {
          items: [
            {
              id: 'consent-message',
              operationId: 'consent-turn',
              kind: 'USER',
              content: '就这样改',
              createdAt: '2026-11-05T03:00:00Z',
            },
          ],
          totalPages: 1,
        }
      : task({ agent: true, version: 4, lastTurnOperationId: 'original-tool-turn' })
  }
  await hook.run('turns', 'POST', { operationId: 'consent-turn', version: 0, message: '就这样改' })
  hook = render()
  assert.equal((await hook.reconcile()).turnAccepted, true)
  assert.equal(calls.filter((call) => call.options.method === 'POST').length, 1)
  unmount()
})

test('the sidebar receives saved content before rendering and aborted reads cannot create ghost replies', async () => {
  await setup()
  const observed = []
  const observe = (row, entries) => observed.push({ row, entries })
  const saved = {
    id: 'reply',
    kind: 'ASSISTANT',
    content: { rationale: '轮询补读', streamState: 'COMPLETE' },
    createdAt: '',
  }
  responder = async (path) =>
    path.includes('/entries')
      ? { items: [saved], totalPages: 2 }
      : task({ agent: true, version: 1 })
  render(true, true, observe)
  await flush()
  const hook = render(true, true, observe)
  assert.equal(observed[0].entries[0], saved)
  assert.equal(hook.entries[0], saved)
  const before = observed.length
  let finish
  responder = async (path) =>
    path.includes('/entries')
      ? new Promise((resolve) => {
          finish = resolve
        })
      : task({ agent: true, version: 2 })
  hook.setPage(1)
  render(true, true, observe)
  unmount()
  finish({ items: [{ ...saved, id: 'late' }], totalPages: 2 })
  await flush()
  assert.equal(observed.length, before)
})

test('repeated focus and stream events coalesce into single-flight polling with at most one active timer', async () => {
  unmount()
  slots = []
  effects = []
  calls = []
  timers = new Map()
  let resolvers = []
  responder = (path) =>
    new Promise((resolve) => {
      resolvers.push(() =>
        resolve(
          path.includes('/entries')
            ? { items: [], totalPages: 0 }
            : task({ version: 1, processing: true }),
        ),
      )
    })
  render(true, true)
  assert.equal(calls.length, 2)
  // Multiple events while initial poll is in-flight must not start overlapping requests.
  globalThis.window.dispatchEvent({ type: 'focus' })
  globalThis.window.dispatchEvent({ type: 'ji:jio-task-updated' })
  globalThis.window.dispatchEvent({
    type: 'ji:jio-stream',
    detail: { kind: 'STATE', taskId: 'task' },
  })
  assert.equal(calls.length, 2)
  // Complete initial pair -> single coalesced rerun fires immediately.
  for (const resolve of resolvers.splice(0)) resolve()
  await flush()
  assert.equal(calls.length, 4)
  // Complete coalesced rerun -> only one 1500ms polling timer remains (plus any 150ms debounce if unfired).
  for (const resolve of resolvers.splice(0)) resolve()
  await flush()
  const pollTimers = [...timers.values()].filter((entry) => entry.delay === 1500)
  assert.equal(pollTimers.length, 1)
  // Firing the 150ms stream debounce replaces the polling timer rather than multiplying chains.
  const debounce = [...timers.entries()].find(([, entry]) => entry.delay === 150)
  if (debounce) {
    timers.delete(debounce[0])
    debounce[1].fn()
    for (const resolve of resolvers.splice(0)) resolve()
    await flush()
  }
  assert.equal(timers.size, 1)
  assert.equal([...timers.values()][0].delay, 1500)
  unmount()
})

test('initial mount with processing true does not trigger a duplicate initial fetch', async () => {
  unmount()
  slots = []
  effects = []
  calls = []
  timers = new Map()
  responder = async (path) =>
    path.includes('/entries')
      ? { items: [], totalPages: 0 }
      : task({ version: 1, processing: true })
  render(true, true)
  await flush()
  render(true, true)
  await flush()
  assert.equal(calls.length, 2)
  assert.equal(timers.size, 1)
  assert.equal([...timers.values()][0].delay, 1500)
  unmount()
})

test('polling backs off exponentially on transient failures and stops on 401', async () => {
  unmount()
  slots = []
  effects = []
  calls = []
  timers = new Map()
  let mode = 'ok'
  responder = async (path) => {
    if (mode === '503') throw new ApiError(503, { code: 'UNAVAILABLE' })
    if (mode === '401') throw new ApiError(401, { code: 'UNAUTHENTICATED' })
    return path.includes('/entries')
      ? { items: [], totalPages: 0 }
      : task({ version: 1, processing: true })
  }
  render(true, true)
  await flush()
  render(true, true)
  mode = '503'
  const delays = []
  for (let i = 0; i < 4; i++) {
    const [id, entry] = [...timers.entries()][0]
    timers.delete(id)
    entry.fn()
    await flush()
    assert.equal(timers.size, 1)
    delays.push([...timers.values()][0].delay)
  }
  assert.deepEqual(delays, [3000, 6000, 12000, 15000])
  mode = '401'
  const [id, entry] = [...timers.entries()][0]
  timers.delete(id)
  entry.fn()
  await flush()
  assert.equal(timers.size, 0)
  const before = calls.length
  globalThis.window.dispatchEvent({ type: 'focus' })
  await flush()
  assert.equal(calls.length, before)
  unmount()
})

test('switching liveConnected adjusts polling interval between 15s and 1.5s without extra fetches', async () => {
  unmount()
  slots = []
  effects = []
  calls = []
  timers = new Map()
  responder = async (path) =>
    path.includes('/entries')
      ? { items: [], totalPages: 0 }
      : task({ version: 1, processing: true })
  render(true, true, undefined, false)
  await flush()
  render(true, true, undefined, false)
  assert.equal(calls.length, 2)
  assert.equal(timers.size, 1)
  assert.equal([...timers.values()][0].delay, 1500)
  render(true, true, undefined, true)
  assert.equal(calls.length, 2)
  assert.equal(timers.size, 1)
  assert.equal([...timers.values()][0].delay, 15000)
  render(true, true, undefined, false)
  assert.equal(calls.length, 2)
  assert.equal(timers.size, 1)
  assert.equal([...timers.values()][0].delay, 1500)
  unmount()
})

test.after(() => {
  unmount()
  globalThis.setTimeout = originalSetTimeout
  globalThis.clearTimeout = originalClearTimeout
})
