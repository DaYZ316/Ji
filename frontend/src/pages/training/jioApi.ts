import { requestJson } from '@/shared/api/client'
import type { Plan, PlanItemInput, Target, Session } from './api'
import type { PlanningQuestion } from './planningApi'
import type { AgentTrust } from '@/shared/jio/AgentTrustSelect'
import type { Reasoning } from '@/shared/jio/replyMessages'
import type { TrainingAdvice } from './JioAdvice'
export function readResearchAdvice(result: unknown): TrainingAdvice | undefined {
  if (!result || typeof result !== 'object' || !('data' in result)) return undefined
  const data = result.data
  if (!data || typeof data !== 'object' || !('claims' in data) || !Array.isArray(data.claims))
    return undefined
  return data as TrainingAdvice
}

export type TaskType = 'TRAINING_PLAN' | 'WORKOUT_ADJUSTMENT' | 'AGENT'
export type TaskState =
  | 'ANSWERED'
  | 'NEW'
  | 'QUEUED'
  | 'GENERATING'
  | 'WAITING'
  | 'READY'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'
  | 'STOPPED'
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
  errorMessage?: string | null
  updatedAt: string
  trustLevel: AgentTrust
  agent: boolean
}
export type AgentTool = {
  id: string
  assistantEntryId?: string | null
  operationId: string
  name: string
  arguments: unknown
  preview: {
    before?: unknown
    after?: unknown
    destination?: string
    advice?: TrainingAdvice
  } | null
  result: unknown
  state:
    'NEW' | 'WAITING' | 'SUCCEEDED' | 'FAILED' | 'DENIED' | 'INVALIDATED' | 'CLIENT' | 'SUGGESTED'
  revision: number
  createdAt: string
}
export type TaskCard = Pick<
  JioTask,
  'id' | 'type' | 'title' | 'status' | 'displayState' | 'updatedAt'
> & { summary: string }
export type AgentQuestion = {
  id: string
  text: string
  options: string[]
  recommendedOption: string
}

// Tool arguments are external data; keep the narrowing at the API boundary.
export function readAgentQuestions(value: unknown): AgentQuestion[] | undefined {
  if (!value || typeof value !== 'object' || !('questions' in value)) return
  const questions = value.questions
  if (!Array.isArray(questions) || !questions.length || questions.length > 3) return
  if (
    questions.every(
      (q: unknown): q is AgentQuestion =>
        !!q &&
        typeof q === 'object' &&
        'id' in q &&
        typeof q.id === 'string' &&
        'text' in q &&
        typeof q.text === 'string' &&
        'options' in q &&
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        q.options.length <= 5 &&
        q.options.every((option: unknown) => typeof option === 'string') &&
        'recommendedOption' in q &&
        typeof q.recommendedOption === 'string' &&
        q.options.includes(q.recommendedOption),
    )
  )
    return questions
}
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
  operationId?: string | null
  kind: 'USER' | 'ASSISTANT' | 'EDIT' | 'APPLY' | 'CANCEL' | 'MEMORY' | 'ERROR' | 'TOOL'
  content:
    | string
    | {
        rationale?: string
        memories?: MemoryOffer[]
        questions?: PlanningQuestion[]
        entryId?: string
        proposalId?: string
        accepted?: boolean
        streamState?: string
        reasoning?: Reasoning
        revision?: number
        message?: string
      }
  createdAt: string
}
export type Artifact = {
  id: string
  revision: number
  source: 'MODEL' | 'USER' | 'MIGRATED'
  payload: Plan | AdjustmentPreview | LegacyPlan | AdvisedPlan
  createdAt: string
}
export type Memory = {
  id: string
  content: string
  version: number
  sourceTaskId: string | null
  updatedAt: string
}
export type AdvisedPlan = { plan: Plan; advice: TrainingAdvice }
export type Slice<T> = { items: T[]; page: number; totalPages: number; totalElements: number }
export const taskPath = (id?: string, action?: string) =>
  '/api/v1/ai/tasks' + (id ? '/' + encodeURIComponent(id) : '') + (action ? '/' + action : '')
export const mutation = (version = 0) => ({ operationId: crypto.randomUUID(), version })
export const taskWrite = <T>(path: string, method: string, body: unknown, signal?: AbortSignal) =>
  requestJson<T>(path, { method, body: JSON.stringify(body), signal })
export function isAdjustmentPreview(value: Plan | AdjustmentPreview): value is AdjustmentPreview {
  return 'before' in value
}
