import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as React from 'react'
import * as reactRouter from 'react-router'
import * as reactI18next from 'react-i18next'
import { ApiError, describeError } from '../src/shared/api/errors.ts'
import * as currentWorkout from '../src/shared/training/currentWorkout.ts'
import trainingZh from '../src/pages/training/locales/zh-CN.ts'

let slots = [],
  cursor = 0,
  effects = [],
  calls = []
let responder = async () => ({ id: 'saved' })
let current
const destinations = []
globalThis.window = new EventTarget()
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
    useCallback(fn) {
      return fn
    },
    useId() {
      return 'actual-values-editor'
    },
    useEffect(create, dependencies) {
      const i = cursor++,
        old = slots[i]
      if (!old || dependencies.some((value, n) => old.dependencies[n] !== value)) {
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
    describeError,
    requestJson(path, options) {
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
mock.module('../src/shared/ui/startup/useStartupTask.ts', {
  namedExports: {
    useStartupTask() {},
  },
})
mock.module('react-router', {
  exports: {
    ...reactRouter,
    useNavigate: () => (destination) => destinations.push(destination),
  },
})
mock.module('react-i18next', {
  exports: {
    ...reactI18next,
    useTranslation: () => ({ t: (select) => select(trainingZh) }),
  },
})
mock.module('../src/shared/training/currentWorkout.ts', {
  exports: { ...currentWorkout, useCurrentWorkout: () => current },
})
const { useTrainingMutation, useTrainingResource } =
  await import('../src/pages/training/useTrainingResource.ts')
const {
  fetchExerciseSubstitutes,
  fetchMuscleStats,
  fetchSetAdjustment,
  fetchWorkoutExerciseSubstitutes,
  fetchWorkoutSubstitutes,
  fetchWorkoutSummary,
  planBody,
  sendWorkoutCommand,
  stamp,
  write,
} = await import('../src/pages/training/api.ts')
const { useHistoryResource } = await import('../src/pages/training/useHistoryResource.ts')
const { usePlanWorkout } = await import('../src/pages/training/usePlanWorkout.ts')
const reset = () => {
  slots = []
  cursor = 0
  effects = []
  calls = []
}

function render(fn) {
  cursor = 0
  const result = fn()
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return result
}

const unmount = () => slots.forEach((slot) => slot?.cleanup?.())
const flush = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

test('plan serialization sends only editable fields and preserves repeatable action identity', () => {
  const operation = stamp(4, Date.parse('2026-11-03T00:00:00Z'))
  const plan = {
    name: ' 胸部日 ',
    notes: '',
    version: 4,
    userId: 'forged',
    exercises: [
      {
        id: 'entry',
        exerciseId: 'official',
        recordType: 'WEIGHT_REPS',
        restSeconds: 90,
        notes: '',
        sets: [
          {
            values: { reps: 8, weight: 20, durationSeconds: null, distanceMeters: null },
            restSeconds: 60,
          },
        ],
        snapshot: { name: '不能改写官方' },
        ownerId: 'forged',
      },
    ],
  }
  const body = planBody(plan, operation)
  assert.equal(body.name, '胸部日')
  assert.equal(body.operationId, operation.operationId)
  assert.equal(body.version, 4)
  assert.equal(body.exercises[0].restSeconds, 90)
  assert.equal(body.exercises[0].sets[0].restSeconds, 60)
  assert.equal(Object.hasOwn(body, 'userId'), false)
  assert.equal(Object.hasOwn(body.exercises[0], 'snapshot'), false)
  assert.equal(Object.hasOwn(body.exercises[0], 'ownerId'), false)
})
test('simultaneous save clicks send once; a network failure is never automatically replayed', async () => {
  reset()
  let reject
  responder = () =>
    new Promise((_, fail) => {
      reject = fail
    })
  const mutation = render(useTrainingMutation)
  const body = {
    ...stamp(0),
    action: 'COMPLETE_SET',
    setId: 'set',
    values: { reps: 8, weight: 25 },
  }
  const successes = []
  const task = mutation.run(
    (signal) => write('/api/v1/workouts/id/commands', 'POST', body, signal),
    (value) => successes.push(value),
  )
  await mutation.run(
    (signal) => write('/api/v1/workouts/id/commands', 'POST', body, signal),
    () => {},
  )
  assert.equal(calls.length, 1)
  reject(new TypeError('offline'))
  await task
  await flush()
  assert.equal(calls.length, 1)
  assert.equal(successes.length, 0)
  assert.equal(render(useTrainingMutation).busy, false)
  responder = async () => ({ version: 1 })
  await render(useTrainingMutation).run(
    (signal) => write('/api/v1/workouts/id/commands', 'POST', body, signal),
    (value) => successes.push(value),
  )
  assert.equal(
    calls[0].options.body,
    calls[1].options.body,
    'manual retry preserves the entire original command',
  )
  assert.equal(successes.length, 1)
  unmount()
})
test('unmount cancels the pending write and suppresses a late success', async () => {
  reset()
  let resolve
  responder = () =>
    new Promise((accept) => {
      resolve = accept
    })
  const mutation = render(useTrainingMutation)
  let accepted = false
  const task = mutation.run(
    (signal) => write('/api/v1/workouts/id/commands', 'POST', {}, signal),
    () => {
      accepted = true
    },
  )
  unmount()
  assert.equal(calls[0].options.signal.aborted, true)
  resolve({})
  await task
  assert.equal(accepted, false)
})

test('starting a plan waits for current workout readiness and reuses the operation on retry', async () => {
  reset()
  destinations.length = 0
  const update = mock.fn()
  const refresh = mock.fn()
  const onActiveWorkout = mock.fn()
  const renderWorkout = () => render(() => usePlanWorkout(onActiveWorkout))
  current = { loaded: false, update, refresh }
  const plan = { id: 'plan', version: 2, exerciseCount: 1 }
  renderWorkout().start(plan)
  assert.equal(onActiveWorkout.mock.callCount(), 0)
  current = { ...current, loaded: true, data: { id: 'paused', status: 'PAUSED' } }
  const blocked = renderWorkout()
  assert.equal(blocked.reason, undefined)
  assert.equal(onActiveWorkout.mock.callCount(), 0)
  blocked.start(plan)
  assert.equal(onActiveWorkout.mock.callCount(), 1)
  assert.equal(destinations.length, 0)
  current = { loaded: true, update, refresh }
  renderWorkout().start({ ...plan, exerciseCount: 0 })
  assert.equal(calls.length, 0)

  const offline = Promise.withResolvers()
  responder = () => offline.promise
  const ready = renderWorkout()
  ready.start(plan)
  ready.start(plan)
  const confirming = renderWorkout()
  assert.equal(confirming.confirmOpen, true)
  confirming.confirmStart()
  confirming.confirmStart()
  assert.equal(calls.length, 1)
  assert.equal(renderWorkout().starting, plan.id)
  offline.reject(new TypeError('offline'))
  await flush()
  assert.equal(refresh.mock.callCount(), 1)

  responder = async () => ({ id: 'session/1', status: 'IN_PROGRESS' })
  renderWorkout().start(plan)
  renderWorkout().confirmStart()
  await flush()
  assert.equal(calls.length, 2)
  assert.equal(calls[0].path, '/api/v1/workouts')
  assert.equal(calls[0].options.method, 'POST')
  assert.equal(calls[0].options.body, calls[1].options.body)
  const body = JSON.parse(calls[0].options.body)
  assert.equal(body.planId, 'plan')
  assert.equal(body.planVersion, 2)
  assert.equal(update.mock.callCount(), 1)
  assert.deepEqual(destinations, ['/training/workouts/session%2F1'])
  unmount()
})

test('resource switching aborts stale reads and does not expose another session', async () => {
  reset()
  const resolvers = []
  responder = () => new Promise((resolve) => resolvers.push(resolve))
  render(() => useTrainingResource('/api/v1/workouts/old'))
  const next = render(() => useTrainingResource('/api/v1/workouts/new'))
  assert.equal(next.data, undefined)
  assert.equal(calls[0].options.signal.aborted, true)
  resolvers[0]({ id: 'old' })
  resolvers[1]({ id: 'new' })
  await flush()
  assert.equal(render(() => useTrainingResource('/api/v1/workouts/new')).data.id, 'new')
  unmount()
})
test('a successful agent write refreshes training resources and unregisters on unmount', async () => {
  reset()
  responder = async () => ({ version: calls.length })
  render(() => useTrainingResource('/api/v1/training-plans'))
  await flush()
  globalThis.window.dispatchEvent(new Event('ji:agent-data-updated'))
  render(() => useTrainingResource('/api/v1/training-plans'))
  await flush()
  assert.equal(calls.length, 2)
  assert.equal(render(() => useTrainingResource('/api/v1/training-plans')).data.version, 2)
  unmount()
})

test('calendar and day reads never expose stale results after rapid switches or revision changes', async () => {
  reset()
  const pending = []
  responder = () => new Promise((resolve) => pending.push(resolve))
  render(() => useHistoryResource('/workouts/calendar?month=2026-10', 0))
  assert.equal(
    render(() => useHistoryResource('/workouts/calendar?month=2026-11', 0)).loaded,
    false,
  )
  assert.equal(calls[0].options.signal.aborted, true)
  pending[1]({ month: '2026-11', days: [] })
  await flush()
  pending[0]({ month: '2026-10', days: [{ date: '2026-10-01' }] })
  await flush()
  assert.equal(
    render(() => useHistoryResource('/workouts/calendar?month=2026-11', 0)).data.month,
    '2026-11',
  )
  assert.equal(
    render(() => useHistoryResource('/workouts/calendar?month=2026-11', 1)).data,
    undefined,
  )
  pending[2]({ month: '2026-11', days: [{ date: '2026-11-08' }] })
  await flush()
  assert.equal(
    render(() => useHistoryResource('/workouts/calendar?month=2026-11', 1)).data.days.length,
    1,
  )
  unmount()

  reset()
  const days = []
  responder = () => new Promise((resolve) => days.push(resolve))
  render(() => useHistoryResource('/workouts?date=2026-11-07', 0))
  assert.equal(render(() => useHistoryResource('/workouts?date=2026-11-08', 0)).data, undefined)
  days[0]({ items: [{ id: 'wrong-day' }] })
  days[1]({ items: [{ id: 'selected-day' }] })
  await flush()
  assert.equal(
    render(() => useHistoryResource('/workouts?date=2026-11-08', 0)).data.items[0].id,
    'selected-day',
  )
  unmount()
})

test('history detail loads only when expanded, caches completed reads and discards collapsed in-flight reads', async () => {
  reset()
  const cache = new Map()
  const pending = []
  responder = () => new Promise((resolve) => pending.push(resolve))
  assert.equal(render(() => useHistoryResource(undefined, 0, cache)).loaded, true)
  assert.equal(calls.length, 0)
  render(() => useHistoryResource('/workouts/one', 0, cache))
  pending[0]({ id: 'one', exercises: [] })
  await flush()
  render(() => useHistoryResource(undefined, 0, cache))
  assert.equal(render(() => useHistoryResource('/workouts/one', 0, cache)).data.id, 'one')
  assert.equal(calls.length, 1)
  render(() => useHistoryResource('/workouts/two', 0, cache))
  render(() => useHistoryResource(undefined, 0, cache))
  pending[1]({ id: 'two' })
  await flush()
  assert.equal(cache.has('/workouts/two'), false)
  cache.clear()
  assert.equal(render(() => useHistoryResource('/workouts/one', 1, cache)).data, undefined)
  assert.equal(calls.length, 3)
  unmount()
  pending[2]({ id: 'one' })
  await flush()
  assert.equal(cache.size, 0)
})

test('a failed calendar read is loaded without being reported as an empty history', async () => {
  reset()
  responder = async () => {
    throw new TypeError('offline')
  }
  render(() => useHistoryResource('/workouts/calendar?month=2026-11', 0))
  await flush()
  const failed = render(() => useHistoryResource('/workouts/calendar?month=2026-11', 0))
  assert.equal(failed.loaded, true)
  assert.equal(failed.data, undefined)
  unmount()
})

test('new M1 workout stats, command, and inline AI callers target expected endpoints and payloads', async () => {
  reset()
  responder = async () => ({ ok: true })
  const cmd = {
    ...stamp(2, Date.parse('2026-11-21T10:00:00Z')),
    action: 'SET_TYPE',
    setId: 'set-1',
    setType: 'WARMUP',
  }
  await sendWorkoutCommand('w/1', cmd)
  await fetchWorkoutSummary('w/1')
  await fetchMuscleStats(30, 'Asia/Shanghai')
  await fetchExerciseSubstitutes({ workoutId: 'w-1', workoutExerciseId: 'we-1' })
  await fetchSetAdjustment({
    workoutId: 'w-1',
    workoutExerciseId: 'we-1',
    completedSetId: 's-1',
  })
  await fetchWorkoutSubstitutes('w/1')
  await fetchWorkoutExerciseSubstitutes('w/1', 'we/1')

  assert.equal(calls[0].path, '/api/v1/workouts/w%2F1/commands')
  assert.equal(calls[0].options.method, 'POST')
  assert.equal(JSON.parse(calls[0].options.body).setType, 'WARMUP')
  assert.equal(calls[1].path, '/api/v1/workouts/w%2F1/summary')
  assert.equal(calls[2].path, '/api/v1/workouts/stats/muscles?days=30&timeZone=Asia%2FShanghai')
  assert.equal(calls[3].path, '/api/v1/ai/inline/exercise-substitutes')
  assert.equal(calls[4].path, '/api/v1/ai/inline/set-adjustment')
  assert.equal(calls[5].path, '/api/v1/workouts/w%2F1/substitutes')
  assert.equal(calls[5].options.method, undefined)
  assert.equal(calls[6].path, '/api/v1/workouts/w%2F1/exercises/we%2F1/substitutes')
  assert.equal(calls[6].options.method, undefined)
})

test('fresh queryCache hits hydrate local state and stay loaded after idle cache expiration', async () => {
  const { clearQueryCache, writeQuery } = await import('../src/shared/api/queryCache.ts')
  clearQueryCache()
  reset()
  writeQuery('/api/v1/training-plans', [{ id: 'p1', name: 'Push' }], {
    staleMs: 30_000,
    maxAgeMs: 1_000,
    tags: ['training:plans'],
  })

  const initial = render(() => useTrainingResource('/api/v1/training-plans'))
  assert.equal(initial.loaded, true)
  assert.deepEqual(initial.data, [{ id: 'p1', name: 'Push' }])
  await flush()
  assert.equal(calls.length, 0)

  clearQueryCache()
  const afterExpiry = render(() => useTrainingResource('/api/v1/training-plans'))
  assert.equal(afterExpiry.loaded, true)
  assert.deepEqual(afterExpiry.data, [{ id: 'p1', name: 'Push' }])

  responder = async () => {
    throw new TypeError('offline')
  }
  globalThis.window.dispatchEvent(new Event('ji:agent-data-updated'))
  render(() => useTrainingResource('/api/v1/training-plans'))
  await flush()
  const afterFailedRefresh = render(() => useTrainingResource('/api/v1/training-plans'))
  assert.equal(afterFailedRefresh.loaded, true)
  assert.deepEqual(afterFailedRefresh.data, [{ id: 'p1', name: 'Push' }])
  unmount()

  reset()
  clearQueryCache()
  const historyPath = '/api/v1/workouts/calendar?month=2026-12&timeZone=Asia%2FShanghai'
  writeQuery(
    historyPath,
    { month: '2026-12', days: [{ date: '2026-12-15', recordCount: 1, completedSets: 4 }] },
    { staleMs: 60_000, maxAgeMs: 1_000, tags: ['training:history', 'progress:training'] },
  )
  const historyInitial = render(() => useHistoryResource(historyPath, 0))
  assert.equal(historyInitial.loaded, true)
  await flush()
  assert.equal(calls.length, 0)

  clearQueryCache()
  const historyAfterExpiry = render(() => useHistoryResource(historyPath, 0))
  assert.equal(historyAfterExpiry.loaded, true)
  assert.equal(historyAfterExpiry.data.month, '2026-12')
  unmount()
  clearQueryCache()
})
