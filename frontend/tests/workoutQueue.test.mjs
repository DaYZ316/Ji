import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError, RequestFailure } from '../src/shared/api/errors.ts'

globalThis.BroadcastChannel = undefined

const {
  acquireWorkoutQueue,
  canApplyCommand,
  disposeAllWorkoutQueues,
  projectSession,
  releaseWorkoutQueue,
  WORKOUT_QUEUE_BACKOFF_MS,
  WorkoutCommandQueue,
  workoutQueueStorageKey,
} = await import('../src/pages/training/workoutCommandQueue.ts')

function createMemoryStorage() {
  const store = new Map()
  return {
    store,
    getItem(key) {
      return store.get(key) ?? null
    },
    setItem(key, value) {
      store.set(key, value)
    },
    removeItem(key) {
      store.delete(key)
    },
  }
}

function makeValues(overrides = {}) {
  return {
    reps: null,
    weight: null,
    durationSeconds: null,
    distanceMeters: null,
    ...overrides,
  }
}

function makeSession(overrides = {}) {
  return {
    id: 'w-1',
    planId: 'p-1',
    name: '推胸日',
    notes: '',
    status: 'IN_PROGRESS',
    version: 3,
    startedAt: '2026-11-21T10:00:00.000Z',
    endedAt: null,
    serverNow: '2026-11-21T10:05:00.000Z',
    exercises: [
      {
        id: 'we-1',
        exerciseId: 'ex-1',
        name: '杠铃卧推',
        recordType: 'WEIGHT_REPS',
        restSeconds: 90,
        notes: '',
        snapshot: {
          id: 'ex-1',
          name: '杠铃卧推',
          origin: 'SYSTEM',
          status: 'ACTIVE',
          recordType: 'WEIGHT_REPS',
        },
        sets: [
          {
            id: 's-1',
            position: 0,
            status: 'PENDING',
            target: makeValues({ weight: 80, reps: 8 }),
            actual: makeValues(),
            restSeconds: 90,
            startedAt: null,
            completedAt: null,
            setType: 'NORMAL',
            rpe: null,
            previous: null,
          },
          {
            id: 's-2',
            position: 1,
            status: 'PENDING',
            target: makeValues({ weight: 80, reps: 8 }),
            actual: makeValues(),
            restSeconds: 90,
            startedAt: null,
            completedAt: null,
            setType: 'NORMAL',
            rpe: null,
            previous: null,
          },
        ],
      },
    ],
    rests: [],
    pauses: [],
    ...overrides,
  }
}

test('projectSession applies 0ms optimistic mutations including rest creation, setType, rpe, adjustment, and replace', () => {
  const base = makeSession()

  const projected = projectSession(base, [
    {
      enqueuedAt: 1,
      attempts: 0,
      command: {
        operationId: 'op-1',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'SET_TYPE',
        setId: 's-1',
        setType: 'FAILURE',
      },
    },
    {
      enqueuedAt: 2,
      attempts: 0,
      command: {
        operationId: 'op-2',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 4,
        action: 'START_SET',
        setId: 's-1',
      },
    },
    {
      enqueuedAt: 3,
      attempts: 0,
      command: {
        operationId: 'op-3',
        occurredAt: '2026-11-21T10:05:30.000Z',
        version: 5,
        action: 'COMPLETE_SET',
        setId: 's-1',
        values: makeValues({ weight: 82.5, reps: 6 }),
        rpe: 9.5,
      },
    },
    {
      enqueuedAt: 4,
      attempts: 0,
      command: {
        operationId: 'op-4',
        occurredAt: '2026-11-21T10:05:35.000Z',
        version: 6,
        action: 'ADJUST_REMAINING_SETS',
        exerciseId: 'we-1',
        target: {
          values: makeValues({ weight: 75, reps: 8 }),
          restSeconds: 120,
        },
      },
    },
  ])

  assert.equal(base.exercises[0].sets[0].status, 'PENDING')
  assert.equal(projected.completedSets, 1)
  assert.equal(projected.totalSets, 2)
  assert.equal(projected.exercises[0].sets[0].status, 'COMPLETED')
  assert.equal(projected.exercises[0].sets[0].setType, 'FAILURE')
  assert.equal(projected.exercises[0].sets[0].rpe, 9.5)
  assert.deepEqual(projected.exercises[0].sets[0].actual, makeValues({ weight: 82.5, reps: 6 }))
  assert.equal(projected.rests.length, 1)
  assert.equal(projected.rests[0].id, 'local-op-3')
  assert.equal(projected.rests[0].afterSetId, 's-1')
  assert.equal(projected.rests[0].targetSeconds, 90)
  assert.equal(projected.rests[0].endedAt, null)
  assert.deepEqual(projected.exercises[0].sets[1].target, makeValues({ weight: 75, reps: 8 }))
  assert.equal(projected.exercises[0].sets[1].restSeconds, 120)

  // Replacing an exercise with completed sets skips remaining sets and inserts the substitute next
  const replaced = projectSession(projected, [
    {
      enqueuedAt: 5,
      attempts: 0,
      command: {
        operationId: 'op-5',
        occurredAt: '2026-11-21T10:05:40.000Z',
        version: 7,
        action: 'REPLACE_EXERCISE',
        exerciseId: 'we-1',
        exercise: {
          exerciseId: 'ex-2',
          recordType: 'WEIGHT_REPS',
          restSeconds: 90,
          notes: '',
          sets: [{ values: makeValues({ weight: 30, reps: 10 }), restSeconds: null }],
        },
      },
    },
  ])
  assert.equal(replaced.exercises.length, 2)
  assert.equal(replaced.exercises[0].sets[1].status, 'SKIPPED')
  assert.equal(replaced.exercises[1].exerciseId, 'ex-2')
  assert.equal(replaced.exercises[1].sets[0].status, 'PENDING')
})

test('WorkoutCommandQueue drains commands serially and falls back cleanly when storage throws', async () => {
  const brokenStorage = {
    getItem() {
      throw new Error('storage disabled')
    },
    setItem() {
      throw new Error('quota exceeded')
    },
    removeItem() {
      throw new Error('storage disabled')
    },
  }

  const sent = []
  const resolvers = []
  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession(),
    storage: brokenStorage,
    sendCommand(_id, command) {
      sent.push(command)
      return new Promise((resolve) => {
        resolvers.push(resolve)
      })
    },
    fetchSession: async () => makeSession(),
  })

  queue.enqueue({
    operationId: 'op-start',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'START_SET',
    setId: 's-1',
  })
  queue.enqueue({
    operationId: 'op-complete',
    occurredAt: '2026-11-21T10:05:02.000Z',
    version: 3,
    action: 'COMPLETE_SET',
    setId: 's-1',
    values: makeValues({ weight: 80, reps: 8 }),
  })

  assert.equal(queue.getSnapshot().queue.length, 2)
  assert.equal(queue.getSnapshot().projectedSession.exercises[0].sets[0].status, 'COMPLETED')
  await Promise.resolve()
  assert.equal(sent.length, 1, 'second command must wait until first completes')
  assert.equal(sent[0].operationId, 'op-start')

  const afterStart = makeSession({ version: 4 })
  afterStart.exercises[0].sets[0].status = 'RUNNING'
  resolvers[0](afterStart)
  await new Promise((resolve) => setTimeout(resolve, 0))

  assert.equal(sent.length, 2)
  assert.equal(sent[1].operationId, 'op-complete')
  assert.equal(sent[1].version, 4, 'unattempted queued command syncs to latest server version')

  const afterComplete = makeSession({ version: 5 })
  afterComplete.exercises[0].sets[0].status = 'COMPLETED'
  resolvers[1](afterComplete)
  await new Promise((resolve) => setTimeout(resolve, 0))

  assert.equal(queue.getSnapshot().queue.length, 0)
  queue.dispose()
})

test('network and 5xx failures keep queue[0] byte-for-byte unchanged and retry with backoff and wake()', async () => {
  const storage = createMemoryStorage()
  const scheduledDelays = []
  let nextTimerId = 1
  const timers = new Map()

  const sentPayloads = []
  let failMode = 'network'
  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession(),
    storage,
    setTimer(fn, ms) {
      const id = nextTimerId++
      scheduledDelays.push(ms)
      timers.set(id, fn)
      return id
    },
    clearTimer(id) {
      timers.delete(id)
    },
    async sendCommand(_id, command) {
      sentPayloads.push(JSON.stringify(command))
      if (failMode === 'network') throw new RequestFailure('network', true)
      if (failMode === '503') throw new ApiError(503, {})
      const next = makeSession({ version: command.version + 1 })
      next.exercises[0].sets[0].status = 'RUNNING'
      return next
    },
    fetchSession: async () => makeSession(),
  })

  const cmd = {
    operationId: 'op-idempotent',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'START_SET',
    setId: 's-1',
  }
  queue.enqueue(cmd)

  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(scheduledDelays[0], WORKOUT_QUEUE_BACKOFF_MS[0])

  // Verify persisted storage and trigger 2nd attempt (503)
  const storedRaw = storage.getItem(workoutQueueStorageKey('w-1'))
  assert.ok(storedRaw)
  failMode = '503'
  const firstTimerFn = [...timers.values()][0]
  timers.clear()
  firstTimerFn()
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(scheduledDelays[1], WORKOUT_QUEUE_BACKOFF_MS[1])

  // Wake immediately (simulating online/visibilitychange) and succeed idempotently
  failMode = 'ok'
  queue.wake()
  await new Promise((resolve) => setTimeout(resolve, 0))

  assert.equal(sentPayloads.length, 3)
  assert.equal(sentPayloads[0], sentPayloads[1])
  assert.equal(sentPayloads[1], sentPayloads[2])
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(storage.getItem(workoutQueueStorageKey('w-1')), null)
  queue.dispose()
})

test('409 TRAINING_VERSION_CONFLICT rebases when open and clears queue when finished elsewhere', async () => {
  const storage = createMemoryStorage()
  const notices = []
  let serverVersion = 8
  let serverStatus = 'IN_PROGRESS'
  const sentVersions = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onConflictNotice(reason, latest) {
      notices.push({ reason, status: latest.status })
    },
    async sendCommand(_id, command) {
      sentVersions.push(command.version)
      if (command.version < serverVersion) {
        throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT', detail: 'conflict' })
      }
      const next = makeSession({ version: serverVersion + 1 })
      next.notes = command.notes ?? ''
      return next
    },
    async fetchSession() {
      return makeSession({ version: serverVersion, status: serverStatus })
    },
  })

  queue.enqueue({
    operationId: 'op-notes-1',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'NOTES',
    notes: '更新备注',
  })
  await new Promise((resolve) => setTimeout(resolve, 0))

  assert.deepEqual(sentVersions, [3, 8])
  assert.deepEqual(notices, [{ reason: 'rebased', status: 'IN_PROGRESS' }])
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.notes, '更新备注')

  // Now simulate workout already ended on another device when 409 arrives
  serverStatus = 'COMPLETED'
  serverVersion = 20
  const queue2 = new WorkoutCommandQueue({
    workoutId: 'w-2',
    initialSession: makeSession({ id: 'w-2', version: 9 }),
    storage,
    onConflictNotice(reason, latest) {
      notices.push({ reason, status: latest.status })
    },
    async sendCommand() {
      throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT', detail: 'conflict' })
    },
    async fetchSession() {
      return makeSession({ id: 'w-2', version: serverVersion, status: serverStatus })
    },
  })
  queue2.enqueue({
    operationId: 'op-notes-2',
    occurredAt: '2026-11-21T10:06:00.000Z',
    version: 9,
    action: 'NOTES',
    notes: '不会提交',
  })
  await new Promise((resolve) => setTimeout(resolve, 0))

  assert.equal(queue2.getSnapshot().queue.length, 0)
  assert.equal(queue2.getSnapshot().serverSession.status, 'COMPLETED')
  assert.deepEqual(notices.at(-1), { reason: 'finished', status: 'COMPLETED' })
  assert.equal(storage.getItem(workoutQueueStorageKey('w-2')), null)
  queue.dispose()
  queue2.dispose()
})

test('400 and permanent domain 409 errors drop the invalid head command, refresh snapshot, and continue', async () => {
  const storage = createMemoryStorage()
  const errors = []
  let fetchCount = 0

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onError(error, dropped) {
      errors.push({ code: error.code, op: dropped?.operationId })
    },
    async sendCommand(_id, command) {
      if (command.operationId === 'op-bad-1') {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'bad command' })
      }
      if (command.operationId === 'op-bad-2') {
        throw new ApiError(409, { code: 'TRAINING_TIME_INVALID', detail: 'bad time' })
      }
      return makeSession({ version: command.version + 1, notes: command.notes ?? '' })
    },
    async fetchSession() {
      fetchCount += 1
      return makeSession({ version: 3 })
    },
  })

  queue.enqueue({
    operationId: 'op-bad-1',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'SET_RPE',
    setId: 's-1',
    rpe: 9,
  })
  queue.enqueue({
    operationId: 'op-bad-2',
    occurredAt: '2026-11-21T10:05:02.000Z',
    version: 3,
    action: 'NOTES',
    notes: 'bad time',
  })
  queue.enqueue({
    operationId: 'op-good-3',
    occurredAt: '2026-11-21T10:05:03.000Z',
    version: 3,
    action: 'NOTES',
    notes: 'valid',
  })

  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(fetchCount, 2)
  assert.deepEqual(errors, [
    { code: 'TRAINING_INVALID', op: 'op-bad-1' },
    { code: 'TRAINING_TIME_INVALID', op: 'op-bad-2' },
  ])
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.notes, 'valid')
  queue.dispose()
})

test('drain remaps synthetic local-* IDs for chained ADD_SET -> SET_TYPE -> START_SET -> COMPLETE_SET', async () => {
  const storage = createMemoryStorage()
  const sent = []
  const errors = []
  const confirmRemaps = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onError(error, dropped) {
      errors.push({ error, dropped })
    },
    onSessionConfirm(_session, command, remappedIds) {
      if (remappedIds)
        confirmRemaps.push({ op: command.operationId, map: [...remappedIds.entries()] })
    },
    async sendCommand(_id, command) {
      sent.push(command)
      if (command.setId?.startsWith('local-') || command.exerciseId?.startsWith('local-')) {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'synthetic id leaked' })
      }
      if (command.action === 'ADD_SET') {
        const next = makeSession({ version: 4 })
        next.exercises[0].sets.push({
          id: 'real-set-3',
          position: 2,
          status: 'PENDING',
          target: makeValues({ weight: 80, reps: 8 }),
          actual: makeValues(),
          restSeconds: 90,
          startedAt: null,
          completedAt: null,
          setType: 'NORMAL',
          rpe: null,
          previous: null,
        })
        return next
      }
      if (command.action === 'SET_TYPE') {
        assert.equal(command.setId, 'real-set-3')
        const next = makeSession({ version: 5 })
        next.exercises[0].sets.push({
          id: 'real-set-3',
          position: 2,
          status: 'PENDING',
          target: makeValues({ weight: 80, reps: 8 }),
          actual: makeValues(),
          restSeconds: 90,
          startedAt: null,
          completedAt: null,
          setType: command.setType,
          rpe: null,
          previous: null,
        })
        return next
      }
      if (command.action === 'START_SET') {
        assert.equal(command.setId, 'real-set-3')
        const next = makeSession({ version: 6 })
        next.exercises[0].sets.push({
          id: 'real-set-3',
          position: 2,
          status: 'RUNNING',
          target: makeValues({ weight: 80, reps: 8 }),
          actual: makeValues(),
          restSeconds: 90,
          startedAt: command.occurredAt,
          completedAt: null,
          setType: 'DROP',
          rpe: null,
          previous: null,
        })
        return next
      }
      if (command.action === 'COMPLETE_SET') {
        assert.equal(command.setId, 'real-set-3')
        const next = makeSession({ version: 7 })
        next.exercises[0].sets.push({
          id: 'real-set-3',
          position: 2,
          status: 'COMPLETED',
          target: makeValues({ weight: 80, reps: 8 }),
          actual: command.values,
          restSeconds: 90,
          startedAt: '2026-11-21T10:05:03.000Z',
          completedAt: command.occurredAt,
          setType: 'DROP',
          rpe: null,
          previous: null,
        })
        return next
      }
      throw new Error(`unexpected action ${command.action}`)
    },
    async fetchSession() {
      return makeSession({ version: 3 })
    },
  })

  queue.enqueue({
    operationId: 'op-add-set',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'ADD_SET',
    exerciseId: 'we-1',
    target: { values: makeValues({ weight: 80, reps: 8 }), restSeconds: 90 },
  })
  queue.enqueue({
    operationId: 'op-set-type',
    occurredAt: '2026-11-21T10:05:02.000Z',
    version: 4,
    action: 'SET_TYPE',
    setId: 'local-op-add-set-set',
    setType: 'DROP',
  })
  queue.enqueue({
    operationId: 'op-start-added',
    occurredAt: '2026-11-21T10:05:03.000Z',
    version: 5,
    action: 'START_SET',
    setId: 'local-op-add-set-set',
  })
  queue.enqueue({
    operationId: 'op-complete-added',
    occurredAt: '2026-11-21T10:05:30.000Z',
    version: 6,
    action: 'COMPLETE_SET',
    setId: 'local-op-add-set-set',
    values: makeValues({ weight: 80, reps: 10 }),
  })

  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(errors.length, 0)
  assert.equal(sent.length, 4)
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.exercises[0].sets[2].status, 'COMPLETED')
  assert.deepEqual(confirmRemaps, [
    { op: 'op-add-set', map: [['local-op-add-set-set', 'real-set-3']] },
  ])
  queue.dispose()
})

test('drain remaps synthetic IDs for ADD_EXERCISE -> ADD_SET -> START_SET and partial REPLACE_EXERCISE -> START_SET and preserves displayMeta across reload', async () => {
  const storage = createMemoryStorage()
  const base = makeSession({ version: 3 })
  base.exercises[0].sets[0].status = 'COMPLETED'

  const substituteMeta = {
    name: '哑铃卧推',
    snapshot: {
      id: 'ex-sub',
      name: '哑铃卧推',
      origin: 'SYSTEM',
      status: 'ACTIVE',
      recordType: 'WEIGHT_REPS',
    },
  }
  const addedMeta = {
    name: '绳索夹胸',
    snapshot: {
      id: 'ex-fly',
      name: '绳索夹胸',
      origin: 'SYSTEM',
      status: 'ACTIVE',
      recordType: 'WEIGHT_REPS',
    },
  }

  let serverState = structuredClone(base)
  const errors = []

  // First queue instance enqueues offline while sendCommand fails with network error, then simulates page reload
  const offlineQueue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: base,
    storage,
    async sendCommand() {
      throw new RequestFailure('network', true)
    },
    async fetchSession() {
      return serverState
    },
  })

  offlineQueue.enqueue(
    {
      operationId: 'op-replace',
      occurredAt: '2026-11-21T10:05:01.000Z',
      version: 3,
      action: 'REPLACE_EXERCISE',
      exerciseId: 'we-1',
      exercise: {
        exerciseId: 'ex-sub',
        recordType: 'WEIGHT_REPS',
        restSeconds: 90,
        notes: '',
        sets: [{ values: makeValues({ weight: 30, reps: 10 }), restSeconds: null }],
      },
    },
    substituteMeta,
  )
  offlineQueue.enqueue({
    operationId: 'op-start-sub',
    occurredAt: '2026-11-21T10:05:02.000Z',
    version: 4,
    action: 'START_SET',
    setId: 'local-op-replace-set-0',
  })
  offlineQueue.enqueue(
    {
      operationId: 'op-add-ex',
      occurredAt: '2026-11-21T10:05:03.000Z',
      version: 5,
      action: 'ADD_EXERCISE',
      exercise: {
        exerciseId: 'ex-fly',
        recordType: 'WEIGHT_REPS',
        restSeconds: 60,
        notes: '',
        sets: [{ values: makeValues({ weight: 15, reps: 12 }), restSeconds: null }],
      },
    },
    addedMeta,
  )
  offlineQueue.enqueue({
    operationId: 'op-add-set-on-new',
    occurredAt: '2026-11-21T10:05:04.000Z',
    version: 6,
    action: 'ADD_SET',
    exerciseId: 'local-op-add-ex-exercise',
    target: { values: makeValues({ weight: 15, reps: 12 }), restSeconds: 60 },
  })
  offlineQueue.enqueue({
    operationId: 'op-start-new-added-set',
    occurredAt: '2026-11-21T10:05:05.000Z',
    version: 7,
    action: 'START_SET',
    setId: 'local-op-add-set-on-new-set',
  })

  await new Promise((resolve) => setTimeout(resolve, 0))
  offlineQueue.dispose()

  // Simulate reload from localStorage
  const reloadedQueue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: base,
    storage,
    onError(error, dropped) {
      errors.push({ error, dropped })
    },
    async sendCommand(_id, command) {
      assert.equal(Object.hasOwn(command, 'displayMeta'), false)
      if (command.setId?.startsWith('local-') || command.exerciseId?.startsWith('local-')) {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'synthetic id leaked' })
      }
      if (command.action === 'REPLACE_EXERCISE') {
        assert.equal(command.exerciseId, 'we-1')
        serverState = structuredClone(serverState)
        serverState.version = 4
        serverState.exercises[0].sets[1].status = 'SKIPPED'
        serverState.exercises.splice(1, 0, {
          id: 'we-sub-real',
          exerciseId: 'ex-sub',
          name: '哑铃卧推',
          recordType: 'WEIGHT_REPS',
          restSeconds: 90,
          notes: '',
          snapshot: substituteMeta.snapshot,
          sets: [
            {
              id: 's-sub-real-0',
              position: 0,
              status: 'PENDING',
              target: makeValues({ weight: 30, reps: 10 }),
              actual: makeValues(),
              restSeconds: 90,
              startedAt: null,
              completedAt: null,
              setType: 'NORMAL',
              rpe: null,
              previous: null,
            },
          ],
        })
        return structuredClone(serverState)
      }
      if (command.action === 'START_SET' && command.setId === 's-sub-real-0') {
        serverState = structuredClone(serverState)
        serverState.version = 5
        serverState.exercises[1].sets[0].status = 'RUNNING'
        return structuredClone(serverState)
      }
      if (command.action === 'ADD_EXERCISE') {
        serverState = structuredClone(serverState)
        serverState.version = 6
        serverState.exercises.push({
          id: 'we-fly-real',
          exerciseId: 'ex-fly',
          name: '绳索夹胸',
          recordType: 'WEIGHT_REPS',
          restSeconds: 60,
          notes: '',
          snapshot: addedMeta.snapshot,
          sets: [
            {
              id: 's-fly-real-0',
              position: 0,
              status: 'PENDING',
              target: makeValues({ weight: 15, reps: 12 }),
              actual: makeValues(),
              restSeconds: 60,
              startedAt: null,
              completedAt: null,
              setType: 'NORMAL',
              rpe: null,
              previous: null,
            },
          ],
        })
        return structuredClone(serverState)
      }
      if (command.action === 'ADD_SET') {
        assert.equal(command.exerciseId, 'we-fly-real')
        serverState = structuredClone(serverState)
        serverState.version = 7
        serverState.exercises[2].sets.push({
          id: 's-fly-real-1',
          position: 1,
          status: 'PENDING',
          target: makeValues({ weight: 15, reps: 12 }),
          actual: makeValues(),
          restSeconds: 60,
          startedAt: null,
          completedAt: null,
          setType: 'NORMAL',
          rpe: null,
          previous: null,
        })
        return structuredClone(serverState)
      }
      if (command.action === 'START_SET' && command.setId === 's-fly-real-1') {
        serverState = structuredClone(serverState)
        serverState.version = 8
        serverState.exercises[2].sets[1].status = 'RUNNING'
        return structuredClone(serverState)
      }
      throw new Error(`unexpected command ${command.action}`)
    },
    async fetchSession() {
      return serverState
    },
  })

  // Before drain completes, projected session after reload must preserve displayMeta names
  const preDrain = reloadedQueue.getSnapshot().projectedSession
  assert.equal(preDrain.exercises[1].name, '哑铃卧推')
  assert.equal(preDrain.exercises[1].snapshot.name, '哑铃卧推')
  assert.equal(preDrain.exercises[2].name, '绳索夹胸')
  assert.equal(preDrain.exercises[2].snapshot.name, '绳索夹胸')

  reloadedQueue.wake()
  await new Promise((resolve) => setTimeout(resolve, 20))

  assert.equal(errors.length, 0)
  assert.equal(reloadedQueue.getSnapshot().queue.length, 0)
  assert.equal(reloadedQueue.getSnapshot().serverSession.version, 8)
  assert.equal(reloadedQueue.getSnapshot().serverSession.exercises[1].sets[0].status, 'RUNNING')
  assert.equal(reloadedQueue.getSnapshot().serverSession.exercises[2].sets[1].status, 'RUNNING')
  reloadedQueue.dispose()
})

test('dropping v=3 command on 400 syncs subsequent v=4 command down to v=3 with zero spurious 409', async () => {
  const storage = createMemoryStorage()
  const sentVersions = []
  const notices = []
  const errors = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onConflictNotice(reason) {
      notices.push(reason)
    },
    onError(error, dropped) {
      errors.push({ code: error.code, op: dropped?.operationId })
    },
    async sendCommand(_id, command) {
      sentVersions.push({ op: command.operationId, version: command.version })
      if (command.version !== 3) {
        throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT', detail: 'version mismatch' })
      }
      if (command.operationId === 'op-start-bad') {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'invalid start' })
      }
      return makeSession({ version: 4, notes: command.notes ?? '' })
    },
    async fetchSession() {
      return makeSession({ version: 3 })
    },
  })

  queue.enqueue({
    operationId: 'op-start-bad',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'START_SET',
    setId: 's-1',
  })
  queue.enqueue({
    operationId: 'op-follow-v4',
    occurredAt: '2026-11-21T10:05:02.000Z',
    version: 4,
    action: 'NOTES',
    notes: 'synced down',
  })

  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.deepEqual(sentVersions, [
    { op: 'op-start-bad', version: 3 },
    { op: 'op-follow-v4', version: 3 },
  ])
  assert.equal(notices.length, 0)
  assert.deepEqual(errors, [{ code: 'TRAINING_INVALID', op: 'op-start-bad' }])
  assert.equal(queue.getSnapshot().serverSession.notes, 'synced down')
  queue.dispose()
})

test('409 TRAINING_VERSION_CONFLICT allows up to 3 rebases per operationId before dropping', async () => {
  const storage = createMemoryStorage()
  let serverVersion = 5
  const sentVersions = []
  const errors = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onError(error, dropped) {
      errors.push({ code: error.code, op: dropped?.operationId })
    },
    async sendCommand(_id, command) {
      sentVersions.push(command.version)
      if (command.operationId === 'op-multi-rebase') {
        if (command.version < 10) {
          serverVersion += 2
          throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT', detail: 'conflict' })
        }
        return makeSession({ version: command.version + 1, notes: command.notes ?? '' })
      }
      throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT', detail: 'eternal conflict' })
    },
    async fetchSession() {
      return makeSession({ version: serverVersion })
    },
  })

  queue.enqueue({
    operationId: 'op-multi-rebase',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'NOTES',
    notes: 'three rebases',
  })

  await new Promise((resolve) => setTimeout(resolve, 10))
  // Initial v=3 -> 409 (rebase #1 to 7) -> 409 (rebase #2 to 9) -> 409 (rebase #3 to 11) -> ok!
  assert.deepEqual(sentVersions, [3, 7, 9, 11])
  assert.equal(errors.length, 0)
  assert.equal(queue.getSnapshot().serverSession.notes, 'three rebases')

  sentVersions.length = 0
  queue.enqueue({
    operationId: 'op-4-conflicts',
    occurredAt: '2026-11-21T10:05:10.000Z',
    version: 12,
    action: 'NOTES',
    notes: 'give up after 3 rebases',
  })
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(sentVersions.length, 4)
  assert.deepEqual(errors, [{ code: 'TRAINING_VERSION_CONFLICT', op: 'op-4-conflicts' }])
  assert.equal(queue.getSnapshot().queue.length, 0)
  queue.dispose()
})

test('projectSession enforces REPLACE_EXERCISE open-sets and FINISH no-open-sets preconditions', () => {
  const completedExerciseSession = makeSession({ version: 3 })
  for (const set of completedExerciseSession.exercises[0].sets) {
    set.status = 'COMPLETED'
  }

  const replaceAfterDone = projectSession(completedExerciseSession, [
    {
      enqueuedAt: 1,
      attempts: 0,
      command: {
        operationId: 'op-replace-done',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'REPLACE_EXERCISE',
        exerciseId: 'we-1',
        exercise: {
          exerciseId: 'ex-2',
          recordType: 'WEIGHT_REPS',
          restSeconds: 90,
          notes: '',
          sets: [{ values: makeValues({ weight: 50, reps: 10 }), restSeconds: null }],
        },
      },
    },
  ])
  assert.equal(replaceAfterDone.exercises.length, 1)
  assert.equal(replaceAfterDone.exercises[0].exerciseId, 'ex-1')

  const pendingSession = makeSession({ version: 3 })
  const finishWithPending = projectSession(pendingSession, [
    {
      enqueuedAt: 2,
      attempts: 0,
      command: {
        operationId: 'op-finish-early-invalid',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 3,
        action: 'FINISH',
      },
    },
  ])
  assert.equal(finishWithPending.status, 'IN_PROGRESS')
  assert.equal(finishWithPending.endedAt, null)
})

test('drain remaps synthetic set IDs for allPending REPLACE_EXERCISE -> START_SET and preserves displayMeta', async () => {
  const storage = createMemoryStorage()
  const base = makeSession({ version: 3 })
  const meta = {
    name: '器械推胸',
    snapshot: {
      id: 'ex-machine',
      name: '器械推胸',
      origin: 'SYSTEM',
      status: 'ACTIVE',
      recordType: 'WEIGHT_REPS',
    },
  }
  const errors = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: base,
    storage,
    onError(error, dropped) {
      errors.push({ error, dropped })
    },
    async sendCommand(_id, command) {
      if (command.setId?.startsWith('local-')) {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'synthetic setId leaked' })
      }
      if (command.action === 'REPLACE_EXERCISE') {
        const next = makeSession({ version: 4 })
        next.exercises[0].exerciseId = 'ex-machine'
        next.exercises[0].name = '器械推胸'
        next.exercises[0].snapshot = meta.snapshot
        next.exercises[0].sets = [
          {
            id: 's-machine-0',
            position: 0,
            status: 'PENDING',
            target: makeValues({ weight: 40, reps: 10 }),
            actual: makeValues(),
            restSeconds: 90,
            startedAt: null,
            completedAt: null,
            setType: 'NORMAL',
            rpe: null,
            previous: null,
          },
        ]
        return next
      }
      if (command.action === 'START_SET') {
        assert.equal(command.setId, 's-machine-0')
        const next = makeSession({ version: 5 })
        next.exercises[0].exerciseId = 'ex-machine'
        next.exercises[0].name = '器械推胸'
        next.exercises[0].snapshot = meta.snapshot
        next.exercises[0].sets = [
          {
            id: 's-machine-0',
            position: 0,
            status: 'RUNNING',
            target: makeValues({ weight: 40, reps: 10 }),
            actual: makeValues(),
            restSeconds: 90,
            startedAt: command.occurredAt,
            completedAt: null,
            setType: 'NORMAL',
            rpe: null,
            previous: null,
          },
        ]
        return next
      }
      throw new Error(`unexpected action ${command.action}`)
    },
    async fetchSession() {
      return base
    },
  })

  queue.enqueue(
    {
      operationId: 'op-rep-all',
      occurredAt: '2026-11-21T10:05:01.000Z',
      version: 3,
      action: 'REPLACE_EXERCISE',
      exerciseId: 'we-1',
      exercise: {
        exerciseId: 'ex-machine',
        recordType: 'WEIGHT_REPS',
        restSeconds: 90,
        notes: '',
        sets: [{ values: makeValues({ weight: 40, reps: 10 }), restSeconds: null }],
      },
    },
    meta,
  )
  assert.equal(queue.getSnapshot().projectedSession.exercises[0].name, '器械推胸')
  queue.enqueue({
    operationId: 'op-start-all',
    occurredAt: '2026-11-21T10:05:02.000Z',
    version: 4,
    action: 'START_SET',
    setId: 'local-op-rep-all-set-0',
  })

  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(errors.length, 0)
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.exercises[0].sets[0].status, 'RUNNING')
  queue.dispose()
})

test('canApplyCommand enforces START_SET ordering and rejects concurrent or out-of-order starts', () => {
  const base = makeSession({ version: 3 })
  assert.equal(
    canApplyCommand(base, {
      operationId: 'op-s1',
      occurredAt: '2026-11-21T10:05:01.000Z',
      version: 3,
      action: 'START_SET',
      setId: 's-1',
    }),
    true,
  )
  assert.equal(
    canApplyCommand(base, {
      operationId: 'op-s2',
      occurredAt: '2026-11-21T10:05:01.000Z',
      version: 3,
      action: 'START_SET',
      setId: 's-2',
    }),
    false,
  )
  const runningSession = makeSession({ version: 4 })
  runningSession.exercises[0].sets[0].status = 'RUNNING'
  assert.equal(
    canApplyCommand(runningSession, {
      operationId: 'op-s2-while-running',
      occurredAt: '2026-11-21T10:05:02.000Z',
      version: 4,
      action: 'START_SET',
      setId: 's-2',
    }),
    false,
  )
})

test('enqueueBatch processes rapid set/rest completion serially while rejecting duplicate or stale transitions', async () => {
  const storage = createMemoryStorage()
  let serverState = makeSession({ version: 3 })
  const sent = []
  const errors = []
  const resolvers = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: structuredClone(serverState),
    storage,
    onError(error, dropped) {
      errors.push({ error, dropped })
    },
    sendCommand(_id, command) {
      sent.push(command)
      return new Promise((resolve, reject) => {
        resolvers.push({ command, resolve, reject })
      })
    },
    fetchSession: async () => structuredClone(serverState),
  })

  // Rapidly complete set 1 (PENDING -> START_SET + COMPLETE_SET), end rest (START_SET s-2), complete set 2
  assert.equal(
    queue.enqueueBatch([
      {
        command: {
          operationId: 'op-1',
          occurredAt: '2026-11-21T10:05:01.000Z',
          version: 3,
          action: 'START_SET',
          setId: 's-1',
        },
      },
      {
        command: {
          operationId: 'op-2',
          occurredAt: '2026-11-21T10:05:02.000Z',
          version: 4,
          action: 'COMPLETE_SET',
          setId: 's-1',
          values: makeValues({ weight: 80, reps: 8 }),
        },
      },
    ]),
    true,
  )

  // Duplicate START_SET / COMPLETE_SET for s-1 must be rejected synchronously
  assert.equal(
    queue.enqueueBatch([
      {
        command: {
          operationId: 'op-dup-start',
          occurredAt: '2026-11-21T10:05:02.100Z',
          version: 5,
          action: 'START_SET',
          setId: 's-1',
        },
      },
    ]),
    false,
  )
  assert.equal(
    queue.enqueueBatch([
      {
        command: {
          operationId: 'op-dup-complete',
          occurredAt: '2026-11-21T10:05:02.200Z',
          version: 5,
          action: 'COMPLETE_SET',
          setId: 's-1',
          values: makeValues({ weight: 80, reps: 8 }),
        },
      },
    ]),
    false,
  )

  // While op-1 is still in flight, end rest for s-2 then complete s-2
  assert.equal(
    queue.enqueueBatch([
      {
        command: {
          operationId: 'op-3',
          occurredAt: '2026-11-21T10:05:03.000Z',
          version: 5,
          action: 'START_SET',
          setId: 's-2',
        },
      },
    ]),
    true,
  )
  // Duplicate START_SET for s-2 while already RUNNING in projection is rejected
  assert.equal(
    queue.enqueueBatch([
      {
        command: {
          operationId: 'op-dup-s2',
          occurredAt: '2026-11-21T10:05:03.100Z',
          version: 6,
          action: 'START_SET',
          setId: 's-2',
        },
      },
    ]),
    false,
  )
  assert.equal(
    queue.enqueueBatch([
      {
        command: {
          operationId: 'op-4',
          occurredAt: '2026-11-21T10:05:04.000Z',
          version: 6,
          action: 'COMPLETE_SET',
          setId: 's-2',
          values: makeValues({ weight: 80, reps: 8 }),
        },
      },
    ]),
    true,
  )

  assert.equal(queue.getSnapshot().queue.length, 4)

  // Resolve all 4 commands serially as backend would
  for (let i = 0; i < 4; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    const current = resolvers[i]
    assert.ok(current)
    serverState = structuredClone(serverState)
    serverState.version += 1
    if (current.command.action === 'START_SET') {
      const targetSet = serverState.exercises[0].sets.find((s) => s.id === current.command.setId)
      targetSet.status = 'RUNNING'
    } else if (current.command.action === 'COMPLETE_SET') {
      const targetSet = serverState.exercises[0].sets.find((s) => s.id === current.command.setId)
      targetSet.status = 'COMPLETED'
      targetSet.actual = current.command.values
    }
    current.resolve(structuredClone(serverState))
  }
  await new Promise((resolve) => setTimeout(resolve, 10))

  assert.equal(errors.length, 0)
  assert.deepEqual(
    sent.map((c) => `${c.action}:${c.setId}`),
    ['START_SET:s-1', 'COMPLETE_SET:s-1', 'START_SET:s-2', 'COMPLETE_SET:s-2'],
  )
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.version, 7)
  queue.dispose()
})

test('permanent 4xx on START_SET(s-1) prunes dependent set commands without cascading 400s while keeping NOTES', async () => {
  const storage = createMemoryStorage()
  const base = makeSession({ version: 3 })
  const sentOps = []
  const errors = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: structuredClone(base),
    storage,
    onError(error, dropped) {
      errors.push({ code: error.code, op: dropped?.operationId })
    },
    async sendCommand(_id, command) {
      sentOps.push(command.operationId)
      if (command.operationId === 'op-start-1') {
        throw new ApiError(409, { code: 'TRAINING_TIME_INVALID', detail: 'bad time' })
      }
      if (command.action === 'COMPLETE_SET' || command.action === 'START_SET') {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'cascaded failure' })
      }
      const next = makeSession({ version: command.version + 1, notes: command.notes ?? '' })
      return next
    },
    async fetchSession() {
      return structuredClone(base)
    },
  })

  queue.enqueueBatch([
    {
      command: {
        operationId: 'op-start-1',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'START_SET',
        setId: 's-1',
      },
    },
    {
      command: {
        operationId: 'op-complete-1',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 4,
        action: 'COMPLETE_SET',
        setId: 's-1',
        values: makeValues({ weight: 80, reps: 8 }),
      },
    },
    {
      command: {
        operationId: 'op-start-2',
        occurredAt: '2026-11-21T10:05:03.000Z',
        version: 5,
        action: 'START_SET',
        setId: 's-2',
      },
    },
    {
      command: {
        operationId: 'op-complete-2',
        occurredAt: '2026-11-21T10:05:04.000Z',
        version: 6,
        action: 'COMPLETE_SET',
        setId: 's-2',
        values: makeValues({ weight: 80, reps: 8 }),
      },
    },
    {
      command: {
        operationId: 'op-notes',
        occurredAt: '2026-11-21T10:05:05.000Z',
        version: 7,
        action: 'NOTES',
        notes: 'still valid',
      },
    },
  ])

  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(sentOps, ['op-start-1', 'op-notes'])
  assert.deepEqual(errors, [{ code: 'TRAINING_TIME_INVALID', op: 'op-start-1' }])
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.notes, 'still valid')
  queue.dispose()
})

test('409 TRAINING_VERSION_CONFLICT drops obsolete head command instead of resending to trigger 400 TRAINING_INVALID', async () => {
  const storage = createMemoryStorage()
  const latest = makeSession({ version: 5 })
  latest.exercises[0].sets[0].status = 'RUNNING'
  const sentOps = []
  const notices = []
  const errors = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onConflictNotice(reason, session) {
      notices.push({ reason, version: session.version })
    },
    onError(error, dropped) {
      errors.push({ code: error.code, op: dropped?.operationId })
    },
    async sendCommand(_id, command) {
      sentOps.push({ op: command.operationId, version: command.version })
      if (command.version < latest.version) {
        throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT', detail: 'stale version' })
      }
      if (command.action === 'START_SET') {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'already running' })
      }
      const next = structuredClone(latest)
      next.version += 1
      next.exercises[0].sets[0].status = 'COMPLETED'
      next.exercises[0].sets[0].actual = command.values
      return next
    },
    async fetchSession() {
      return structuredClone(latest)
    },
  })

  queue.enqueueBatch([
    {
      command: {
        operationId: 'op-start-stale',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'START_SET',
        setId: 's-1',
      },
    },
    {
      command: {
        operationId: 'op-complete-still-valid',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 4,
        action: 'COMPLETE_SET',
        setId: 's-1',
        values: makeValues({ weight: 80, reps: 8 }),
      },
    },
  ])

  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(sentOps, [
    { op: 'op-start-stale', version: 3 },
    { op: 'op-complete-still-valid', version: 5 },
  ])
  assert.equal(errors.length, 0)
  assert.deepEqual(notices, [{ reason: 'rebased', version: 5 }])
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.exercises[0].sets[0].status, 'COMPLETED')
  queue.dispose()
})

test('batch drain submits rapid START_SET -> COMPLETE_SET x N -> FINISH in one call and confirms every command', async () => {
  const storage = createMemoryStorage()
  const batchCalls = []
  const singleCalls = []
  const confirmedActions = []
  const bgStatuses = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onSessionConfirm(_session, command) {
      confirmedActions.push(command.action)
    },
    onBackgroundStatusChange(session) {
      bgStatuses.push(session.status)
    },
    async sendCommand(_id, command) {
      singleCalls.push(command)
      throw new Error('should not fall back to single')
    },
    async sendCommandBatch(_id, commands) {
      batchCalls.push(commands.map((c) => ({ action: c.action, version: c.version })))
      const next = makeSession({ version: 3 + commands.length, status: 'COMPLETED' })
      next.endedAt = commands.at(-1).occurredAt
      for (const s of next.exercises[0].sets) s.status = 'COMPLETED'
      return next
    },
    async fetchSession() {
      return makeSession({ version: 3 })
    },
  })

  queue.enqueueBatch([
    {
      command: {
        operationId: 'b-1',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'START_SET',
        setId: 's-1',
      },
    },
    {
      command: {
        operationId: 'b-2',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 4,
        action: 'COMPLETE_SET',
        setId: 's-1',
        values: makeValues({ weight: 80, reps: 8 }),
      },
    },
    {
      command: {
        operationId: 'b-3',
        occurredAt: '2026-11-21T10:05:03.000Z',
        version: 5,
        action: 'START_SET',
        setId: 's-2',
      },
    },
    {
      command: {
        operationId: 'b-4',
        occurredAt: '2026-11-21T10:05:04.000Z',
        version: 6,
        action: 'COMPLETE_SET',
        setId: 's-2',
        values: makeValues({ weight: 80, reps: 8 }),
      },
    },
    {
      command: {
        operationId: 'b-5',
        occurredAt: '2026-11-21T10:05:05.000Z',
        version: 7,
        action: 'FINISH',
      },
    },
  ])

  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(singleCalls.length, 0)
  assert.deepEqual(batchCalls, [
    [
      { action: 'START_SET', version: 3 },
      { action: 'COMPLETE_SET', version: 4 },
      { action: 'START_SET', version: 5 },
      { action: 'COMPLETE_SET', version: 6 },
      { action: 'FINISH', version: 7 },
    ],
  ])
  assert.deepEqual(confirmedActions, [
    'START_SET',
    'COMPLETE_SET',
    'START_SET',
    'COMPLETE_SET',
    'FINISH',
  ])
  assert.deepEqual(bgStatuses, ['COMPLETED'])
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.status, 'COMPLETED')
  queue.dispose()
})

test('batch network failure freezes attempts=1 and versions so retry replays singly without mutating version', async () => {
  const storage = createMemoryStorage()
  const singleCalls = []
  let serverState = makeSession({ version: 3 })

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: structuredClone(serverState),
    storage,
    setTimer() {
      return 1
    },
    clearTimer() {},
    async sendCommandBatch() {
      throw new RequestFailure('network', true)
    },
    async sendCommand(_id, command) {
      singleCalls.push({ op: command.operationId, version: command.version })
      serverState = structuredClone(serverState)
      serverState.version += 1
      if (command.action === 'START_SET') {
        serverState.exercises[0].sets[0].status = 'RUNNING'
      } else if (command.action === 'COMPLETE_SET') {
        serverState.exercises[0].sets[0].status = 'COMPLETED'
      }
      return structuredClone(serverState)
    },
    async fetchSession() {
      return structuredClone(serverState)
    },
  })

  queue.enqueueBatch([
    {
      command: {
        operationId: 'net-1',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'START_SET',
        setId: 's-1',
      },
    },
    {
      command: {
        operationId: 'net-2',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 4,
        action: 'COMPLETE_SET',
        setId: 's-1',
        values: makeValues({ weight: 80, reps: 8 }),
      },
    },
  ])

  await new Promise((resolve) => setTimeout(resolve, 10))
  const persisted = JSON.parse(storage.getItem(workoutQueueStorageKey('w-1')))
  assert.equal(persisted.length, 2)
  assert.equal(persisted[0].attempts, 1)
  assert.equal(persisted[1].attempts, 1)
  assert.equal(persisted[0].command.version, 3)
  assert.equal(persisted[1].command.version, 4)

  queue.wake()
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(singleCalls, [
    { op: 'net-1', version: 3 },
    { op: 'net-2', version: 4 },
  ])
  assert.equal(queue.getSnapshot().queue.length, 0)
  queue.dispose()
})

test('batch 4xx error resets attempts and falls back to single-command conflict/drop handling', async () => {
  const storage = createMemoryStorage()
  const singleOps = []
  const errors = []
  let serverState = makeSession({ version: 3 })

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: structuredClone(serverState),
    storage,
    onError(error, dropped) {
      errors.push({ code: error.code, op: dropped?.operationId })
    },
    async sendCommandBatch() {
      throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'bad complete' })
    },
    async sendCommand(_id, command) {
      singleOps.push(command.operationId)
      if (command.operationId === 'fb-complete') {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'bad complete' })
      }
      serverState = structuredClone(serverState)
      serverState.version += 1
      if (command.action === 'START_SET') {
        serverState.exercises[0].sets[0].status = 'RUNNING'
      } else if (command.action === 'NOTES') {
        serverState.notes = command.notes ?? ''
      }
      return structuredClone(serverState)
    },
    async fetchSession() {
      return structuredClone(serverState)
    },
  })

  queue.enqueueBatch([
    {
      command: {
        operationId: 'fb-start',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'START_SET',
        setId: 's-1',
      },
    },
    {
      command: {
        operationId: 'fb-complete',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 4,
        action: 'COMPLETE_SET',
        setId: 's-1',
        values: makeValues({ weight: 80, reps: 8 }),
      },
    },
    {
      command: {
        operationId: 'fb-notes',
        occurredAt: '2026-11-21T10:05:03.000Z',
        version: 5,
        action: 'NOTES',
        notes: '保留备注',
      },
    },
  ])

  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(singleOps, ['fb-start', 'fb-complete', 'fb-notes'])
  assert.deepEqual(errors, [{ code: 'TRAINING_INVALID', op: 'fb-complete' }])
  assert.equal(queue.getSnapshot().serverSession.notes, '保留备注')
  assert.equal(queue.getSnapshot().queue.length, 0)
  queue.dispose()
})

test('aborting an in-flight command persists attempts=1 so reload replays original version without TRAINING_OPERATION_CONFLICT', async () => {
  const storage = createMemoryStorage()
  const sentVersions = []
  let resolveHang
  const firstQueue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    sendCommand(_id, command) {
      sentVersions.push({ op: command.operationId, version: command.version })
      return new Promise((resolve) => {
        resolveHang = resolve
      })
    },
    fetchSession: async () => makeSession({ version: 3 }),
  })

  firstQueue.enqueue({
    operationId: 'op-in-flight',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'START_SET',
    setId: 's-1',
  })
  await Promise.resolve()
  assert.equal(typeof resolveHang, 'function')
  // Dispose mid-flight (simulating page reload / navigation)
  firstQueue.dispose()

  const persisted = JSON.parse(storage.getItem(workoutQueueStorageKey('w-1')))
  assert.equal(persisted[0].attempts, 1)
  assert.equal(persisted[0].command.version, 3)

  // Server actually committed version 3 -> 4 before connection aborted. Reload gets version 4.
  const serverAfterCommit = makeSession({ version: 4 })
  serverAfterCommit.exercises[0].sets[0].status = 'RUNNING'
  const secondQueue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: serverAfterCommit,
    storage,
    async sendCommand(_id, command) {
      sentVersions.push({ op: command.operationId, version: command.version })
      if (command.operationId === 'op-in-flight' && command.version !== 3) {
        throw new ApiError(409, { code: 'TRAINING_OPERATION_CONFLICT', detail: 'hash mismatch' })
      }
      return serverAfterCommit
    },
    fetchSession: async () => serverAfterCommit,
  })
  secondQueue.wake()
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.deepEqual(sentVersions, [
    { op: 'op-in-flight', version: 3 },
    { op: 'op-in-flight', version: 3 },
  ])
  assert.equal(secondQueue.getSnapshot().queue.length, 0)
  secondQueue.dispose()
})

test('403 CSRF_INVALID triggers backoff retry without dropping command or pruning queue', async () => {
  const storage = createMemoryStorage()
  const delays = []
  const errors = []
  let failOnce = true

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    setTimer(_fn, ms) {
      delays.push(ms)
      return 1
    },
    clearTimer() {},
    onError(error) {
      errors.push(error)
    },
    async sendCommand(_id, command) {
      if (failOnce) {
        failOnce = false
        throw new ApiError(403, { code: 'CSRF_INVALID', detail: '暂时无法验证本次操作' })
      }
      return makeSession({ version: command.version + 1, notes: command.notes ?? '' })
    },
    fetchSession: async () => makeSession({ version: 3 }),
  })

  queue.enqueue({
    operationId: 'csrf-op',
    occurredAt: '2026-11-21T10:05:01.000Z',
    version: 3,
    action: 'NOTES',
    notes: 'csrf recovered',
  })

  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(errors.length, 0)
  assert.deepEqual(delays, [WORKOUT_QUEUE_BACKOFF_MS[0]])
  assert.equal(queue.getSnapshot().queue.length, 1)

  queue.wake()
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(queue.getSnapshot().serverSession.notes, 'csrf recovered')
  queue.dispose()
})

test('409 TRAINING_VERSION_CONFLICT and TRAINING_TIME_INVALID clamp occurredAt monotonically and succeed', async () => {
  const storage = createMemoryStorage()
  const latest = makeSession({
    version: 5,
    serverNow: '2026-11-21T10:06:00.000Z',
  })
  latest.exercises[0].sets[0].startedAt = '2026-11-21T10:05:50.000Z'
  latest.exercises[0].sets[0].status = 'PENDING'
  const sent = []
  const errors = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3, serverNow: '2026-11-21T10:05:00.000Z' }),
    storage,
    onError(error) {
      errors.push(error)
    },
    async sendCommand(_id, command) {
      sent.push({
        op: command.operationId,
        version: command.version,
        occurredAt: command.occurredAt,
      })
      if (command.version < 5) {
        throw new ApiError(409, { code: 'TRAINING_VERSION_CONFLICT', detail: 'stale' })
      }
      if (
        Date.parse(command.occurredAt) < Date.parse('2026-11-21T10:05:50.000Z') ||
        Date.parse(command.occurredAt) > Date.parse('2026-11-21T10:06:05.000Z')
      ) {
        throw new ApiError(409, { code: 'TRAINING_TIME_INVALID', detail: 'time out of bounds' })
      }
      return makeSession({ version: command.version + 1, notes: command.notes ?? '' })
    },
    async fetchSession() {
      return structuredClone(latest)
    },
  })

  // First command has stale version and older occurredAt; second command also has older occurredAt.
  queue.enqueue({
    operationId: 'time-1',
    occurredAt: '2026-11-21T10:05:10.000Z',
    version: 3,
    action: 'NOTES',
    notes: 'one',
  })
  queue.enqueue({
    operationId: 'time-2',
    occurredAt: '2026-11-21T10:05:11.000Z',
    version: 4,
    action: 'NOTES',
    notes: 'two',
  })

  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(errors.length, 0)
  assert.equal(queue.getSnapshot().queue.length, 0)
  assert.equal(sent[1].occurredAt, '2026-11-21T10:05:50.000Z')
  assert.equal(sent[2].occurredAt, '2026-11-21T10:05:50.000Z')

  // Also verify direct 409 TRAINING_TIME_INVALID when client clock was >5s ahead of serverNow.
  const aheadSent = []
  const queueAhead = new WorkoutCommandQueue({
    workoutId: 'w-2',
    initialSession: makeSession({
      id: 'w-2',
      version: 5,
      serverNow: '2026-11-21T10:06:00.000Z',
    }),
    storage,
    onError(error) {
      errors.push(error)
    },
    async sendCommand(_id, command) {
      aheadSent.push(command.occurredAt)
      if (Date.parse(command.occurredAt) > Date.parse('2026-11-21T10:06:05.000Z')) {
        throw new ApiError(409, { code: 'TRAINING_TIME_INVALID', detail: 'clock ahead' })
      }
      return makeSession({ id: 'w-2', version: 6, notes: command.notes ?? '' })
    },
    async fetchSession() {
      return makeSession({ id: 'w-2', version: 5, serverNow: '2026-11-21T10:06:00.000Z' })
    },
  })
  queueAhead.enqueue({
    operationId: 'ahead-1',
    occurredAt: '2026-11-21T10:06:30.000Z',
    version: 5,
    action: 'NOTES',
    notes: 'clamped',
  })
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(errors.length, 0)
  assert.deepEqual(aheadSent, ['2026-11-21T10:06:30.000Z', '2026-11-21T10:06:00.000Z'])
  assert.equal(queueAhead.getSnapshot().serverSession.notes, 'clamped')
  queue.dispose()
  queueAhead.dispose()
})

test('permanent 4xx with failed fetchSession prunes cascading set and FINISH commands without repeated errors', async () => {
  const storage = createMemoryStorage()
  const sentOps = []
  const errors = []

  const queue = new WorkoutCommandQueue({
    workoutId: 'w-1',
    initialSession: makeSession({ version: 3 }),
    storage,
    onError(error, dropped) {
      errors.push({ code: error.code, op: dropped?.operationId })
    },
    async sendCommand(_id, command) {
      sentOps.push(command.operationId)
      if (command.operationId === 'op-bad-start') {
        throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'bad' })
      }
      throw new ApiError(400, { code: 'TRAINING_INVALID', detail: 'cascaded' })
    },
    async fetchSession() {
      throw new RequestFailure('network', false)
    },
  })

  assert.equal(
    queue.enqueueBatch([
      {
        command: {
          operationId: 'op-bad-start',
          occurredAt: '2026-11-21T10:05:01.000Z',
          version: 3,
          action: 'START_SET',
          setId: 's-1',
        },
      },
      {
        command: {
          operationId: 'op-dep-complete',
          occurredAt: '2026-11-21T10:05:02.000Z',
          version: 4,
          action: 'COMPLETE_SET',
          setId: 's-1',
          values: makeValues({ weight: 80, reps: 8 }),
        },
      },
      {
        command: {
          operationId: 'op-dep-start-2',
          occurredAt: '2026-11-21T10:05:03.000Z',
          version: 5,
          action: 'START_SET',
          setId: 's-2',
        },
      },
      {
        command: {
          operationId: 'op-dep-complete-2',
          occurredAt: '2026-11-21T10:05:04.000Z',
          version: 6,
          action: 'COMPLETE_SET',
          setId: 's-2',
          values: makeValues({ weight: 80, reps: 8 }),
        },
      },
      {
        command: {
          operationId: 'op-dep-finish',
          occurredAt: '2026-11-21T10:05:05.000Z',
          version: 7,
          action: 'FINISH',
        },
      },
    ]),
    true,
  )

  await new Promise((resolve) => setTimeout(resolve, 20))
  // op-bad-start fails -> fetchSession fails -> pruneUnapplicableQueue keeps op-dep-start-2 (valid as s-1 is still PENDING, wait: s-2 is NOT first pending! s-1 is first pending! So op-dep-start-2, op-dep-complete, op-dep-finish are ALL pruned!).
  assert.deepEqual(sentOps, ['op-bad-start'])
  assert.deepEqual(errors, [{ code: 'TRAINING_INVALID', op: 'op-bad-start' }])
  assert.equal(queue.getSnapshot().queue.length, 0)
  queue.dispose()
})

test('acquireWorkoutQueue / releaseWorkoutQueue keeps draining in background after unmount and disposes once idle', async () => {
  const storage = createMemoryStorage()
  let resolveBatch
  const bgStatuses = []
  const sessionConfirmAfterDetach = []

  const q1 = acquireWorkoutQueue({
    workoutId: 'w-bg',
    initialSession: makeSession({ id: 'w-bg', version: 3 }),
    storage,
    onSessionConfirm(_s, cmd) {
      sessionConfirmAfterDetach.push(cmd.operationId)
    },
    onBackgroundStatusChange(session) {
      bgStatuses.push(session.status)
    },
    sendCommand: async () => makeSession({ id: 'w-bg', version: 4 }),
    sendCommandBatch() {
      return new Promise((resolve) => {
        resolveBatch = resolve
      })
    },
    fetchSession: async () => makeSession({ id: 'w-bg', version: 3 }),
  })

  q1.enqueueBatch([
    {
      command: {
        operationId: 'bg-1',
        occurredAt: '2026-11-21T10:05:01.000Z',
        version: 3,
        action: 'START_SET',
        setId: 's-1',
      },
    },
    {
      command: {
        operationId: 'bg-2',
        occurredAt: '2026-11-21T10:05:02.000Z',
        version: 4,
        action: 'END_EARLY',
      },
    },
  ])
  await Promise.resolve()
  assert.equal(typeof resolveBatch, 'function')

  // Simulate component unmount while batch is still in flight
  releaseWorkoutQueue('w-bg', q1)
  assert.equal(q1.isIdle(), false)

  const ended = makeSession({ id: 'w-bg', version: 5, status: 'ENDED_EARLY' })
  resolveBatch(ended)
  await new Promise((resolve) => setTimeout(resolve, 10))

  // UI onSessionConfirm was detached, but onBackgroundStatusChange still fired and queue auto-disposed once idle.
  assert.deepEqual(sessionConfirmAfterDetach, [])
  assert.deepEqual(bgStatuses, ['ENDED_EARLY'])
  assert.equal(q1.isIdle(), true)
  disposeAllWorkoutQueues()
})
