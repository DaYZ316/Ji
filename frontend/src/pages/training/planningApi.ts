import { requestJson } from '@/shared/api/client'
import { type Plan, planBody, type PlanItemInput } from './api'

export type PlanningDraft = { name: string; notes: string; exercises: PlanItemInput[] }
export type PlanningQuestion = { id: string; text: string; options: string[] }
export type PlanningTurn = {
  id: string
  message: string
  response: { questions: PlanningQuestion[]; draft: PlanningDraft | null; rationale: string } | null
  errorCode: string | null
  processing: boolean
  createdAt: string
}
export type PlanningSession = {
  id: string
  version: number
  status: 'ACTIVE' | 'SAVED' | 'DISCARDED'
  turns: PlanningTurn[]
  questions: PlanningQuestion[]
  draft: (Omit<Plan, 'id'> & { id: null }) | null
  rationale: string
  canSave: boolean
  processing: boolean
  processingUntil: string | null
  savedPlanId: string | null
  updatedAt: string
}
export type PlanningSettings = {
  selection: { source: 'BUILTIN' | 'BYOK'; connectionId: string | null }
  builtin: { enabled: boolean; name: string; model: string }
  connections: { id: string; name: string; model: string; keySaved: boolean }[]
}
export type PlanningMutation = { operationId: string; version: number }
export type PlanningDraftMutation = PlanningMutation & { draft: PlanningDraft }

export const planningPath = (id?: string, action?: string) =>
  '/api/v1/ai/plan-sessions' +
  (id ? '/' + encodeURIComponent(id) : '') +
  (action ? '/' + action : '')
export const planningMutation = (version: number): PlanningMutation => ({
  operationId: crypto.randomUUID(),
  version,
})

export function planningDraft(
  plan: Pick<Plan, 'name' | 'notes' | 'exercises' | 'version'>,
): PlanningDraft {
  const body = planBody(plan)
  return { name: body.name, notes: body.notes, exercises: body.exercises }
}

export const sameDraft = (left: PlanningDraft | undefined, right: PlanningDraft | undefined) =>
  JSON.stringify(left) === JSON.stringify(right)
export const planningWrite = <T>(
  path: string,
  method: string,
  body: unknown,
  signal: AbortSignal,
) => requestJson<T>(path, { method, body: JSON.stringify(body), signal, timeoutMs: 125000 })

export function planningModel(settings: PlanningSettings | undefined) {
  if (!settings) return undefined
  if (settings.selection.source === 'BUILTIN')
    return settings.builtin.enabled ? settings.builtin : undefined
  return settings.connections.find(
    (item) => item.id === settings.selection.connectionId && item.keySaved,
  )
}

export type TrainingProfile = {
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null
  birthDate: string | null
  heightCm: number | null
  weightKg: number | null
  trainingGoal: string | null
  trainingExperience: 'BEGINNER' | 'SOME' | 'REGULAR' | null
  trainingLocation: string | null
  trainingLimitations: string | null
}
export type TrainingProfileUpdate = Partial<TrainingProfile>
export const getTrainingProfile = (signal?: AbortSignal) =>
  requestJson<TrainingProfile>('/api/v1/users/me/profile', { signal })
/** Patches only the supplied profile fields; everything else and the nickname stay untouched. */
export const updateTrainingProfile = (body: TrainingProfileUpdate, signal?: AbortSignal) =>
  requestJson<TrainingProfile>('/api/v1/users/me/profile', {
    method: 'PATCH',
    body: JSON.stringify(body),
    signal,
  })
