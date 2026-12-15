import { requestJson } from '@/shared/api/client'

export type AiEditTargetType =
  | 'TRAINING_PLAN'
  | 'WEEKLY_SCHEDULE'
  | 'ACTIVE_WORKOUT'
  | 'WORKOUT_RECORD'
  | 'MEAL'
  | 'MEAL_TEMPLATE'
  | 'NUTRITION_PROFILE'

export type AiEditStatus = 'GENERATING' | 'READY' | 'FAILED'

export type AiEditDiffKind = 'CHANGED' | 'ADDED' | 'REMOVED'

export type AiEditDiffItem = {
  group: string
  label: string
  kind: AiEditDiffKind
  before: string
  after: string
  details: string[]
}

export type AiEditTurn = {
  turn: number
  instruction: string
  summary: string
  at: string
}

export type AiEditProposal = {
  id: string
  targetType: AiEditTargetType
  targetId: string | null
  targetName: string
  status: AiEditStatus
  baseVersion: number
  turnCount: number
  maxTurns: number
  summary: string
  diffs: AiEditDiffItem[]
  turns: AiEditTurn[]
  failureCode: string | null
  routePath: string
  createdAt: string
  updatedAt: string
  expiresAt: string
}

export type ConfirmAiEditResult = {
  targetType: AiEditTargetType
  targetId: string | null
  targetName: string
  routePath: string
  notices: string[]
}

export type StopAiEditResult = {
  stopped: boolean
  proposal: AiEditProposal | null
}

export type CreateAiEditInput = {
  targetType: AiEditTargetType
  targetId?: string | null
  instruction: string
  timeZone?: string
}

export function currentBrowserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
  } catch {
    return 'Asia/Shanghai'
  }
}

export const listPendingAiEdits = (signal?: AbortSignal) =>
  requestJson<AiEditProposal[]>('/api/v1/ai/edits/pending', { signal })

export const getAiEditProposal = (id: string, signal?: AbortSignal) =>
  requestJson<AiEditProposal>('/api/v1/ai/edits/' + encodeURIComponent(id), { signal })

export const createAiEdit = (input: CreateAiEditInput, signal?: AbortSignal) =>
  requestJson<AiEditProposal>('/api/v1/ai/edits', {
    method: 'POST',
    body: JSON.stringify({
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      instruction: input.instruction,
      timeZone: input.timeZone ?? currentBrowserTimeZone(),
    }),
    signal,
  })

export const refineAiEdit = (id: string, instruction: string, signal?: AbortSignal) =>
  requestJson<AiEditProposal>('/api/v1/ai/edits/' + encodeURIComponent(id) + '/refine', {
    method: 'POST',
    body: JSON.stringify({ instruction }),
    signal,
  })

export const rebaseAiEdit = (id: string, signal?: AbortSignal) =>
  requestJson<AiEditProposal>('/api/v1/ai/edits/' + encodeURIComponent(id) + '/rebase', {
    method: 'POST',
    signal,
  })

export const confirmAiEdit = (id: string, signal?: AbortSignal) =>
  requestJson<ConfirmAiEditResult>('/api/v1/ai/edits/' + encodeURIComponent(id) + '/confirm', {
    method: 'POST',
    signal,
  })

export const stopAiEdit = (id: string, signal?: AbortSignal) =>
  requestJson<StopAiEditResult>('/api/v1/ai/edits/' + encodeURIComponent(id) + '/stop', {
    method: 'POST',
    signal,
  })

export const discardAiEdit = (id: string, signal?: AbortSignal) =>
  requestJson<void>('/api/v1/ai/edits/' + encodeURIComponent(id), {
    method: 'DELETE',
    signal,
  })
