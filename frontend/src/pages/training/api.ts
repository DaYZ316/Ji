import { requestJson } from '@/shared/api/client'
import { invalidateTags } from '@/shared/api/queryCache'
import type { ExerciseSnapshot, RecordType } from '@/shared/exercises/catalog'
import {
  workoutPath,
  type WorkoutSummary,
  type WorkoutStatus,
} from '@/shared/training/currentWorkout'

export { workoutPath }

export type SetType = 'NORMAL' | 'WARMUP' | 'DROP' | 'FAILURE'
export type RecordKind = 'MAX_WEIGHT' | 'MAX_E1RM' | 'MAX_SET_VOLUME'

export type Values = {
  reps: number | null
  weight: number | null
  durationSeconds: number | null
  distanceMeters: number | null
}
export type Target = {
  values: Values
  restSeconds: number | null
  setType?: SetType
  rpe?: number | null
}
export type PlanItemInput = {
  exerciseId: string
  recordType: RecordType
  restSeconds: number
  notes: string
  sets: Target[]
}
export type PlanItem = PlanItemInput & { id: string; name: string; snapshot: ExerciseSnapshot }
export type Plan = {
  id: string
  name: string
  notes: string
  version: number
  updatedAt: string
  exercises: PlanItem[]
}
export type PlanSummary = Omit<Plan, 'exercises'> & { exerciseCount: number }
export type SetStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'SKIPPED' | 'UNFINISHED'
export type PreviousSet = {
  values: Values
  rpe: number | null
  completedAt: string
}
export type WorkoutSet = {
  id: string
  position: number
  status: SetStatus
  target: Values
  actual: Values
  restSeconds: number
  startedAt: string | null
  completedAt: string | null
  setType?: SetType
  rpe?: number | null
  previous?: PreviousSet | null
}
export type WorkoutItem = Omit<PlanItem, 'sets'> & { sets: WorkoutSet[] }
export type Rest = {
  id: string
  afterSetId: string
  beforeSetId: string | null
  targetSeconds: number
  startedAt: string
  endedAt: string | null
  actualSeconds: number | null
}
export type Pause = { id: string; startedAt: string; endedAt: string | null }
export type Session = WorkoutSummary & {
  planId: string | null
  notes: string
  version: number
  startedAt: string
  endedAt: string | null
  serverNow: string
  exercises: WorkoutItem[]
  rests: Rest[]
  pauses: Pause[]
  quickLogged?: boolean
  completedSets?: number
  totalSets?: number
}
export type History = {
  items: {
    id: string
    name: string
    status: WorkoutStatus
    startedAt: string
    endedAt: string | null
    completedSets: number
    totalSets: number
    quickLogged?: boolean
  }[]
  page: number
  totalPages: number
  totalElements: number
}
export type CalendarDay = {
  date: string
  recordCount: number
  completed: number
  endedEarly: number
  abandoned: number
  completedSets: number
}
export type HistoryCalendar = { month: string; timeZone: string; days: CalendarDay[] }
export type PersonalRecord = {
  exerciseId: string
  exerciseName: string
  kind: RecordKind
  previousValue: number | null
  newValue: number
  setId: string
}
export type MuscleSetCount = {
  muscle: string
  primarySets: number
  secondarySets: number
}
export type WorkoutReport = {
  workoutId: string
  status: WorkoutStatus
  startedAt: string
  endedAt: string | null
  totalSeconds: number
  activeSeconds: number
  completedSets: number
  effectiveSets: number
  skippedSets: number
  unfinishedSets: number
  totalVolumeKg: number
  prs: PersonalRecord[]
  muscleSets: MuscleSetCount[]
  quickLogged?: boolean
}
export type MuscleDistribution = {
  days: number
  totalEffectiveSets: number
  workoutCount: number
  muscles: MuscleSetCount[]
}
export type SubstituteOption = {
  exerciseId: string
  name: string
  recordType: RecordType
  suggestedWeight: number | null
  suggestedReps: number | null
  reason: string
  snapshot: ExerciseSnapshot
}
export type SubstituteResponse = {
  options: SubstituteOption[]
}
export type WorkoutSubstituteOption = {
  exerciseId: string
  name: string
  origin: 'SYSTEM' | 'CUSTOM'
  recordType: RecordType
  primaryMuscles: string[]
  equipment: string[]
  category: string
  suggestedWeight: number | null
  suggestedReps: number | null
  hasHistory: boolean
  reason: string
}
export type WorkoutSubstitutesResponse = {
  exercises: Record<string, WorkoutSubstituteOption[]>
}
export type ExerciseSubstitutesResponse = {
  workoutExerciseId: string
  options: WorkoutSubstituteOption[]
}
export type SetAdjustmentSuggestion = {
  applicable: boolean
  suggestedWeight: number | null
  suggestedReps: number | null
  suggestedRestSeconds: number | null
  reason: string
}
export type Stamp = { operationId: string; occurredAt: string; version: number }
export type Command = Stamp & {
  action:
    | 'START_SET'
    | 'COMPLETE_SET'
    | 'SKIP_SET'
    | 'SKIP_EXERCISE'
    | 'ADD_EXERCISE'
    | 'ADD_SET'
    | 'REMOVE_SET'
    | 'REMOVE_EXERCISE'
    | 'PAUSE'
    | 'RESUME'
    | 'FINISH'
    | 'END_EARLY'
    | 'ABANDON'
    | 'NOTES'
    | 'SET_TYPE'
    | 'SET_RPE'
    | 'ADJUST_REMAINING_SETS'
    | 'REPLACE_EXERCISE'
  setId?: string
  exerciseId?: string
  values?: Values
  exercise?: PlanItemInput
  target?: Target
  notes?: string
  setType?: SetType
  rpe?: number | null
}
export const emptyValues = (): Values => ({
  reps: null,
  weight: null,
  durationSeconds: null,
  distanceMeters: null,
})
export const defaultTarget = (): Target => ({ values: emptyValues(), restSeconds: null })
export const stamp = (version = 0, now = Date.now()): Stamp => ({
  operationId: crypto.randomUUID(),
  occurredAt: new Date(now).toISOString(),
  version,
})
const WORKOUT_INVALIDATE_TAGS = [
  'training:workouts',
  'training:history',
  'training:brief',
  'training:schedule',
  'nutrition:daily',
  'home:nutrition',
  'progress:training',
  'exercises:stats',
] as const

export const planPath = (id?: string) =>
  '/api/v1/training-plans' + (id ? '/' + encodeURIComponent(id) : '')
export const write = async <T>(
  path: string,
  method: string,
  body: unknown,
  signal?: AbortSignal,
) => {
  const result = await requestJson<T>(path, { method, body: JSON.stringify(body), signal })
  if (path.startsWith('/api/v1/training-plans')) {
    invalidateTags(['training:plans', 'training:brief', 'training:schedule'])
  } else if (path.startsWith('/api/v1/workouts')) {
    invalidateTags(WORKOUT_INVALIDATE_TAGS)
  }
  return result
}

export function fetchWorkoutSession(id: string, signal?: AbortSignal) {
  return requestJson<Session>('/api/v1/workouts/' + encodeURIComponent(id), { signal })
}

export async function sendWorkoutCommand(id: string, command: Command, signal?: AbortSignal) {
  const result = await requestJson<Session>(
    '/api/v1/workouts/' + encodeURIComponent(id) + '/commands',
    {
      method: 'POST',
      body: JSON.stringify(command),
      signal,
    },
  )
  invalidateTags(WORKOUT_INVALIDATE_TAGS)
  return result
}

export async function sendWorkoutCommandBatch(
  id: string,
  commands: readonly Command[],
  signal?: AbortSignal,
) {
  const result = await requestJson<Session>(
    '/api/v1/workouts/' + encodeURIComponent(id) + '/commands/batch',
    {
      method: 'POST',
      body: JSON.stringify({ commands }),
      signal,
    },
  )
  invalidateTags(WORKOUT_INVALIDATE_TAGS)
  return result
}

export type SetCorrectionInput = {
  setId: string
  values?: Values
  setType?: SetType
  rpe?: number | null
}

export type RecordCorrectionInput = Stamp & {
  notes?: string
  sets?: SetCorrectionInput[]
  date?: string
  timeZone?: string
}

export type QuickLogWorkoutInput = {
  operationId: string
  occurredAt: string
  planId: string
  planVersion: number
  date: string
  timeZone: string
}

export type UpdateWorkoutDateInput = Stamp & {
  date: string
  timeZone: string
}

export function quickLogWorkout(input: QuickLogWorkoutInput, signal?: AbortSignal) {
  return write<Session>(workoutPath() + '/quick-log', 'POST', input, signal)
}

export function updateWorkoutDate(id: string, input: UpdateWorkoutDateInput, signal?: AbortSignal) {
  return write<Session>(workoutPath(id) + '/date', 'PATCH', input, signal)
}

export function correctWorkoutRecord(
  id: string,
  input: RecordCorrectionInput,
  signal?: AbortSignal,
) {
  return write<Session>(
    '/api/v1/workouts/' + encodeURIComponent(id) + '/record',
    'PATCH',
    input,
    signal,
  )
}

export function fetchWorkoutSummary(id: string, signal?: AbortSignal) {
  return requestJson<WorkoutReport>('/api/v1/workouts/' + encodeURIComponent(id) + '/summary', {
    signal,
  })
}

export function fetchMuscleStats(days: 7 | 30, timeZone: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ days: String(days), timeZone })
  return requestJson<MuscleDistribution>('/api/v1/workouts/stats/muscles?' + params.toString(), {
    signal,
  })
}

export function fetchExerciseSubstitutes(
  input: { workoutId: string; workoutExerciseId: string; reason?: string },
  signal?: AbortSignal,
) {
  return requestJson<SubstituteResponse>('/api/v1/ai/inline/exercise-substitutes', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
    timeoutMs: 15000,
  })
}

export function fetchWorkoutSubstitutes(workoutId: string, signal?: AbortSignal) {
  return requestJson<WorkoutSubstitutesResponse>(
    `/api/v1/workouts/${encodeURIComponent(workoutId)}/substitutes`,
    { signal },
  )
}

export function fetchWorkoutExerciseSubstitutes(
  workoutId: string,
  workoutExerciseId: string,
  signal?: AbortSignal,
) {
  return requestJson<ExerciseSubstitutesResponse>(
    `/api/v1/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(workoutExerciseId)}/substitutes`,
    { signal },
  )
}

export function fetchSetAdjustment(
  input: { workoutId: string; workoutExerciseId: string; completedSetId: string },
  signal?: AbortSignal,
) {
  return requestJson<SetAdjustmentSuggestion>('/api/v1/ai/inline/set-adjustment', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
    timeoutMs: 12000,
  })
}

export function planBody(
  plan: Pick<Plan, 'name' | 'notes' | 'exercises' | 'version'>,
  operation = stamp(plan.version),
) {
  return {
    ...operation,
    name: plan.name.trim(),
    notes: plan.notes,
    exercises: plan.exercises.map(({ exerciseId, recordType, restSeconds, notes, sets }) => ({
      exerciseId,
      recordType,
      restSeconds,
      notes,
      sets,
    })),
  }
}
