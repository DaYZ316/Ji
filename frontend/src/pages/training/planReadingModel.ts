import type { Credit } from '@/shared/exercises/api'
import type { Locale } from '@/shared/i18n/locale'
import type { Plan, PlanItem } from './api'
import { exerciseLines } from './exerciseName'
import { valueFields } from './values'

export type MuscleSummary = {
  code: string
  sets: number
}

export type PlanReadingSummary = {
  exerciseCount: number
  totalSets: number
  warmupSets: number
  workingSets: number
  restSeconds: number
  hasEmptyTarget: boolean
  muscles: MuscleSummary[]
  equipment: string[]
}

export type TutorialParts = {
  mediaCount: number
  stepCount: number
  hasNotes: boolean
  hasAny: boolean
}

export type ExerciseCreditsSummary = {
  items: { key: string; credit: Credit }[]
  hint: string
}

export function padded(value: number) {
  return String(value).padStart(2, '0')
}

export function dedupeLabels(values: readonly string[] | undefined): string[] {
  if (!values?.length) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of values) {
    const code = raw.trim()
    if (!code || code === 'UNKNOWN' || seen.has(code)) continue
    seen.add(code)
    result.push(code)
  }
  return result
}

export function isPlanLastSet(plan: Plan, exerciseIndex: number, setIndex: number) {
  const exercise = plan.exercises[exerciseIndex]
  if (!exercise) return false
  return exerciseIndex === plan.exercises.length - 1 && setIndex === exercise.sets.length - 1
}

export function summarizePlanReading(plan: Plan): PlanReadingSummary {
  let totalSets = 0
  let warmupSets = 0
  let hasEmptyTarget = false
  const rests: number[] = []
  const muscleCounts = new Map<string, number>()
  const equipmentSeen = new Set<string>()
  const equipment: string[] = []

  for (const exercise of plan.exercises) {
    const fields = valueFields(exercise.recordType)
    const setCount = exercise.sets.length
    totalSets += setCount

    for (const set of exercise.sets) {
      if (set.setType === 'WARMUP') warmupSets += 1
      if (!hasEmptyTarget && fields.some((field) => set.values[field] === null)) {
        hasEmptyTarget = true
      }
      rests.push(set.restSeconds ?? exercise.restSeconds)
    }

    for (const muscle of dedupeLabels(exercise.snapshot.primaryMuscles)) {
      muscleCounts.set(muscle, (muscleCounts.get(muscle) ?? 0) + setCount)
    }

    for (const item of dedupeLabels(exercise.snapshot.equipment)) {
      if (!equipmentSeen.has(item)) {
        equipmentSeen.add(item)
        equipment.push(item)
      }
    }
  }

  const restSeconds = rests.slice(0, -1).reduce((sum, seconds) => sum + seconds, 0)
  const muscles = [...muscleCounts.entries()]
    .map(([code, sets]) => ({ code, sets }))
    .sort((a, b) => b.sets - a.sets)

  return {
    exerciseCount: plan.exercises.length,
    totalSets,
    warmupSets,
    workingSets: totalSets - warmupSets,
    restSeconds,
    hasEmptyTarget,
    muscles,
    equipment,
  }
}

export function countTutorialParts(
  exercise: Pick<PlanItem, 'snapshot'>,
  locale: Locale,
): TutorialParts {
  const mediaCount = exercise.snapshot.media?.length ?? 0
  const stepCount = exerciseLines(exercise, 'instructions', locale).length
  const hasNotes =
    exerciseLines(exercise, 'tips', locale).length > 0 ||
    exerciseLines(exercise, 'mistakes', locale).length > 0
  return {
    mediaCount,
    stepCount,
    hasNotes,
    hasAny: mediaCount > 0 || stepCount > 0 || hasNotes,
  }
}

export function collectExerciseCredits(exercise: PlanItem): ExerciseCreditsSummary {
  const snapshot = exercise.snapshot
  const groups = new Map<string, Credit>()
  for (const credit of [
    snapshot.credit,
    snapshot.sourceCredit,
    ...(snapshot.media ?? []).map((image) => image.credit),
  ]) {
    if (
      credit &&
      [credit.sourceName, credit.author, credit.license, credit.changes].some((value) =>
        value.trim(),
      )
    ) {
      groups.set(JSON.stringify(credit), credit)
    }
  }
  const items = [...groups].map(([key, credit]) => ({ key, credit }))
  const hint = [
    ...new Set([
      ...items.map(({ credit }) => credit.sourceName.split(' / ')[0].trim()),
      ...items.map(({ credit }) => credit.license.trim()),
    ]),
  ]
    .filter(Boolean)
    .join(' · ')
  return { items, hint }
}
