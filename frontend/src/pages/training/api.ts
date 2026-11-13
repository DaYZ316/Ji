import { requestJson } from '@/shared/api/client'
import type { ExerciseSnapshot, RecordType } from '@/shared/exercises/catalog'

export type Values = {
  reps: number | null
  weight: number | null
  durationSeconds: number | null
  distanceMeters: number | null
}
export type Target = { values: Values; restSeconds: number | null }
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
export type WorkoutStatus = 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'ENDED_EARLY' | 'ABANDONED'
export type SetStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'SKIPPED' | 'UNFINISHED'
export type WorkoutSet = {
  id: string
  position: number
  status: SetStatus
  target: Values
  actual: Values
  restSeconds: number
  startedAt: string | null
  completedAt: string | null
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
export type Session = {
  id: string
  planId: string | null
  name: string
  notes: string
  status: WorkoutStatus
  version: number
  startedAt: string
  endedAt: string | null
  serverNow: string
  exercises: WorkoutItem[]
  rests: Rest[]
  pauses: Pause[]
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
  setId?: string
  exerciseId?: string
  values?: Values
  exercise?: PlanItemInput
  target?: Target
  notes?: string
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
export const planPath = (id?: string) =>
  '/api/v1/training-plans' + (id ? '/' + encodeURIComponent(id) : '')
export const workoutPath = (id?: string) =>
  '/api/v1/workouts' + (id ? '/' + encodeURIComponent(id) : '')
export const write = <T>(path: string, method: string, body: unknown, signal: AbortSignal) =>
  requestJson<T>(path, { method, body: JSON.stringify(body), signal })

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
