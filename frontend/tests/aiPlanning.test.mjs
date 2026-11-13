import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as React from 'react'
import { ApiError } from '../src/shared/api/errors.ts'

let slots = [],
  cursor = 0,
  effects = [],
  calls = [],
  timers = new Map(),
  timerId = 0
let responder = async () => undefined
globalThis.window = {
  setTimeout(fn) {
    const id = ++timerId
    timers.set(id, fn)
    return id
  },
  clearTimeout(id) {
    timers.delete(id)
  },
  addEventListener() {},
  removeEventListener() {},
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
      const i = cursor++,
        old = slots[i]
      if (changed(old, dependencies)) slots[i] = { dependencies, fn }
      return slots[i].fn
    },
    useEffect(create, dependencies) {
      const i = cursor++,
        old = slots[i]
      if (changed(old, dependencies)) {
        old?.cleanup?.()
        const effect = { dependencies, create }
        slots[i] = effect
        effects.push(effect)
      }
    },
  },
})
mock.module('../src/shared/api/client.ts', {
  namedExports: {
    ApiError,
    describeError(error) {
      return { kind: 'local', key: error instanceof ApiError ? error.code : 'unexpected' }
    },
    requestJson(path, options = {}) {
      calls.push({ path, options })
      return responder(path, options)
    },
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: {
    useErrorNotification() {},
  },
})
const { usePlanningSession, editableDraft } =
  await import('../src/pages/training/usePlanningSession.ts')
const { planningDraft, planningModel } = await import('../src/pages/training/planningApi.ts')
const settings = {
  selection: { source: 'BUILTIN', connectionId: null },
  builtin: { enabled: true, name: '内置', model: 'test' },
  connections: [],
}
const plan = () => ({
  id: '',
  name: '训练草稿',
  notes: '',
  version: 0,
  updatedAt: '',
  exercises: [
    {
      id: 'entry',
      exerciseId: 'official',
      name: '库内动作',
      recordType: 'BODYWEIGHT_REPS',
      restSeconds: 60,
      notes: '',
      snapshot: {
        id: 'official',
        name: '库内动作',
        origin: 'SYSTEM',
        recordType: 'BODYWEIGHT_REPS',
        status: 'ACTIVE',
      },
      sets: [
        {
          values: { reps: 8, weight: null, durationSeconds: null, distanceMeters: null },
          restSeconds: null,
        },
      ],
    },
  ],
})
const session = () => ({
  id: 'session',
  version: 2,
  status: 'ACTIVE',
  turns: [
    {
      id: 'old-turn',
      message: '明确的需求',
      response: { questions: [], draft: planningDraft(plan()), rationale: '' },
      errorCode: null,
    },
  ],
  questions: [],
  draft: plan(),
  rationale: '',
  canSave: true,
  processing: false,
  processingUntil: null,
  savedPlanId: null,
  updatedAt: '',
})
const render = () => {
  cursor = 0
  const hook = usePlanningSession(true)
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return hook
}
const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve()
}
const unmount = () => slots.forEach((slot) => slot?.cleanup?.())

async function setup(initial = session()) {
  unmount()
  slots = []
  cursor = 0
  effects = []
  calls = []
  timers = new Map()
  timerId = 0
  responder = async (path) => (path.endsWith('/settings') ? settings : initial)
  render()
  await flush()
  return render()
}

function runAutosave() {
  const pending = [...timers.values()]
  timers.clear()
  pending.forEach((fn) => fn())
}

test('planning sends only editable plan fields and selects the configured source', () => {
  const draft = planningDraft({ ...plan(), userId: 'forged' })
  assert.deepEqual(Object.keys(draft), ['name', 'notes', 'exercises'])
  assert.equal(draft.exercises[0].snapshot, undefined)
  assert.equal(draft.exercises[0].name, undefined)
  assert.equal(draft.exercises[0].exerciseId, 'official')
  assert.equal(planningModel(settings).model, 'test')
  assert.equal(planningModel({ ...settings, builtin: { enabled: false } }), undefined)
  assert.equal(
    planningModel({
      ...settings,
      selection: { source: 'BYOK', connectionId: 'mine' },
      connections: [{ id: 'mine', name: '自带', model: 'local', keySaved: true }],
    }).model,
    'local',
  )
  assert.equal(editableDraft({ ...draft, name: '' }), false)
})

test('restores server conversation and draft without creating a new session', async () => {
  const hook = await setup()
  assert.equal(hook.session.draft.name, '训练草稿')
  assert.equal(hook.session.turns[0].message, '明确的需求')
  assert.equal(hook.editorRevision, 1)
  assert.equal(calls.filter((call) => call.options.method).length, 0)
  unmount()
})

test('simultaneous sends dispatch once and use the extended planning timeout', async () => {
  const hook = await setup()
  let finish
  responder = async (path) => {
    if (path.endsWith('/turns'))
      return new Promise((resolve) => {
        finish = resolve
      })
    return session()
  }
  const first = hook.send('调整组数')
  await flush()
  const second = await render().send('调整组数')
  assert.equal(second, undefined)
  assert.equal(calls.filter((call) => call.path.endsWith('/turns')).length, 1)
  assert.equal(calls.find((call) => call.path.endsWith('/turns')).options.timeoutMs, 125000)
  finish({ ...session(), version: 4 })
  assert.equal(await first, true)
  unmount()
})

test('an uncertain autosave is not replayed until explicit save, which reuses its operation ID', async () => {
  let hook = await setup(),
    writes = 0,
    server = session()
  responder = async (path, options) => {
    if (path.endsWith('/draft')) {
      writes++
      if (writes === 1) throw new TypeError('network unavailable')
      const body = JSON.parse(options.body)
      server = { ...server, version: 3, draft: { ...plan(), ...body.draft } }
      return server
    }
    if (path.endsWith('/save')) return { ...plan(), id: 'saved' }
    return server
  }
  hook.changeDraft({ ...plan(), name: '我的修改' })
  render()
  runAutosave()
  await flush()
  hook = render()
  assert.equal(hook.dirty, true)
  assert.equal(hook.uncertain, true)
  runAutosave()
  await flush()
  assert.equal(writes, 1)
  const saved = await hook.save()
  assert.equal(saved.id, 'saved')
  const drafts = calls.filter((call) => call.path.endsWith('/draft'))
  assert.equal(drafts.length, 2)
  assert.deepEqual(JSON.parse(drafts[0].options.body), JSON.parse(drafts[1].options.body))
  assert.equal(
    JSON.parse(calls.find((call) => call.path.endsWith('/save')).options.body).version,
    3,
  )
  unmount()
})

test('version conflict preserves local edits until the user explicitly chooses a version', async () => {
  let hook = await setup()
  responder = async (path) => {
    if (path.endsWith('/draft')) throw new ApiError(409, { code: 'AI_PLANNING_CONFLICT' })
    return { ...session(), version: 8, draft: { ...plan(), name: '另一页面的修改' } }
  }
  hook.changeDraft({ ...plan(), name: '本页修改' })
  render()
  runAutosave()
  await flush()
  hook = render()
  assert.equal(hook.conflict, true)
  assert.equal(hook.dirty, true)
  assert.equal(hook.session.version, 8)
  assert.equal(calls.filter((call) => call.path.endsWith('/draft')).length, 1)
  hook.resolveConflict(false)
  hook = render()
  assert.equal(hook.dirty, false)
  assert.equal(hook.conflict, false)
  assert.equal(hook.editorRevision, 2)
  unmount()
})

test('unmount aborts requests and late results cannot change a later page', async () => {
  const hook = await setup()
  let finish, signal
  responder = async (_path, options) => {
    signal = options.signal
    return new Promise((resolve) => {
      finish = resolve
    })
  }
  const pending = hook.send('重新调整')
  await flush()
  unmount()
  assert.equal(signal.aborted, true)
  finish({ ...session(), version: 99 })
  assert.equal(await pending, false)
})
