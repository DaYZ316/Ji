import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as React from 'react'
import { ApiError, describeError } from '../src/shared/api/errors.ts'

let slots = [],
  cursor = 0,
  effects = [],
  requests = [],
  shown = [],
  notices = []
let responder = async () => ({ id: 'saved' })
globalThis.window = new EventTarget()
const toast = { show: (value) => shown.push(value) }
mock.module('../src/shared/ui/startup/useStartupTask.ts', {
  namedExports: {
    useStartupTask: () => {},
  },
})
mock.module('react', {
  namedExports: {
    ...React,
    useState(value) {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = typeof value === 'function' ? value() : value
      return [
        slots[i],
        (v) => {
          slots[i] = typeof v === 'function' ? v(slots[i]) : v
        },
      ]
    },
    useRef(value) {
      const i = cursor++
      if (!Object.hasOwn(slots, i)) slots[i] = { current: value }
      return slots[i]
    },
    useEffect(create, dependencies) {
      const i = cursor++
      const previous = slots[i]
      if (!previous || dependencies.some((value, n) => value !== previous.dependencies[n])) {
        previous?.cleanup?.()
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
    requestJson(path, options = {}) {
      requests.push({ path, options })
      return responder(path, options)
    },
  },
})
mock.module('../src/shared/ui/toast/useErrorNotification.ts', {
  namedExports: { useErrorNotification: (...args) => notices.push(args) },
})
mock.module('../src/shared/ui/toast/toastContext.ts', { namedExports: { useToast: () => toast } })
const api = await import('../src/shared/exercises/api.ts')
const { useExerciseResource, useExerciseMutation } =
  await import('../src/shared/exercises/useExerciseResource.ts')

function reset() {
  slots = []
  cursor = 0
  effects = []
  requests = []
  shown = []
  notices = []
  responder = async () => ({ id: 'saved' })
}

function render(fn) {
  cursor = 0
  const result = fn()
  for (const effect of effects.splice(0)) effect.cleanup = effect.create()
  return result
}

function unmount() {
  for (const slot of slots) slot?.cleanup?.()
}

const flush = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}
const input = {
  name: '卧推',
  englishName: '',
  aliases: [],
  primaryMuscles: ['CHEST'],
  secondaryMuscles: [],
  equipment: ['DUMBBELL'],
  category: 'STRENGTH',
  recordType: 'WEIGHT_REPS',
  instructions: '',
  tips: '',
  mistakes: '',
}

test('exercise API uses explicit input fields, shared client, cancellation and separate admin payloads', async () => {
  reset()
  const controller = new AbortController()
  await api.saveExercise(
    { ...input, ownerId: 'other', origin: 'SYSTEM', status: 'ACTIVE' },
    undefined,
    false,
    {},
    [],
    controller.signal,
  )
  const personal = requests.at(-1)
  assert.equal(personal.path, '/api/v1/exercises')
  assert.deepEqual(JSON.parse(personal.options.body), input)
  assert.equal(personal.options.signal, controller.signal)
  await api.saveExercise(input, 'existing', true, { author: '作者' }, [], controller.signal)
  assert.equal(requests.at(-1).path, '/api/v1/admin/exercises/existing')
  assert.equal(JSON.parse(requests.at(-1).options.body).credit.author, '作者')
  await api.setFavorite('id', true, controller.signal)
  assert.equal(requests.at(-1).options.method, 'PUT')
  await api.setFavorite('id', false, controller.signal)
  assert.equal(requests.at(-1).options.method, 'DELETE')
})
test('URL returns stay inside the correct exercise library and attribution rejects executable URLs', () => {
  assert.equal(api.exerciseReturn('//evil.test', false), '/exercises')
  assert.equal(api.exerciseReturn('/exercises-fake', false), '/exercises')
  assert.equal(
    api.exerciseReturn('/exercises?view=MINE&query=卧推', false),
    '/exercises?view=MINE&query=卧推',
  )
  assert.equal(api.exerciseReturn('/exercises', true), '/admin/exercises')
  assert.equal(api.sourceLink('javascript:alert(1)'), undefined)
  assert.equal(api.sourceLink('https://user:password@example.com'), undefined)
  assert.equal(api.sourceLink('https://wger.de/'), 'https://wger.de/')
})
test('changing search aborts the old request and its late response cannot replace the new result', async () => {
  reset()
  const pending = []
  responder = (path, options) => new Promise((resolve) => pending.push({ path, options, resolve }))
  render(() => useExerciseResource('/first'))
  render(() => useExerciseResource('/second'))
  assert.equal(pending[0].options.signal.aborted, true)
  pending[1].resolve({ items: ['second'] })
  await flush()
  assert.deepEqual(render(() => useExerciseResource('/second')).data, { items: ['second'] })
  pending[0].resolve({ items: ['first'] })
  await flush()
  assert.deepEqual(render(() => useExerciseResource('/second')).data, { items: ['second'] })
  unmount()
  assert.equal(pending[1].options.signal.aborted, true)
})
test('localized resources hide stale translations and ignore superseded responses', async () => {
  reset()
  const pending = []
  responder = (path, options) => new Promise((resolve) => pending.push({ path, options, resolve }))
  render(() => useExerciseResource('/metadata', 'zh-CN'))
  pending[0].resolve({ muscle: '胸部' })
  await flush()
  assert.equal(render(() => useExerciseResource('/metadata', 'en')).data, undefined)
  assert.equal(pending[0].options.signal.aborted, true)
  render(() => useExerciseResource('/metadata', 'zh-CN'))
  assert.equal(pending[1].options.signal.aborted, true)
  pending[1].resolve({ muscle: 'Chest' })
  pending[2].resolve({ muscle: '胸部' })
  await flush()
  assert.deepEqual(render(() => useExerciseResource('/metadata', 'zh-CN')).data, { muscle: '胸部' })
  unmount()
})
test('writes reject duplicate submission, expose validation fields, and recover from failure', async () => {
  reset()
  let resolve,
    calls = 0
  const mutation = render(() => useExerciseMutation(['name']))
  const work = () => {
    calls++
    return new Promise((done) => {
      resolve = done
    })
  }
  const successes = []
  const first = mutation.run(work, (value) => successes.push(value), '保存成功')
  await mutation.run(work, () => {}, '重复')
  assert.equal(calls, 1)
  resolve('saved')
  await first
  assert.deepEqual(successes, ['saved'])
  assert.equal(render(() => useExerciseMutation(['name'])).busy, false)
  await mutation.run(
    async () => {
      throw new ApiError(400, { detail: '字段错误', fields: { name: '名称无效' } })
    },
    () => {},
    '',
  )
  assert.equal(render(() => useExerciseMutation(['name'])).fields.name.message, '名称无效')
  assert.equal(render(() => useExerciseMutation(['name'])).busy, false)
})
test('unmount aborts a pending write and suppresses late success/navigation', async () => {
  reset()
  let finish, signal
  const mutation = render(() => useExerciseMutation(['name']))
  let navigated = false
  const pending = mutation.run(
    (value) => {
      signal = value
      return new Promise((resolve) => {
        finish = resolve
      })
    },
    () => {
      navigated = true
    },
    'saved',
  )
  unmount()
  assert.equal(signal.aborted, true)
  finish('late')
  await pending
  assert.equal(navigated, false)
  assert.equal(shown.length, 0)
})

test('favorite-style writes update the interface without a success notification', async () => {
  reset()
  let updated = false
  await render(useExerciseMutation).run(
    async () => undefined,
    () => {
      updated = true
    },
  )
  assert.equal(updated, true)
  assert.deepEqual(shown, [])
})

test('an unrecognized exercise field produces a notification instead of silently swallowing the error', async () => {
  reset()
  const mutation = render(() => useExerciseMutation(['name']))
  await mutation.run(
    async () => {
      throw new ApiError(
        400,
        { detail: 'Check your information.', fields: { hidden: 'Invalid.' } },
        'en',
      )
    },
    () => {},
  )
  render(() => useExerciseMutation(['name']))
  assert.equal(notices.at(-1)[1].message, 'Check your information.')
  assert.equal(notices.at(-1)[1].locale, 'en')
})

test('official exercise metadata hits session cache per language and skips unrelated favorite refreshes', async () => {
  const { clearQueryCache } = await import('../src/shared/api/queryCache.ts')
  clearQueryCache()
  reset()
  let metadataCalls = 0
  const metadataResponder = async (path) => {
    metadataCalls++
    return { path, calls: metadataCalls }
  }
  responder = metadataResponder
  render(() => useExerciseResource('/api/v1/exercises/metadata', 'zh-CN'))
  await flush()
  assert.equal(metadataCalls, 1)
  assert.equal(
    render(() => useExerciseResource('/api/v1/exercises/metadata', 'zh-CN')).data.calls,
    1,
  )

  unmount()
  reset()
  responder = metadataResponder
  render(() => useExerciseResource('/api/v1/exercises/metadata', 'zh-CN'))
  await flush()
  assert.equal(metadataCalls, 1)

  globalThis.window.dispatchEvent(new Event('ji:agent-data-updated'))
  await flush()
  assert.equal(metadataCalls, 1)

  render(() => useExerciseResource('/api/v1/exercises/metadata', 'en'))
  await flush()
  assert.equal(metadataCalls, 2)
  assert.equal(render(() => useExerciseResource('/api/v1/exercises/metadata', 'en')).data.calls, 2)
  unmount()
  clearQueryCache()
})

test('fresh exercise cache hits hydrate local state so idle expiry keeps rendered data', async () => {
  const { clearQueryCache, writeQuery } = await import('../src/shared/api/queryCache.ts')
  clearQueryCache()
  reset()
  const path = '/api/v1/exercises?view=OFFICIAL&page=0'
  writeQuery(
    `zh-CN|${path}`,
    { items: [{ id: 'bench', name: '卧推' }], totalElements: 1, totalPages: 1 },
    { staleMs: 30_000, maxAgeMs: 1_000, tags: ['exercises:list'] },
  )

  const initial = render(() => useExerciseResource(path, 'zh-CN'))
  assert.equal(initial.data.items[0].id, 'bench')
  await flush()
  assert.equal(requests.length, 0)

  clearQueryCache()
  const afterExpiry = render(() => useExerciseResource(path, 'zh-CN'))
  assert.equal(afterExpiry.data.items[0].id, 'bench')
  unmount()
  clearQueryCache()
})
