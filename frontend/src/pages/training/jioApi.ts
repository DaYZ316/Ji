import { requestJson } from '@/shared/api/client'
import type { Plan, PlanItemInput, Target, Session } from './api'
import type { PlanningQuestion } from './planningApi'

export type TaskType = 'TRAINING_PLAN' | 'WORKOUT_ADJUSTMENT'
export type TaskState =
  'NEW' | 'QUEUED' | 'GENERATING' | 'WAITING' | 'READY' | 'COMPLETED' | 'CANCELLED' | 'FAILED'
export type Adjustment = {
  workoutVersion: number
  exercises: {
    workoutExerciseId: string | null
    exerciseId: string
    recordType: PlanItemInput['recordType']
    restSeconds: number
    notes: string
    sets: { setId: string | null; target: Target }[]
  }[]
}
export type AdjustmentPreview = { before: Session; after: Session }
export type LegacyPlan = {
  legacy: true
  sourceOperationId: string
  draft: { name: string; notes: string; exercises: PlanItemInput[] }
}
export type JioTask = {
  id: string
  version: number
  type: TaskType
  title: string
  status: 'OPEN' | 'COMPLETED' | 'CANCELLED'
  displayState: TaskState
  workoutId: string | null
  planId: string | null
  parentTaskId: string | null
  savedPlanId: string | null
  artifactRevisionId: string | null
  draft: { name: string; notes: string; exercises: PlanItemInput[] } | Adjustment | null
  preview: Plan | AdjustmentPreview | null
  questions: PlanningQuestion[]
  rationale: string
  processing: boolean
  canApply: boolean
  operationId: string | null
  lastTurnOperationId: string | null
  errorCode: string | null
  updatedAt: string
}
export type TaskCard = Pick<
  JioTask,
  'id' | 'type' | 'title' | 'status' | 'displayState' | 'updatedAt'
> & { summary: string }
export type MemoryOffer = {
  id: string
  field: string
  value: string
  evidence: string
  previousValue: string | null
  decision?: boolean
}
export type Entry = {
  id: string
  kind: 'USER' | 'ASSISTANT' | 'EDIT' | 'APPLY' | 'CANCEL' | 'MEMORY' | 'ERROR'
  content:
    | string
    | {
        rationale?: string
        memories?: MemoryOffer[]
        questions?: PlanningQuestion[]
        entryId?: string
        proposalId?: string
        accepted?: boolean
      }
  createdAt: string
}
export type Artifact = {
  id: string
  revision: number
  source: 'MODEL' | 'USER' | 'MIGRATED'
  payload: Plan | AdjustmentPreview | LegacyPlan
  createdAt: string
}
export type Memory = {
  id: string
  content: string
  version: number
  sourceTaskId: string | null
  updatedAt: string
}
export type Slice<T> = { items: T[]; page: number; totalPages: number; totalElements: number }
export const taskPath = (id?: string, action?: string) =>
  '/api/v1/ai/tasks' + (id ? '/' + encodeURIComponent(id) : '') + (action ? '/' + action : '')
export const mutation = (version = 0) => ({ operationId: crypto.randomUUID(), version })
export const taskWrite = <T>(path: string, method: string, body: unknown, signal?: AbortSignal) =>
  requestJson<T>(path, { method, body: JSON.stringify(body), signal })
export function isAdjustmentPreview(value: Plan | AdjustmentPreview): value is AdjustmentPreview {
  return 'before' in value
}
