import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'
import { describeError, ApiError } from '../src/shared/api/errors.ts'

let slots = [],
  cursor = 0,
  effects = [],
  calls = []
let responder = async () => ({ id: 'saved' })
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/shared/ui/Button.tsx'))
      return { format: 'module', shortCircuit: true, source: 'export const Button = "button"' }
    if (url.endsWith('/pages/training/ValuesFields.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source:
          'export const ValuesFields = "value-fields"; export const ValuesText = "value-text"',
      }
    if (url.endsWith('/WorkoutPage.module.css'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default new Proxy({}, { get: (_, key) => key })',
      }
    return nextLoad(url, context)
  },
})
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
  namedExports: { useErrorNotification() {} },
})
mock.module('../src/shared/ui/startup/useStartupTask.ts', { namedExports: { useStartupTask() {} } })
mock.module('react-i18next', {
  namedExports: {
    useTranslation() {
      return { t: (select) => select({ setValues: { edit: '修改', close: '收起' } }) }
    },
  },
})
const { WorkoutSetValues } = await import('../src/pages/training/WorkoutSetValues.tsx')
const { useTrainingMutation, useTrainingResource } =
  await import('../src/pages/training/useTrainingResource.ts')
const { planBody, write, stamp } = await import('../src/pages/training/api.ts')
const { useHistoryResource } = await import('../src/pages/training/useHistoryResource.ts')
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

function nodes(tree) {
  if (!tree || typeof tree !== 'object') return []
  return [tree, ...[tree.props?.children].flat().flatMap(nodes)]
}

test('actual values start as a readout, reveal optional inputs on demand and preserve edits when collapsed', () => {
  reset()
  const target = { reps: 8, weight: 20, durationSeconds: null, distanceMeters: null }
  let value = target
  const draw = () =>
    render(() =>
      WorkoutSetValues({
        type: 'WEIGHT_REPS',
        value,
        disabled: false,
        onChange: (next) => {
          value = next
        },
      }),
    )
  let tree = draw()
  const find = (type) => nodes(tree).find((node) => node.type === type)
  assert.equal(find('button').props['aria-expanded'], false)
  assert.equal(
    nodes(tree).find((node) => node.props?.id === 'actual-values-editor').props.hidden,
    true,
  )
  assert.equal(find('value-fields').props.disabled, true)
  assert.equal(find('value-text').props.value, target)
  find('button').props.onClick()
  tree = draw()
  assert.equal(find('button').props['aria-expanded'], true)
  assert.equal(find('value-fields').props.disabled, false)
  assert.notEqual(find('value-fields').props.required, true)
  find('value-fields').props.onChange({ ...value, weight: 0 })
  tree = draw()
  assert.equal(find('value-text').props.value.weight, 0)
  find('value-fields').props.onChange({ ...value, weight: null, reps: null })
  tree = draw()
  find('button').props.onClick()
  tree = draw()
  assert.equal(find('button').props['aria-expanded'], false)
  assert.equal(find('value-fields').props.disabled, true)
  assert.equal(find('value-text').props.value.weight, null)
  assert.equal(find('value-text').props.value.reps, null)
  find('button').props.onClick()
  tree = draw()
  assert.equal(find('value-fields').props.value.weight, null)
  assert.deepEqual(target, { reps: 8, weight: 20, durationSeconds: null, distanceMeters: null })
  unmount()
})

test('paused or pending training disables editing, while empty plan values remain optional', () => {
  reset()
  const value = { reps: null, weight: null, durationSeconds: null, distanceMeters: null }
  const tree = render(() =>
    WorkoutSetValues({ type: 'DISTANCE_DURATION', value, disabled: true, onChange() {} }),
  )
  assert.equal(nodes(tree).find((node) => node.type === 'button').props.disabled, true)
  const fields = nodes(tree).find((node) => node.type === 'value-fields')
  assert.equal(fields.props.disabled, true)
  assert.notEqual(fields.props.required, true)
  assert.deepEqual(fields.props.value, value)
  unmount()
})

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
