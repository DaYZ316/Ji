import { requestJson } from '@/shared/api/client'
import { fetchQuery, invalidateTags, writeQuery } from '@/shared/api/queryCache'
import type { RecordType } from '@/shared/exercises/catalog'

export type Muscle =
  | 'CHEST'
  | 'BACK'
  | 'SHOULDERS'
  | 'BICEPS'
  | 'TRICEPS'
  | 'FOREARMS'
  | 'GLUTES'
  | 'QUADRICEPS'
  | 'HAMSTRINGS'
  | 'CALVES'
  | 'CORE'
  | 'ADDUCTORS'
  | 'ABDUCTORS'
  | 'FULL_BODY'
  | 'NECK'

export type ScheduleDayType = 'TRAINING' | 'REST'

export type WeeklyScheduleDayView = {
  dayOfWeek: number
  dayType: ScheduleDayType
  planId: string | null
  planName: string | null
  planVersion: number | null
  planExerciseCount: number | null
  targetMuscles: Muscle[]
  planMissing: boolean
  label: string
  notes: string
  isToday: boolean
  completedThisWeek: boolean
  completedWorkoutId: string | null
  completedWorkoutName: string | null
}

export type VolumeZone = 'UNDER' | 'OPTIMAL' | 'HIGH'

export type MuscleVolumeSummary = {
  muscle: Muscle
  effectiveSets: number
  zone: VolumeZone
  minOptimalSets: number
  maxOptimalSets: number
}

export type MesocycleStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED'
export type MesocycleWeekPhase = 'ACCUMULATION' | 'INTENSIFICATION' | 'DELOAD'

export type MesocycleWeekView = {
  weekNumber: number
  phase: MesocycleWeekPhase
  targetRir: number
  volumeMultiplier: number
  intensityMultiplier: number
  notes: string
}

export type MesocycleView = {
  id: string
  scheduleId: string | null
  name: string
  goal: string
  status: MesocycleStatus
  durationWeeks: number
  startDate: string
  timeZone: string
  deloadFinalWeek: boolean
  currentWeekNumber: number
  currentWeek: MesocycleWeekView | null
  weeks: MesocycleWeekView[]
  notes: string
  version: number
  createdAt: string
  updatedAt: string
}

export type MesocycleInput = {
  operationId: string
  occurredAt: string
  name: string
  goal: string
  durationWeeks: number
  startDate?: string | null
  timeZone?: string
  deloadFinalWeek: boolean
  scheduleId?: string | null
  notes?: string
  weeks?: MesocycleWeekView[]
}

export type ProgressionStatus = 'PENDING' | 'APPLIED' | 'DISMISSED'
export type ProgressionAction = 'INCREASE_WEIGHT' | 'INCREASE_REPS' | 'HOLD' | 'DELOAD'

export type ProgressionItem = {
  planId: string
  planName: string
  exerciseId: string
  exerciseName: string
  action: ProgressionAction
  currentWeight: number | null
  suggestedWeight: number | null
  currentReps: number | null
  suggestedReps: number | null
  averageRpe: number | null
  reason: string
}

export type WeeklyProgressionView = {
  id: string
  weekStartDate: string
  mesocycleId: string | null
  status: ProgressionStatus
  summaryText: string
  items: ProgressionItem[]
  appliedAt: string | null
  dismissedAt: string | null
  version: number
  createdAt: string
}

export type ProgramDraftRequest = {
  goal: string
  daysPerWeek: number
  durationWeeks: number
  deloadFinalWeek: boolean
  focusMuscles?: Muscle[]
  instruction?: string
}

export type ProgramDraftExercise = {
  exerciseId: string
  name: string
  recordType: RecordType
  primaryMuscles: Muscle[]
  sets: number
  reps: number | null
  weight: number | null
  restSeconds: number
  notes: string
}

export type ProgramDraftPlan = {
  key: string
  name: string
  notes: string
  exercises: ProgramDraftExercise[]
}

export type ProgramDraftDay = {
  dayOfWeek: number
  dayType: ScheduleDayType
  planKey: string | null
  label: string
}

export type ProgramDraftResponse = {
  scheduleName: string
  notes: string
  rationale: string
  goal: string
  durationWeeks: number
  deloadFinalWeek: boolean
  plans: ProgramDraftPlan[]
  days: ProgramDraftDay[]
  weeks: MesocycleWeekView[]
}

export type WeeklyScheduleView = {
  exists: boolean
  id: string | null
  name: string
  notes: string
  version: number
  updatedAt: string | null
  timeZone: string
  weekStartDate: string
  todayDayOfWeek: number
  plannedTrainingDays: number
  completedTrainingDays: number
  totalWorkoutsThisWeek: number
  days: WeeklyScheduleDayView[]
  plannedMuscleVolumes?: MuscleVolumeSummary[]
  activeMesocycle?: MesocycleView | null
}

export type ScheduleDayInput = {
  dayOfWeek: number
  dayType: ScheduleDayType
  planId: string | null
  label: string
  notes: string
}

export type WeeklyScheduleInput = {
  operationId: string
  occurredAt: string
  version: number
  name: string
  notes: string
  days: ScheduleDayInput[]
}

export type WeeklyScheduleDraft = {
  name: string
  notes: string
  days: ScheduleDayInput[]
}

export type WeeklyPlanPreviewExercise = {
  exerciseId: string
  name: string
  recordType: RecordType
  restSeconds: number
  notes: string
  primaryMuscles: Muscle[]
  sets: {
    values: {
      reps: number | null
      weight: number | null
      durationSeconds: number | null
      distanceMeters: number | null
    } | null
    restSeconds: number | null
    setType?: string
    rpe?: number | null
  }[]
}

export type WeeklyPlanPreviewTemplate = {
  key: string
  name: string
  notes: string
  exercises: WeeklyPlanPreviewExercise[]
}

export type WeeklyPlanPreviewDay = {
  dayOfWeek: number
  dayType: ScheduleDayType
  source: 'NEW' | 'EXISTING' | 'REST'
  planKey: string | null
  existingPlanId: string | null
  planName: string | null
  exerciseCount: number
  totalSets: number
  targetMuscles: Muscle[]
  label: string
  notes: string
}

export type WeeklyPlanPreview = {
  name: string
  notes: string
  plannedTrainingDays: number
  restDays: number
  newPlanCount: number
  reusedPlanCount: number
  newPlans: WeeklyPlanPreviewTemplate[]
  days: WeeklyPlanPreviewDay[]
  weeklyMuscleSets: { muscle: Muscle; primarySets: number; secondarySets: number }[]
}

export type TodaySchedule = {
  scheduleName: string
  todayDayOfWeek: number
  dayType: ScheduleDayType
  dayLabel: string
  dayNotes: string
  completedToday: boolean
  planMissing: boolean
  plannedTrainingDays: number
  completedTrainingDays: number
  nextTrainingDayOfWeek: number | null
  nextTrainingPlanName: string | null
}

export const SCHEDULE_UPDATED_EVENT = 'ji:schedule-updated'

export const DAY_OF_WEEK_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type DayOfWeekKey = (typeof DAY_OF_WEEK_KEYS)[number]

export function dayOfWeekKey(dayOfWeek: number): DayOfWeekKey {
  return DAY_OF_WEEK_KEYS[Math.min(6, Math.max(0, dayOfWeek - 1))]
}

export function currentScheduleTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function weeklySchedulePath(timeZone = currentScheduleTimeZone()) {
  return '/api/v1/training-schedule?' + new URLSearchParams({ timeZone }).toString()
}

export function fetchWeeklySchedule(timeZone = currentScheduleTimeZone(), signal?: AbortSignal) {
  return requestJson<WeeklyScheduleView>(weeklySchedulePath(timeZone), { signal })
}

export async function saveWeeklySchedule(input: WeeklyScheduleInput, signal?: AbortSignal) {
  const saved = await requestJson<WeeklyScheduleView>('/api/v1/training-schedule', {
    method: 'PUT',
    body: JSON.stringify(input),
    signal,
  })
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
  return saved
}

export async function deleteWeeklySchedule(
  input: { operationId: string; occurredAt: string; version: number },
  signal?: AbortSignal,
) {
  await requestJson<void>('/api/v1/training-schedule', {
    method: 'DELETE',
    body: JSON.stringify(input),
    signal,
  })
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
}

export function dispatchWeeklyScheduleUpdated() {
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SCHEDULE_UPDATED_EVENT))
  }
}

export function createScheduleDraft(schedule?: WeeklyScheduleView): WeeklyScheduleDraft {
  const daysByDow = new Map(schedule?.days.map((day) => [day.dayOfWeek, day]) ?? [])
  const days: ScheduleDayInput[] = Array.from({ length: 7 }, (_, index) => {
    const dayOfWeek = index + 1
    const existing = daysByDow.get(dayOfWeek)
    return {
      dayOfWeek,
      dayType: existing?.dayType ?? 'REST',
      planId: existing?.dayType === 'TRAINING' ? existing.planId : null,
      label: existing?.label ?? '',
      notes: existing?.notes ?? '',
    }
  })
  return {
    name: schedule?.exists ? schedule.name : '',
    notes: schedule?.exists ? schedule.notes : '',
    days,
  }
}

export function swapScheduleDays(
  days: readonly ScheduleDayInput[],
  fromDow: number,
  toDow: number,
): ScheduleDayInput[] {
  if (fromDow === toDow) return [...days]
  const from = days.find((day) => day.dayOfWeek === fromDow)
  const to = days.find((day) => day.dayOfWeek === toDow)
  if (!from || !to) return [...days]
  return days.map((day) => {
    if (day.dayOfWeek === fromDow) {
      return { ...to, dayOfWeek: fromDow }
    }
    if (day.dayOfWeek === toDow) {
      return { ...from, dayOfWeek: toDow }
    }
    return day
  })
}

export function validateScheduleDraft(draft: WeeklyScheduleDraft):
  | { ok: true }
  | {
      ok: false
      reason: 'NAME_REQUIRED' | 'NO_TRAINING_DAY' | 'MISSING_PLAN'
      dayOfWeek?: number
    } {
  if (!draft.name.trim()) {
    return { ok: false, reason: 'NAME_REQUIRED' }
  }
  const trainingDays = draft.days.filter((day) => day.dayType === 'TRAINING')
  if (trainingDays.length === 0) {
    return { ok: false, reason: 'NO_TRAINING_DAY' }
  }
  const missingPlanDay = trainingDays.find((day) => !day.planId)
  if (missingPlanDay) {
    return { ok: false, reason: 'MISSING_PLAN', dayOfWeek: missingPlanDay.dayOfWeek }
  }
  return { ok: true }
}

export function buildPlanLinkedDaysMap(
  schedule?: WeeklyScheduleView | null,
): Map<string, number[]> {
  const map = new Map<string, number[]>()
  if (!schedule?.exists) return map
  for (const day of schedule.days) {
    if (day.dayType === 'TRAINING' && day.planId) {
      const list = map.get(day.planId) ?? []
      list.push(day.dayOfWeek)
      map.set(day.planId, list)
    }
  }
  return map
}

export function isWeeklyPlanPreview(value: unknown): value is WeeklyPlanPreview {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    typeof record.name === 'string' &&
    Array.isArray(record.days) &&
    Array.isArray(record.newPlans) &&
    typeof record.plannedTrainingDays === 'number'
  )
}

export type WeeklyPlanSetTargetInput = {
  values: {
    reps: number | null
    weight: number | null
    durationSeconds: number | null
    distanceMeters: number | null
  }
  restSeconds: number | null
  setType?: string
  rpe?: number | null
}

export type WeeklyPlanExerciseDraftInput = {
  exerciseId: string
  recordType: RecordType
  restSeconds: number
  notes: string
  sets: WeeklyPlanSetTargetInput[]
}

export type WeeklyNewPlanDraft = {
  key: string
  draft: {
    name: string
    notes: string
    exercises: WeeklyPlanExerciseDraftInput[]
  }
}

export type WeeklyDayDraft = {
  dayOfWeek: number
  dayType: ScheduleDayType
  planKey: string | null
  existingPlanId: string | null
  label: string
  notes: string
}

export type WeeklyPlanApplyInput = {
  operationId: string
  occurredAt: string
  draft: {
    scheduleVersion: number
    name: string
    notes: string
    newPlans: WeeklyNewPlanDraft[]
    days: WeeklyDayDraft[]
  }
}

export type WeeklyPlanApplyResult = {
  id: string
  schedule: WeeklyScheduleView
  createdPlans: { id: string; name: string; version: number }[]
}

export async function applyWeeklyPlan(input: WeeklyPlanApplyInput, signal?: AbortSignal) {
  const applied = await requestJson<WeeklyPlanApplyResult>(
    '/api/v1/training-schedule/apply-weekly-plan',
    {
      method: 'POST',
      body: JSON.stringify(input),
      signal,
    },
  )
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
  return applied
}

export function fetchActiveMesocycle(timeZone = currentScheduleTimeZone(), signal?: AbortSignal) {
  const params = new URLSearchParams({ timeZone })
  const path = '/api/v1/training-mesocycles/active?' + params.toString()
  return fetchQuery(
    path,
    (nextSignal) => requestJson<MesocycleView | null>(path, { signal: nextSignal }),
    {
      staleMs: 60_000,
      tags: ['training:schedule'],
      signal,
    },
  )
}

export async function createMesocycle(input: MesocycleInput, signal?: AbortSignal) {
  const created = await requestJson<MesocycleView>('/api/v1/training-mesocycles', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  })
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
  return created
}

export async function archiveMesocycle(
  id: string,
  input: { operationId: string; occurredAt: string; version: number },
  signal?: AbortSignal,
) {
  await requestJson<void>('/api/v1/training-mesocycles/' + encodeURIComponent(id) + '/archive', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  })
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
}

export function fetchLatestProgression(timeZone = currentScheduleTimeZone(), signal?: AbortSignal) {
  const params = new URLSearchParams({ timeZone })
  const path = '/api/v1/training-progressions/latest?' + params.toString()
  return fetchQuery(
    path,
    (nextSignal) => requestJson<WeeklyProgressionView | null>(path, { signal: nextSignal }),
    {
      staleMs: 300_000,
      tags: ['training:schedule', 'training:plans', 'training:brief'],
      signal,
    },
  )
}

export async function applyProgression(
  id: string,
  input: { operationId: string; occurredAt: string; version: number },
  signal?: AbortSignal,
) {
  const updated = await requestJson<WeeklyProgressionView>(
    '/api/v1/training-progressions/' + encodeURIComponent(id) + '/apply',
    { method: 'POST', body: JSON.stringify(input), signal },
  )
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
  const key =
    '/api/v1/training-progressions/latest?' +
    new URLSearchParams({ timeZone: currentScheduleTimeZone() }).toString()
  writeQuery(key, updated, {
    staleMs: 300_000,
    tags: ['training:schedule', 'training:plans', 'training:brief'],
  })
  return updated
}

export async function dismissProgression(
  id: string,
  input: { operationId: string; occurredAt: string; version: number },
  signal?: AbortSignal,
) {
  const updated = await requestJson<WeeklyProgressionView>(
    '/api/v1/training-progressions/' + encodeURIComponent(id) + '/dismiss',
    { method: 'POST', body: JSON.stringify(input), signal },
  )
  invalidateTags(['training:schedule', 'training:plans', 'training:brief'])
  const key =
    '/api/v1/training-progressions/latest?' +
    new URLSearchParams({ timeZone: currentScheduleTimeZone() }).toString()
  writeQuery(key, updated, {
    staleMs: 300_000,
    tags: ['training:schedule', 'training:plans', 'training:brief'],
  })
  return updated
}

export function requestAiProgramDraft(input: ProgramDraftRequest, signal?: AbortSignal) {
  return requestJson<ProgramDraftResponse>('/api/v1/ai/inline/program-draft', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  })
}

export function computeProgramMuscleVolumes(
  plans: readonly ProgramDraftPlan[],
  days: readonly ProgramDraftDay[],
): MuscleVolumeSummary[] {
  const planByKey = new Map(plans.map((p) => [p.key, p]))
  const counts = new Map<Muscle, number>()
  for (const day of days) {
    if (day.dayType !== 'TRAINING' || !day.planKey) continue
    const plan = planByKey.get(day.planKey)
    if (!plan) continue
    for (const ex of plan.exercises) {
      for (const muscle of ex.primaryMuscles) {
        counts.set(muscle, (counts.get(muscle) ?? 0) + Math.max(0, ex.sets))
      }
    }
  }
  return [...counts.entries()]
    .map(([muscle, effectiveSets]): MuscleVolumeSummary => {
      const zone: VolumeZone =
        effectiveSets < 10 ? 'UNDER' : effectiveSets > 20 ? 'HIGH' : 'OPTIMAL'
      return {
        muscle,
        effectiveSets,
        zone,
        minOptimalSets: 10,
        maxOptimalSets: 20,
      }
    })
    .sort((a, b) => b.effectiveSets - a.effectiveSets || a.muscle.localeCompare(b.muscle))
}
