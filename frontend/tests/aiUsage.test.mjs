import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

let requests = []
let respond = async () => null
mock.module('../src/shared/api/client.ts', {
  namedExports: {
    describeError: (error) => error,
    requestJson: async (path, options) => {
      requests.push({ path, ...options })
      return respond(path, options)
    },
  },
})
const usage = await import('../src/pages/account/aiUsage.ts')

const settings = {
  selection: { source: 'BYOK', connectionId: 'a' },
  builtin: { enabled: false, name: '', model: '' },
  connections: [{ id: 'a' }, { id: 'b' }],
  presets: [],
}
const view = (connectionId) => ({
  connectionId,
  provider: 'kimi',
  status: 'OK',
  plan: null,
  windows: [
    {
      key: '5h',
      label: null,
      model: null,
      remainingPercent: 80,
      usedPercent: 20,
      resetsAt: null,
      unlimited: false,
      limited: false,
    },
  ],
  checkedAt: '2026-11-12T00:00:00Z',
  attemptedAt: '2026-11-12T00:00:00Z',
  stale: false,
  consoleUrl: null,
})

function fakeDocument() {
  let listener
  return {
    visibilityState: 'visible',
    addEventListener(type, handler) {
      if (type === 'visibilitychange') listener = handler
    },
    removeEventListener(type, handler) {
      if (type === 'visibilitychange' && listener === handler) listener = undefined
    },
    dispatch() {
      listener?.()
    },
    get listening() {
      return listener !== undefined
    },
  }
}

test('quota reads carry the refresh flag and one failing connection does not hide others', async () => {
  requests = []
  respond = async (path) => {
    if (path.includes('/b/')) throw new Error('offline')
    return view('a')
  }
  const results = await usage.loadQuotaViews(settings, true, new AbortController().signal)
  assert.equal(requests.length, 2)
  assert.ok(requests.every((request) => request.path.endsWith('?refresh=true')))
  assert.equal(results[0][0], 'a')
  assert.equal(results[0][1].windows[0].remainingPercent, 80)
  assert.equal(results[1][0], 'b')
  assert.equal(results[1][1], null)
})

test('a failed poll keeps the last success and marks it stale', () => {
  const current = { a: view('a') }
  const merged = usage.mergeQuotas(current, [['a', null]])
  assert.equal(merged.a.stale, true)
  assert.equal(merged.a.windows[0].remainingPercent, 80)
  assert.equal(current.a.stale, false)
  const fresh = usage.mergeQuotas(merged, [['a', { ...view('a'), checkedAt: 'later' }]])
  assert.equal(fresh.a.stale, false)
  assert.equal(fresh.a.checkedAt, 'later')
})

test('only the newest request token may apply its result', () => {
  const gate = usage.createRequestGate()
  const first = gate.begin()
  const second = gate.begin()
  assert.equal(gate.accept(first), false)
  assert.equal(gate.accept(second), true)
})

test('quota polling pauses while hidden and refreshes immediately on return', () => {
  const document = fakeDocument()
  let loads = 0
  let interval
  const timers = {
    setInterval(callback, delay) {
      interval = callback
      assert.equal(delay, 60000)
      return 7
    },
    clearInterval(id) {
      assert.equal(id, 7)
      interval = undefined
    },
  }
  const stop = usage.startPolling(() => loads++, document, 60000, timers)
  assert.equal(loads, 1)
  document.visibilityState = 'hidden'
  interval()
  assert.equal(loads, 1)
  document.visibilityState = 'visible'
  document.dispatch()
  assert.equal(loads, 2)
  interval()
  assert.equal(loads, 3)
  stop()
  assert.equal(interval, undefined)
  assert.equal(document.listening, false)
})

test('usage refreshes on visibility without polling', () => {
  const document = fakeDocument()
  let loads = 0
  const stop = usage.startVisibilityRefresh(() => loads++, document)
  assert.equal(loads, 1)
  document.visibilityState = 'hidden'
  document.dispatch()
  assert.equal(loads, 1)
  document.visibilityState = 'visible'
  document.dispatch()
  assert.equal(loads, 2)
  stop()
  assert.equal(document.listening, false)
})

test('usage summary requests the selected period with the caller signal', async () => {
  requests = []
  respond = async () => ({ period: 'LAST_7_DAYS' })
  const controller = new AbortController()
  const result = await usage.loadUsageSummary('LAST_7_DAYS', controller.signal)
  assert.equal(requests[0].path, '/api/v1/ai/usage/summary?period=LAST_7_DAYS')
  assert.equal(requests[0].signal, controller.signal)
  assert.equal(result.period, 'LAST_7_DAYS')
})
