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
let now = 0,
  frameId = 0,
  frames = new Map(),
  stateUpdates = 0
const originalPerformance = globalThis.performance
const originalDocument = globalThis.document
globalThis.performance = { now: () => now }
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
const reducedMotion = Object.assign(new EventTarget(), { matches: false })
const originalSetTimeout = globalThis.setTimeout
const originalClearTimeout = globalThis.clearTimeout
globalThis.setTimeout = (fn) => {
  const id = ++timerId
  timers.set(id, fn)
  return id
}
globalThis.clearTimeout = (id) => timers.delete(id)
const handlers = new Map()
globalThis.window = {
  matchMedia: () => reducedMotion,
  requestAnimationFrame(callback) {
    const id = ++frameId
    frames.set(id, callback)
    return id
  },
  cancelAnimationFrame(id) {
    frames.delete(id)
  },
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
          stateUpdates++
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
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: { useErrorNotification() {} },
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
const render = (active = true, accumulate = false, id = 'task') => {
  cursor = 0
  const hook = useJioTask(id, active, accumulate)
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return hook
}
const flush = async () => {
  for (let i = 0; i < 16; i++) await Promise.resolve()
}
async function setup(initialEntries = []) {
  unmount()
  now = 0
  frames = new Map()
  stateUpdates = 0
  globalThis.document.visibilityState = 'visible'
  reducedMotion.matches = false
  slots = []
  effects = []
  calls = []
  timers = new Map()
  responder = async (path) =>
    path.includes('/entries') ? { items: initialEntries, totalPages: 0 } : task()
  render()
  await flush()
  return render()
}

function advance(milliseconds, step = 10) {
  const end = now + milliseconds
  while (now < end) {
    now = Math.min(end, now + step)
    const callbacks = [...frames.values()]
    frames.clear()
    for (const callback of callbacks) callback(now)
  }
}
const assistant = (text, streamState = 'STREAMING') => ({
  id: 'reply',
  operationId: 'turn',
  kind: 'ASSISTANT',
  createdAt: '2026-11-09T03:00:00Z',
  content: { rationale: text, questions: [], memories: [], streamState },
})
function stream(text, streamState = 'STREAMING', id = 'task') {
  const entry = assistant(text, streamState)
  globalThis.window.dispatchEvent({
    type: 'ji:jio-stream',
    detail: {
      kind: 'TEXT',
      taskId: id,
      operationId: entry.operationId,
      data: { entryId: entry.id, text, streamState, createdAt: entry.createdAt },
    },
  })
  render(true, false, id)
  return render(true, false, id)
}
const shown = (hook) => hook.displayEntries.find((entry) => entry.id === 'reply')?.content.rationale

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

test('stream snapshots update text without a write and final recovery replaces an older partial snapshot', async () => {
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
  assert.equal(hook.entries[0].content.rationale, '今天')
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
  render(false)
  globalThis.window.dispatchEvent({
    type: 'ji:jio-stream',
    detail: {
      kind: 'TEXT',
      taskId: 'task',
      data: { entryId: 'hidden', text: '后台内容', createdAt },
    },
  })
  assert.equal(
    render(false).entries.some((entry) => entry.id === 'hidden'),
    false,
  )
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

test('half-second text bursts are buffered without delaying canonical text or duplicating snapshots', async () => {
  await setup()
  const first = '今天安排一次轻松训练'
  let hook = stream(first)
  assert.equal(hook.entries[0].content.rationale, first)
  assert.equal(shown(hook), '')
  advance(290)
  assert.equal(shown(render()), '')
  advance(80)
  const partial = shown(render())
  assert.ok(partial.length > 0 && partial.length < first.length)
  advance(130)
  const second = first + '先从热身和关节活动开始'
  hook = stream(second)
  assert.equal(hook.entries[0].content.rationale, second)
  const beforeDuplicate = shown(hook)
  assert.equal(shown(stream(second)), beforeDuplicate)
  let previousLength = beforeDuplicate.length
  let stalled = 0
  for (let i = 0; i < 10; i++) {
    advance(50)
    const length = shown(render()).length
    stalled = length > previousLength ? 0 : stalled + 50
    assert.ok(stalled < 200)
    previousLength = length
  }
  const final = second + '再完成今天的主要动作'
  stream(final)
  hook = stream(final, 'COMPLETE')
  assert.equal(hook.entries[0].content.streamState, 'COMPLETE')
  advance(200)
  assert.equal(shown(render()), final)
  assert.equal(frames.size, 0)
  assert.equal(calls.filter((call) => call.options.method).length, 0)
  unmount()
})

test('history is immediate while later live suffixes and polling share the same playback', async () => {
  let hook = await setup([assistant('已有回复')])
  assert.equal(shown(hook), '已有回复')
  assert.equal(frames.size, 0)
  hook = stream('已有回复继续补充')
  assert.equal(shown(hook), '已有回复')
  advance(380)
  const beforePoll = shown(render())
  const latest = '已有回复继续补充一些细节'
  responder = async (path) =>
    path.includes('/entries') ? { items: [assistant(latest)], totalPages: 1 } : task()
  await render().reconcile()
  render()
  hook = render()
  assert.equal(shown(hook), beforePoll)
  assert.equal(hook.entries[0].content.rationale, latest)
  advance(200)
  assert.ok(shown(render()).length > beforePoll.length)
  responder = async (path) =>
    path.includes('/entries')
      ? { items: [assistant('服务端修正后的内容', 'COMPLETE')], totalPages: 1 }
      : task()
  await render().reconcile()
  render()
  assert.equal(shown(render()), '服务端修正后的内容')
  unmount()
  assert.equal(frames.size, 0)
})

test('events arriving while a different conversation is loading do not replay existing text', async () => {
  await setup()
  const requests = []
  responder = (path) =>
    new Promise((resolve) => {
      requests.push({ path, resolve })
    })
  render(true, false, 'other-task')
  const history = assistant('打开会话前已经生成的内容')
  assert.equal(
    shown(stream(history.content.rationale, 'STREAMING', 'other-task')),
    history.content.rationale,
  )
  assert.equal(frames.size, 0)
  for (const request of requests)
    request.resolve(
      request.path.includes('/entries')
        ? { items: [history], totalPages: 1 }
        : task({ id: 'other-task' }),
    )
  await flush()
  render(true, false, 'other-task')
  assert.equal(shown(render(true, false, 'other-task')), history.content.rationale)
  assert.equal(frames.size, 0)
  unmount()
})

test('playback never splits Chinese, emoji sequences or combining characters', async () => {
  await setup()
  const text = '今👩🏽‍💻天e\u0301轻松🏋️‍♀️练习'
  const prefixes = new Set([''])
  for (const part of new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text))
    prefixes.add(text.slice(0, part.index + part.segment.length))
  stream(text)
  for (let i = 0; i < 24; i++) {
    advance(50)
    assert.ok(prefixes.has(shown(render())))
  }
  stream(text, 'COMPLETE')
  advance(200)
  assert.equal(shown(render()), text)
  unmount()
})

test('short replies finish within 200ms even when the starting buffer has not elapsed', async () => {
  await setup()
  stream('好的')
  advance(50)
  assert.equal(shown(render()), '')
  stream('好的', 'COMPLETE')
  advance(200)
  assert.equal(shown(render()), '好的')
  assert.equal(frames.size, 0)
  unmount()
})

test('new text after an empty playback buffer does not repeat the starting delay', async () => {
  await setup()
  stream('好')
  advance(500)
  assert.equal(shown(render()), '好')
  assert.equal(frames.size, 0)
  stream('好的')
  advance(170)
  assert.equal(shown(render()), '好的')
  unmount()
})

test('animation uses elapsed time and limits state commits on a high refresh rate display', async () => {
  await setup()
  stream('连续输出的长回复'.repeat(20))
  const before = stateUpdates
  advance(1000, 8)
  assert.ok(stateUpdates - before > 1)
  assert.ok(stateUpdates - before <= 31)
  assert.ok(shown(render()).length > 0)
  unmount()
})

test('stop requests flush received text before their response and interrupt events cancel playback', async () => {
  await setup()
  let hook = stream('已经接收但还在缓冲的回复')
  let finish
  responder = async (path, options) => {
    if (options.method)
      return new Promise((resolve) => {
        finish = resolve
      })
    return path.includes('/entries')
      ? { items: hook.entries, totalPages: 1 }
      : task({ displayState: 'STOPPED', version: 1 })
  }
  const stopping = hook.run('stop', 'POST', { operationId: 'turn', version: 0 })
  hook = render()
  assert.equal(shown(hook), hook.entries[0].content.rationale)
  assert.equal(frames.size, 0)
  finish(task({ displayState: 'STOPPED', version: 1 }))
  await stopping
  render()
  assert.equal(shown(render()), hook.entries[0].content.rationale)
  await setup()
  stream('部分内容')
  stream('部分内容', 'INTERRUPTED')
  assert.equal(shown(render()), '部分内容')
  advance(50)
  assert.equal(frames.size, 0)
  unmount()
})

test('failed tasks flush partial text without waiting for a terminal text event', async () => {
  await setup()
  const hook = stream('失败前已经收到的文字')
  responder = async (path) =>
    path.includes('/entries')
      ? { items: hook.entries, totalPages: 1 }
      : task({ displayState: 'FAILED', version: 1 })
  await hook.reconcile()
  render()
  assert.equal(shown(render()), '失败前已经收到的文字')
  assert.equal(frames.size, 0)
  unmount()
})

test('closing, pagination, scope changes and unmount cancel playback without replaying history', async () => {
  await setup()
  stream('关闭时仍在缓冲的回复')
  render(false)
  assert.equal(frames.size, 0)
  assert.equal(shown(render(false)), '关闭时仍在缓冲的回复')
  render()
  assert.equal(shown(render()), '关闭时仍在缓冲的回复')
  assert.equal(frames.size, 0)
  stream('关闭时仍在缓冲的回复继续')
  render().setPage(1)
  render()
  assert.equal(frames.size, 0)
  render().setPage(0)
  render()
  assert.equal(frames.size, 0)
  stream('关闭时仍在缓冲的回复继续补充')
  assert.ok(frames.size > 0)
  render(true, false, 'other-task')
  assert.equal(frames.size, 0)
  unmount()
  await setup()
  stream('卸载时仍在缓冲')
  assert.ok(frames.size > 0)
  unmount()
  assert.equal(frames.size, 0)
})

test('hidden pages and reduced motion flush text and never replay it on return', async () => {
  for (const preference of ['hidden', 'reduced']) {
    await setup()
    stream('切换偏好时正在缓冲')
    if (preference === 'hidden') {
      globalThis.document.visibilityState = 'hidden'
      globalThis.document.dispatchEvent(new Event('visibilitychange'))
    } else {
      reducedMotion.matches = true
      reducedMotion.dispatchEvent(new Event('change'))
    }
    assert.equal(shown(render()), '切换偏好时正在缓冲')
    assert.equal(frames.size, 0)
    assert.equal(
      shown(stream('切换偏好时正在缓冲，后台继续收到')),
      '切换偏好时正在缓冲，后台继续收到',
    )
    globalThis.document.visibilityState = 'visible'
    reducedMotion.matches = false
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    reducedMotion.dispatchEvent(new Event('change'))
    assert.equal(shown(render()), '切换偏好时正在缓冲，后台继续收到')
    assert.equal(frames.size, 0)
    unmount()
  }
})

test.after(() => {
  unmount()
  globalThis.setTimeout = originalSetTimeout
  globalThis.clearTimeout = originalClearTimeout
  globalThis.performance = originalPerformance
  if (originalDocument === undefined) delete globalThis.document
  else globalThis.document = originalDocument
})
