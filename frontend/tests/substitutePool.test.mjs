import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getAvailableEquipmentFilters,
  getSubstituteBatch,
  orderSubstitutesForFilter,
  SUBSTITUTE_ALL_EQUIPMENT,
  toOptimisticSnapshot,
} from '../src/pages/training/substitutePool.ts'

function makeOption(exerciseId, equipment, overrides = {}) {
  return {
    exerciseId,
    name: `动作-${exerciseId}`,
    origin: 'SYSTEM',
    recordType: 'WEIGHT_REPS',
    primaryMuscles: ['CHEST'],
    equipment,
    category: 'STRENGTH',
    suggestedWeight: null,
    suggestedReps: 10,
    hasHistory: false,
    reason: '同模式 · 平替',
    ...overrides,
  }
}

test('getAvailableEquipmentFilters returns present equipment in stable priority order without UNKNOWN', () => {
  const options = [
    makeOption('1', ['MACHINE']),
    makeOption('2', ['UNKNOWN', 'DUMBBELL']),
    makeOption('3', ['BODYWEIGHT', 'DUMBBELL']),
    makeOption('4', ['CABLE']),
  ]

  assert.deepEqual(getAvailableEquipmentFilters(options), [
    'DUMBBELL',
    'CABLE',
    'MACHINE',
    'BODYWEIGHT',
  ])
})

test('orderSubstitutesForFilter prioritizes diverse different equipment in ALL mode and filters cleanly otherwise', () => {
  const options = [
    makeOption('bb-1', ['BARBELL']),
    makeOption('db-1', ['DUMBBELL']),
    makeOption('db-2', ['DUMBBELL']),
    makeOption('cable-1', ['CABLE']),
    makeOption('machine-1', ['MACHINE']),
    makeOption('bw-1', ['BODYWEIGHT']),
  ]

  const allOrdered = orderSubstitutesForFilter(options, ['BARBELL'], SUBSTITUTE_ALL_EQUIPMENT)
  assert.deepEqual(
    allOrdered.slice(0, 3).map((item) => item.exerciseId),
    ['db-1', 'cable-1', 'machine-1'],
  )
  assert.equal(allOrdered.at(-1)?.exerciseId, 'bb-1')

  const dbOnly = orderSubstitutesForFilter(options, ['BARBELL'], 'DUMBBELL')
  assert.deepEqual(
    dbOnly.map((item) => item.exerciseId),
    ['db-1', 'db-2'],
  )
})

test('getSubstituteBatch wraps pages cleanly for shuffle and disables shuffle for single page', () => {
  const items = ['1', '2', '3', '4', '5'].map((id) => makeOption(id, ['DUMBBELL']))

  const first = getSubstituteBatch(items, 0)
  assert.equal(first.pageIndex, 0)
  assert.equal(first.totalPages, 2)
  assert.equal(first.canShuffle, true)
  assert.deepEqual(
    first.items.map((item) => item.exerciseId),
    ['1', '2', '3'],
  )

  const second = getSubstituteBatch(items, 1)
  assert.equal(second.pageIndex, 1)
  assert.deepEqual(
    second.items.map((item) => item.exerciseId),
    ['4', '5'],
  )

  const wrapped = getSubstituteBatch(items, 2)
  assert.equal(wrapped.pageIndex, 0)
  assert.deepEqual(
    wrapped.items.map((item) => item.exerciseId),
    ['1', '2', '3'],
  )

  const singlePage = getSubstituteBatch(items.slice(0, 3), 0)
  assert.equal(singlePage.totalPages, 1)
  assert.equal(singlePage.canShuffle, false)
})

test('toOptimisticSnapshot preserves essential exercise metadata for WorkoutCommandQueue projection', () => {
  const opt = makeOption('ex-99', ['CABLE'], {
    name: '绳索夹胸',
    origin: 'CUSTOM',
    recordType: 'WEIGHT_REPS',
    primaryMuscles: ['CHEST'],
    category: 'STRENGTH',
  })

  assert.deepEqual(toOptimisticSnapshot(opt), {
    id: 'ex-99',
    name: '绳索夹胸',
    origin: 'CUSTOM',
    status: 'ACTIVE',
    primaryMuscles: ['CHEST'],
    equipment: ['CABLE'],
    category: 'STRENGTH',
    recordType: 'WEIGHT_REPS',
  })
})
