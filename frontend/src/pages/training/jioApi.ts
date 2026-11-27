import { requestEvents, requestJson } from '@/shared/api/client'
import type { Plan, PlanItemInput, Session, Target } from './api'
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
  titlePending: boolean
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
  recommendedOption?: string | null
}
export type AgentToolOutcome =
  'STEP_INCOMPLETE' | 'QUESTION_UNAVAILABLE' | 'WRITE_INCOMPLETE' | 'REPAIR_STOPPED'

const toolOutcomes = new Set<AgentToolOutcome>([
  'STEP_INCOMPLETE',
  'QUESTION_UNAVAILABLE',
  'WRITE_INCOMPLETE',
  'REPAIR_STOPPED',
])

// Tool results are a server boundary: only the safe status/outcome contract is rendered.
export function readAgentToolOutcome(value: unknown): AgentToolOutcome | undefined {
  const result = record(value)
  return result?.status === 'FAILED' &&
    typeof result.outcome === 'string' &&
    toolOutcomes.has(result.outcome as AgentToolOutcome)
    ? (result.outcome as AgentToolOutcome)
    : undefined
}

export function agentToolFailureOutcome(
  tools: AgentTool[],
  task: Pick<JioTask, 'processing' | 'lastTurnOperationId'> & {
    displayState?: JioTask['displayState']
  },
): AgentToolOutcome | undefined {
  if (
    task.processing ||
    (task.displayState && !['ANSWERED', 'FAILED'].includes(task.displayState)) ||
    !task.lastTurnOperationId
  )
    return
  const current = tools
    .filter((tool) => tool.operationId === task.lastTurnOperationId)
    .sort(
      (left, right) =>
        left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id),
    )
  if (current.some((tool) => readAgentToolOutcome(tool.result) === 'REPAIR_STOPPED'))
    return 'REPAIR_STOPPED'
  for (const [index, tool] of current.entries()) {
    if (readAgentToolOutcome(tool.result) !== 'WRITE_INCOMPLETE') continue
    const recovered = current
      .slice(index + 1)
      .some(
        (later) =>
          later.name === tool.name &&
          ['WAITING', 'SUCCEEDED', 'CLIENT', 'SUGGESTED'].includes(later.state),
      )
    if (!recovered) return 'WRITE_INCOMPLETE'
  }
  if (
    current.some(
      (tool) =>
        tool.name === 'ask_user' && readAgentToolOutcome(tool.result) === 'QUESTION_UNAVAILABLE',
    ) &&
    !current.some((tool) => tool.name === 'ask_user' && tool.state === 'SUCCEEDED')
  )
    return 'QUESTION_UNAVAILABLE'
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
        (!('recommendedOption' in q) ||
          q.recommendedOption == null ||
          (typeof q.recommendedOption === 'string' && q.options.includes(q.recommendedOption))),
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
export type Feedback = 'NONE' | 'LIKE' | 'DISLIKE'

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
        code?: string
        message?: string
      }
  createdAt: string
  feedback?: Feedback
}

export function updateReplyFeedback(taskId: string, entryId: string, feedback: Feedback) {
  return requestJson<{ feedback: Feedback }>(
    taskPath(taskId, 'entries/' + encodeURIComponent(entryId) + '/feedback'),
    { method: 'PUT', body: JSON.stringify({ feedback }) },
  )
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
export type LiveEvent =
  | { type: 'entry'; entryId: string; operationId: string; createdAt: string }
  | {
      type: 'snapshot'
      entryId: string
      text: string
      state: string
      reasoning?: Reasoning
      revision?: number
    }
  | { type: 'append'; entryId: string; text: string }
  | {
      type: 'done'
      entryId: string
      text: string
      state: string
      reasoning?: Reasoning
      revision?: number
    }
  | { type: 'reasoning'; entryId: string; reasoning?: Reasoning; revision?: number }
  | { type: 'idle' }

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

// The stream is a server boundary: reject malformed frames, ignore future event kinds.
export function readLiveEvent(value: unknown): LiveEvent | undefined {
  const frame = record(value)
  const data = record(frame?.data)
  if (!frame || typeof frame.type !== 'string' || !data) return undefined
  if (frame.type === 'idle') return { type: 'idle' }
  const entryId = text(data.entryId)
  const body = text(data.text)
  const state = text(data.state)
  if (!entryId) return undefined
  const rawReasoning = record(data.reasoning)
  const reasoning: Reasoning | undefined =
    rawReasoning &&
    typeof rawReasoning.text === 'string' &&
    (rawReasoning.kind === 'THINKING' || rawReasoning.kind === 'SUMMARY') &&
    typeof rawReasoning.state === 'string'
      ? { text: rawReasoning.text, kind: rawReasoning.kind, state: rawReasoning.state }
      : undefined
  const metadata = {
    ...(reasoning ? { reasoning } : {}),
    ...(typeof data.revision === 'number' ? { revision: data.revision } : {}),
  }
  if (frame.type === 'reasoning') return { type: 'reasoning', entryId, ...metadata }
  if (frame.type === 'entry') {
    const operationId = text(data.operationId)
    const createdAt = text(data.createdAt)
    return operationId === undefined || createdAt === undefined
      ? undefined
      : { type: 'entry', entryId, operationId, createdAt }
  }
  if (frame.type === 'append')
    return body === undefined ? undefined : { type: 'append', entryId, text: body }
  if (frame.type === 'snapshot')
    return body === undefined || state === undefined
      ? undefined
      : { type: 'snapshot', entryId, text: body, state, ...metadata }
  if (frame.type === 'done')
    return body === undefined || state === undefined
      ? undefined
      : { type: 'done', entryId, text: body, state, ...metadata }
  return undefined
}

export const taskPath = (id?: string, action?: string) =>
  '/api/v1/ai/tasks' + (id ? '/' + encodeURIComponent(id) : '') + (action ? '/' + action : '')

export function taskLive(id: string, receive: (event: LiveEvent) => void, signal: AbortSignal) {
  return requestEvents(
    taskPath(id, 'live'),
    (value) => {
      const event = readLiveEvent(value)
      if (event) receive(event)
    },
    signal,
    600_000,
  )
}

export const mutation = (version = 0) => ({ operationId: crypto.randomUUID(), version })
export const taskWrite = <T>(path: string, method: string, body: unknown, signal?: AbortSignal) =>
  requestJson<T>(path, { method, body: JSON.stringify(body), signal })

export function isAdjustmentPreview(value: Plan | AdjustmentPreview): value is AdjustmentPreview {
  return 'before' in value
}
