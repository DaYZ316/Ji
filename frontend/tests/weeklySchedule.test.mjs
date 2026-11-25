import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

const requests = []
let responder = async () => undefined

mock.module('../src/shared/api/client.ts', {
  exports: {
    requestJson(path, options = {}) {
      requests.push({ path, options })
      return responder(path, options)
    },
  },
})

const {
  applyProgression,
  buildPlanLinkedDaysMap,
  computeProgramMuscleVolumes,
  createMesocycle,
  createScheduleDraft,
  dayOfWeekKey,
  deleteWeeklySchedule,
  fetchWeeklySchedule,
  isWeeklyPlanPreview,
  saveWeeklySchedule,
  swapScheduleDays,
  validateScheduleDraft,
} = await import('../src/shared/training/weeklySchedule.ts')

test('dayOfWeekKey clamps to Monday..Sunday keys', () => {
  assert.equal(dayOfWeekKey(1), 'mon')
  assert.equal(dayOfWeekKey(4), 'thu')
  assert.equal(dayOfWeekKey(7), 'sun')
  assert.equal(dayOfWeekKey(0), 'mon')
  assert.equal(dayOfWeekKey(9), 'sun')
})

test('createScheduleDraft normalizes 7 slots and swapScheduleDays exchanges day contents cleanly', () => {
  const draft = createScheduleDraft()
  assert.equal(draft.days.length, 7)
  assert.deepEqual(
    draft.days.map((d) => d.dayOfWeek),
    [1, 2, 3, 4, 5, 6, 7],
  )
  assert.ok(draft.days.every((d) => d.dayType === 'REST'))

  const configured = draft.days.map((d) =>
    d.dayOfWeek === 1
      ? { ...d, dayType: 'TRAINING', planId: 'plan-a', label: '推日', notes: '重训' }
      : d.dayOfWeek === 3
        ? { ...d, dayType: 'REST', label: '拉伸', notes: '' }
        : d,
  )
  const swapped = swapScheduleDays(configured, 1, 3)
  assert.equal(swapped[0].dayOfWeek, 1)
  assert.equal(swapped[0].dayType, 'REST')
  assert.equal(swapped[0].label, '拉伸')
  assert.equal(swapped[2].dayOfWeek, 3)
  assert.equal(swapped[2].dayType, 'TRAINING')
  assert.equal(swapped[2].planId, 'plan-a')
  assert.equal(swapped[2].label, '推日')
})

test('validateScheduleDraft rejects blank name, zero training days, and unassigned training day', () => {
  const empty = createScheduleDraft()
  assert.deepEqual(validateScheduleDraft(empty), { ok: false, reason: 'NAME_REQUIRED' })

  assert.deepEqual(validateScheduleDraft({ ...empty, name: '周计划' }), {
    ok: false,
    reason: 'NO_TRAINING_DAY',
  })

  const missingPlan = {
    ...empty,
    name: '周计划',
    days: empty.days.map((d) =>
      d.dayOfWeek === 2 ? { ...d, dayType: 'TRAINING', planId: null } : d,
    ),
  }
  assert.deepEqual(validateScheduleDraft(missingPlan), {
    ok: false,
    reason: 'MISSING_PLAN',
    dayOfWeek: 2,
  })

  const valid = {
    ...empty,
    name: '周计划',
    days: empty.days.map((d) =>
      d.dayOfWeek === 2 ? { ...d, dayType: 'TRAINING', planId: 'plan-1' } : d,
    ),
  }
  assert.deepEqual(validateScheduleDraft(valid), { ok: true })
})

test('buildPlanLinkedDaysMap and isWeeklyPlanPreview extract linked days and guard preview shapes', () => {
  const linked = buildPlanLinkedDaysMap({
    exists: true,
    id: 'sched-1',
    name: '上下肢',
    notes: '',
    version: 1,
    updatedAt: null,
    timeZone: 'Asia/Shanghai',
    weekStartDate: '2026-11-23',
    todayDayOfWeek: 2,
    plannedTrainingDays: 2,
    completedTrainingDays: 0,
    totalWorkoutsThisWeek: 0,
    days: [
      {
        dayOfWeek: 1,
        dayType: 'TRAINING',
        planId: 'plan-upper',
        planName: '上肢',
        planVersion: 0,
        planExerciseCount: 4,
        targetMuscles: ['CHEST'],
        planMissing: false,
        label: '',
        notes: '',
        isToday: false,
        completedThisWeek: false,
        completedWorkoutId: null,
        completedWorkoutName: null,
      },
      {
        dayOfWeek: 4,
        dayType: 'TRAINING',
        planId: 'plan-upper',
        planName: '上肢',
        planVersion: 0,
        planExerciseCount: 4,
        targetMuscles: ['CHEST'],
        planMissing: false,
        label: '',
        notes: '',
        isToday: false,
        completedThisWeek: false,
        completedWorkoutId: null,
        completedWorkoutName: null,
      },
    ],
  })
  assert.deepEqual(linked.get('plan-upper'), [1, 4])

  assert.equal(
    isWeeklyPlanPreview({
      name: '推拉腿',
      plannedTrainingDays: 3,
      newPlans: [],
      days: [],
    }),
    true,
  )
  assert.equal(isWeeklyPlanPreview({ name: '单次计划', exercises: [] }), false)
})

test('fetch/save/delete weekly schedule target /api/v1/training-schedule with expected payloads', async () => {
  requests.length = 0
  responder = async () => ({
    exists: false,
    id: null,
    name: '',
    notes: '',
    version: 0,
    updatedAt: null,
    timeZone: 'Asia/Shanghai',
    weekStartDate: '2026-11-23',
    todayDayOfWeek: 2,
    plannedTrainingDays: 0,
    completedTrainingDays: 0,
    totalWorkoutsThisWeek: 0,
    days: [],
  })
  const empty = await fetchWeeklySchedule('Asia/Shanghai')
  assert.equal(empty.exists, false)
  assert.equal(requests[0].path, '/api/v1/training-schedule?timeZone=Asia%2FShanghai')

  responder = async () => ({
    exists: true,
    id: 'sched-1',
    name: '上下肢',
    notes: '',
    version: 2,
    updatedAt: null,
    timeZone: 'Asia/Shanghai',
    weekStartDate: '2026-11-23',
    todayDayOfWeek: 2,
    plannedTrainingDays: 1,
    completedTrainingDays: 0,
    totalWorkoutsThisWeek: 0,
    days: [],
  })
  const saved = await saveWeeklySchedule({
    operationId: 'op-save-1',
    occurredAt: '2026-11-24T04:00:00Z',
    version: 1,
    name: '上下肢',
    notes: '',
    days: createScheduleDraft().days,
  })
  assert.equal(saved.exists, true)
  assert.equal(requests[1].path, '/api/v1/training-schedule')
  assert.equal(requests[1].options.method, 'PUT')
  const putBody = JSON.parse(requests[1].options.body)
  assert.equal(putBody.operationId, 'op-save-1')
  assert.equal(putBody.version, 1)
  assert.equal(putBody.days.length, 7)

  responder = async () => undefined
  await deleteWeeklySchedule({
    operationId: 'op-del-1',
    occurredAt: '2026-11-24T04:01:00Z',
    version: 2,
  })
  assert.equal(requests[2].path, '/api/v1/training-schedule')
  assert.equal(requests[2].options.method, 'DELETE')
  const delBody = JSON.parse(requests[2].options.body)
  assert.equal(delBody.operationId, 'op-del-1')
  assert.equal(delBody.version, 2)
})

test('computeProgramMuscleVolumes classifies UNDER (<10), OPTIMAL (10-20), HIGH (>20)', () => {
  const plans = [
    {
      key: 'upper',
      name: 'Upper',
      notes: '',
      exercises: [
        {
          exerciseId: 'ex-chest',
          name: '卧推',
          recordType: 'WEIGHT_REPS',
          primaryMuscles: ['CHEST'],
          sets: 6,
          reps: 8,
          weight: 60,
          restSeconds: 90,
          notes: '',
        },
        {
          exerciseId: 'ex-back',
          name: '划船',
          recordType: 'WEIGHT_REPS',
          primaryMuscles: ['BACK'],
          sets: 4,
          reps: 10,
          weight: 50,
          restSeconds: 90,
          notes: '',
        },
        {
          exerciseId: 'ex-quad',
          name: '深蹲',
          recordType: 'WEIGHT_REPS',
          primaryMuscles: ['QUADRICEPS'],
          sets: 11,
          reps: 8,
          weight: 80,
          restSeconds: 120,
          notes: '',
        },
      ],
    },
  ]
  const days = [
    { dayOfWeek: 1, dayType: 'TRAINING', planKey: 'upper', label: 'A' },
    { dayOfWeek: 2, dayType: 'REST', planKey: null, label: '' },
    { dayOfWeek: 3, dayType: 'REST', planKey: null, label: '' },
    { dayOfWeek: 4, dayType: 'TRAINING', planKey: 'upper', label: 'B' },
    { dayOfWeek: 5, dayType: 'REST', planKey: null, label: '' },
    { dayOfWeek: 6, dayType: 'REST', planKey: null, label: '' },
    { dayOfWeek: 7, dayType: 'REST', planKey: null, label: '' },
  ]
  const volumes = computeProgramMuscleVolumes(plans, days)
  const byMuscle = new Map(volumes.map((item) => [item.muscle, item]))
  assert.equal(byMuscle.get('CHEST')?.effectiveSets, 12)
  assert.equal(byMuscle.get('CHEST')?.zone, 'OPTIMAL')
  assert.equal(byMuscle.get('BACK')?.effectiveSets, 8)
  assert.equal(byMuscle.get('BACK')?.zone, 'UNDER')
  assert.equal(byMuscle.get('QUADRICEPS')?.effectiveSets, 22)
  assert.equal(byMuscle.get('QUADRICEPS')?.zone, 'HIGH')
})

test('mesocycle and progression endpoints dispatch expected HTTP requests', async () => {
  requests.length = 0
  responder = async () => ({ id: 'meso-1' })
  await createMesocycle({
    operationId: 'op-m-1',
    occurredAt: '2026-11-25T06:00:00Z',
    name: '四周增肌',
    goal: 'HYPERTROPHY',
    durationWeeks: 4,
    deloadFinalWeek: true,
  })
  assert.equal(requests[0].path, '/api/v1/training-mesocycles')
  assert.equal(requests[0].options.method, 'POST')

  await applyProgression('prog-1', {
    operationId: 'op-p-1',
    occurredAt: '2026-11-25T06:01:00Z',
    version: 1,
  })
  assert.equal(requests[1].path, '/api/v1/training-progressions/prog-1/apply')
  assert.equal(requests[1].options.method, 'POST')
})
