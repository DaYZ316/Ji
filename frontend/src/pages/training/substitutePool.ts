import type { ExerciseSnapshot } from '@/shared/exercises/catalog'
import type { WorkoutSubstituteOption } from './api'

export const SUBSTITUTE_PAGE_SIZE = 3
export const SUBSTITUTE_ALL_EQUIPMENT = 'ALL'

export const EQUIPMENT_FILTER_ORDER = [
  'DUMBBELL',
  'CABLE',
  'MACHINE',
  'BARBELL',
  'SMITH',
  'BODYWEIGHT',
  'KETTLEBELL',
  'BAND',
  'EZ_BAR',
  'PULL_UP_BAR',
  'BENCH',
  'PARALLETTES',
  'RINGS',
  'SUSPENSION',
  'PLATE',
  'TRAP_BAR',
  'LANDMINE',
  'MEDICINE_BALL',
  'STABILITY_BALL',
  'BOX',
  'ROPE',
  'CARDIO_MACHINE',
  'AB_WHEEL',
  'FOAM_ROLLER',
  'OTHER',
] as const

const EQUIPMENT_ORDER_INDEX = new Map<string, number>(
  EQUIPMENT_FILTER_ORDER.map((code, index) => [code, index]),
)

export function getAvailableEquipmentFilters(options: WorkoutSubstituteOption[]): string[] {
  const seen = new Set<string>()
  for (const option of options) {
    for (const eq of option.equipment) {
      if (eq && eq !== 'UNKNOWN') {
        seen.add(eq)
      }
    }
  }
  return Array.from(seen).sort((left, right) => {
    const leftIdx = EQUIPMENT_ORDER_INDEX.get(left) ?? Number.MAX_SAFE_INTEGER
    const rightIdx = EQUIPMENT_ORDER_INDEX.get(right) ?? Number.MAX_SAFE_INTEGER
    if (leftIdx !== rightIdx) {
      return leftIdx - rightIdx
    }
    return left.localeCompare(right)
  })
}

function nonBodyweightSet(equipment: string[] | undefined): Set<string> {
  const set = new Set<string>()
  if (!equipment) return set
  for (const eq of equipment) {
    if (eq && eq !== 'BODYWEIGHT' && eq !== 'UNKNOWN') {
      set.add(eq)
    }
  }
  return set
}

function hasDifferentEquipment(option: WorkoutSubstituteOption, currentGear: Set<string>): boolean {
  if (currentGear.size === 0) return false
  if (option.equipment.length === 0) return true
  return option.equipment.every(
    (eq) => eq === 'BODYWEIGHT' || eq === 'UNKNOWN' || !currentGear.has(eq),
  )
}

function primaryEquipment(option: WorkoutSubstituteOption): string {
  for (const eq of option.equipment) {
    if (eq && eq !== 'BODYWEIGHT' && eq !== 'UNKNOWN') {
      return eq
    }
  }
  return option.equipment[0] ?? 'BODYWEIGHT'
}

export function orderSubstitutesForFilter(
  options: WorkoutSubstituteOption[],
  currentEquipment: string[] | undefined,
  selectedEquipment: string,
): WorkoutSubstituteOption[] {
  if (selectedEquipment !== SUBSTITUTE_ALL_EQUIPMENT) {
    return options.filter((option) => option.equipment.includes(selectedEquipment))
  }
  const currentGear = nonBodyweightSet(currentEquipment)
  if (currentGear.size === 0) {
    return options
  }
  const differentGear: WorkoutSubstituteOption[] = []
  const sameGear: WorkoutSubstituteOption[] = []
  for (const option of options) {
    if (hasDifferentEquipment(option, currentGear)) {
      differentGear.push(option)
    } else {
      sameGear.push(option)
    }
  }
  const diverseHead: WorkoutSubstituteOption[] = []
  const headIds = new Set<string>()
  const usedPrimary = new Set<string>()
  for (const option of differentGear) {
    if (diverseHead.length >= SUBSTITUTE_PAGE_SIZE) break
    const primary = primaryEquipment(option)
    if (!usedPrimary.has(primary)) {
      usedPrimary.add(primary)
      diverseHead.push(option)
      headIds.add(option.exerciseId)
    }
  }
  const tail = differentGear.filter((option) => !headIds.has(option.exerciseId))
  return [...diverseHead, ...tail, ...sameGear]
}

export function getSubstituteBatch(
  ordered: WorkoutSubstituteOption[],
  batchIndex: number,
  pageSize = SUBSTITUTE_PAGE_SIZE,
): {
  items: WorkoutSubstituteOption[]
  pageIndex: number
  totalPages: number
  canShuffle: boolean
} {
  if (ordered.length === 0 || pageSize <= 0) {
    return { items: [], pageIndex: 0, totalPages: 0, canShuffle: false }
  }
  const totalPages = Math.ceil(ordered.length / pageSize)
  const pageIndex = ((batchIndex % totalPages) + totalPages) % totalPages
  const start = pageIndex * pageSize
  return {
    items: ordered.slice(start, start + pageSize),
    pageIndex,
    totalPages,
    canShuffle: totalPages > 1,
  }
}

export function toOptimisticSnapshot(option: WorkoutSubstituteOption): ExerciseSnapshot {
  return {
    id: option.exerciseId,
    name: option.name,
    origin: option.origin,
    status: 'ACTIVE',
    primaryMuscles: option.primaryMuscles,
    equipment: option.equipment,
    category: option.category,
    recordType: option.recordType,
  }
}
