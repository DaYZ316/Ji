import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activeSeconds, timerLabel } from '../src/pages/training/timing.ts'
import { exerciseName } from '../src/pages/training/exerciseName.ts'
import {
  historyLocation,
  historyReturnTo,
  initialHistoryDay,
  legacyHistoryLocation,
  monthCells,
  monthTotals,
  shiftMonth,
  validDay,
  validMonth,
} from '../src/pages/training/historyCalendar.ts'
import { exerciseVolume } from '../src/pages/training/historySummary.ts'
import {
  legacyPlanLocation,
  planDetailRoute,
  planPreviewLocation,
} from '../src/pages/training/planRoutes.ts'

test('history calendars start on Monday and preserve leap days and year boundaries', () => {
  assert.equal(validMonth('2024-02'), true)
  assert.equal(validMonth('0000-01'), false)
  assert.equal(validMonth('2024-13'), false)
  assert.equal(validDay('2024-02-29'), true)
  assert.equal(validDay('2023-02-29'), false)
  assert.equal(validDay('2024-04-31'), false)
  assert.equal(validDay('2024-2-01'), false)
  assert.equal(shiftMonth('2024-12', 1), '2025-01')
  assert.equal(shiftMonth('2025-01', -1), '2024-12')
  assert.equal(monthCells('2024-02').indexOf('2024-02-01'), 3)
  assert.equal(monthCells('2024-02').filter(Boolean).length, 29)
  assert.equal(monthCells('2024-02').includes('2024-03-01'), false)
  assert.equal(monthCells('2026-11').length, 42)
  assert.equal(monthCells('2021-02')[0], '2021-02-01')
  assert.equal(monthCells('2021-02').length, 28)
})

test('initial history selection and monthly totals include all ended states without inventing completed sets', () => {
  const days = [
    {
      date: '2026-11-06',
      recordCount: 2,
      completed: 1,
      endedEarly: 1,
      abandoned: 0,
      completedSets: 5,
    },
    {
      date: '2026-11-02',
      recordCount: 1,
      completed: 0,
      endedEarly: 0,
      abandoned: 1,
      completedSets: 0,
    },
  ]
  assert.equal(initialHistoryDay('2026-11', '2026-11-08', days), '2026-11-06')
  assert.equal(initialHistoryDay('2026-11', '2026-11-08', []), '2026-11-08')
  assert.equal(initialHistoryDay('2026-10', '2026-11-08', []), '2026-10-01')
  assert.deepEqual(monthTotals(days), { days: 2, records: 3, sets: 5 })
  assert.deepEqual(monthTotals([]), { days: 0, records: 0, sets: 0 })
})

test('workout detail returns to the same calendar date and page using a constrained local destination', () => {
  const destination = historyLocation('2024-02', '2024-02-29', 1)
  assert.equal(destination, '/training?month=2024-02&date=2024-02-29&page=1#training-history')
  assert.equal(historyReturnTo(destination), destination)
  assert.equal(
    historyReturnTo('/training/history?month=2024-02&date=2024-02-29&page=1'),
    destination,
  )
  for (const invalid of [
    null,
    '//example.com',
    'https://example.com',
    '//example.com/training?month=2024-02&date=2024-02-29&page=1',
    '/training',
    '/training/history?month=2024-02&date=2024-03-01',
    '/training/history?month=2024-02&date=2024-02-30',
    '/training/history?month=2024-02&date=2024-02-29&page=-1',
    '/training?month=2024-02&date=2024-02-29&page=1000001#training-history',
  ]) {
    assert.equal(historyReturnTo(invalid), '/training#training-history')
  }
})

test('legacy training links open the relevant plan detail or calendar selection', () => {
  assert.equal(
    legacyHistoryLocation('?month=2024-02&date=2024-02-29&page=4'),
    historyLocation('2024-02', '2024-02-29', 4),
  )
  assert.equal(legacyHistoryLocation('?month=2024-02'), '/training?month=2024-02#training-history')
  assert.equal(
    legacyHistoryLocation('?month=2024-02&date=2024-03-01&page=4'),
    '/training?month=2024-02#training-history',
  )
  assert.equal(legacyHistoryLocation('?month=2024-13&page=4'), '/training#training-history')
  const id = 'ce9896ac-d196-43e3-abb5-977c83ad5e21'
  assert.equal(legacyPlanLocation('?plan=' + id), '/training/plans/' + id + '/read')
  assert.equal(legacyPlanLocation('?plan=new'), undefined)
  assert.equal(legacyPlanLocation('?plan=%2F%2Fexample.com'), undefined)
  assert.equal(planDetailRoute('a/b'), '/training/plans/a%2Fb/read')
})

test('selecting a preview keeps the current history query and uses a distinct detail route', () => {
  assert.equal(
    planPreviewLocation('next plan', '?month=2024-02&date=2024-02-29&page=4&preview=old'),
    '/training?month=2024-02&date=2024-02-29&page=4&preview=next+plan',
  )
  assert.equal(planPreviewLocation(undefined, '?preview=old'), '/training')
  assert.equal(planPreviewLocation('plan'), '/training?preview=plan')
  assert.equal(planDetailRoute('plan'), '/training/plans/plan/read')
})

test('saved exercise names follow the display language without changing the snapshot', () => {
  const item = {
    name: 'Barbell Bench Press',
    snapshot: {
      origin: 'SYSTEM',
      englishName: 'Barbell Bench Press',
      translations: {
        'zh-CN': { name: '杠铃卧推' },
        en: { name: 'Bench Press' },
      },
    },
  }
  const saved = structuredClone(item)
  assert.equal(exerciseName(item, 'zh-CN'), '杠铃卧推')
  assert.equal(exerciseName(item, 'en'), 'Bench Press')
  assert.equal(exerciseName(item, 'zh-CN'), '杠铃卧推')
  assert.deepEqual(item, saved)

  item.snapshot.translations['zh-CN'].name = ' '
  assert.equal(exerciseName(item, 'zh-CN'), 'Bench Press')
  item.snapshot.translations.en.name = ''
  assert.equal(exerciseName(item, 'zh-CN'), 'Barbell Bench Press')
  assert.equal(exerciseName({ name: '旧动作', snapshot: { origin: 'SYSTEM' } }, 'en'), '旧动作')
  item.snapshot.origin = 'CUSTOM'
  item.name = '我的卧推'
  assert.equal(exerciseName(item, 'en'), '我的卧推')
})

const start = '2026-11-03T00:00:00Z'
const time = (seconds) => Date.parse(start) + seconds * 1000
const iso = (seconds) => new Date(time(seconds)).toISOString()
const pause = (from, to) => ({
  id: String(from),
  startedAt: iso(from),
  endedAt: to === null ? null : iso(to),
})

test('rest continues beyond its target, across background gaps and refreshes', () => {
  assert.equal(activeSeconds(start, time(120), []), 120)
  assert.equal(timerLabel(90 - activeSeconds(start, time(120), [])), '+00:30')
  assert.equal(activeSeconds(start, time(3600), []), 3600)
  assert.equal(timerLabel(0), '00:00')
})
test('only explicit overlapping pauses are excluded, including an unfinished pause', () => {
  const pauses = [pause(-10, 5), pause(20, 40), pause(80, null)]
  assert.equal(activeSeconds(start, time(100), pauses), 55)
  assert.equal(activeSeconds(start, time(200), pauses), 55)
  assert.equal(activeSeconds(start, time(200), [...pauses.slice(0, 2), pause(80, 150)]), 105)
})
test('an operation before the timer starts cannot produce negative elapsed time', () => {
  assert.equal(activeSeconds(start, time(-10), []), 0)
  assert.equal(timerLabel(3661), '61:01')
})

test('exerciseVolume excludes WARMUP sets while counting NORMAL, DROP, and FAILURE completed sets', () => {
  const baseExercise = {
    id: 'we-1',
    exerciseId: 'ex-1',
    name: '深蹲',
    recordType: 'WEIGHT_REPS',
    restSeconds: 90,
    notes: '',
    snapshot: {
      id: 'ex-1',
      name: '深蹲',
      origin: 'SYSTEM',
      status: 'ACTIVE',
      recordType: 'WEIGHT_REPS',
    },
    sets: [
      {
        id: 's-1',
        position: 0,
        status: 'COMPLETED',
        setType: 'WARMUP',
        target: { reps: 10, weight: 60, durationSeconds: null, distanceMeters: null },
        actual: { reps: 10, weight: 60, durationSeconds: null, distanceMeters: null },
        restSeconds: 60,
        startedAt: null,
        completedAt: null,
      },
      {
        id: 's-2',
        position: 1,
        status: 'COMPLETED',
        setType: 'NORMAL',
        target: { reps: 5, weight: 100, durationSeconds: null, distanceMeters: null },
        actual: { reps: 5, weight: 100, durationSeconds: null, distanceMeters: null },
        restSeconds: 90,
        startedAt: null,
        completedAt: null,
      },
      {
        id: 's-3',
        position: 2,
        status: 'COMPLETED',
        setType: 'DROP',
        target: { reps: 8, weight: 80, durationSeconds: null, distanceMeters: null },
        actual: { reps: 8, weight: 80, durationSeconds: null, distanceMeters: null },
        restSeconds: 90,
        startedAt: null,
        completedAt: null,
      },
    ],
  }
  assert.equal(exerciseVolume(baseExercise), 1140)
  assert.equal(
    exerciseVolume({
      ...baseExercise,
      sets: [baseExercise.sets[0]],
    }),
    undefined,
  )
})
