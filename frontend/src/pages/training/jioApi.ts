import {
  getAuthState,
  requestBlob,
  requestEvents,
  requestJson,
  subscribeAuth,
} from '@/shared/api/client'
import type { Plan, PlanItemInput } from './api'

export type Reasoning = {
  text: string
  kind: 'THINKING' | 'SUMMARY'
  state: string
  startedAtMs?: number
  durationMs?: number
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

export type JioTask = {
  id: string
  version: number
  type: TaskType
  title: string
  status: 'OPEN' | 'COMPLETED' | 'CANCELLED'
  displayState: TaskState
  workoutId: string | null
  workoutName?: string | null
  planId: string | null
  planName?: string | null
  parentTaskId: string | null
  savedPlanId: string | null
  artifactRevisionId: string | null
  draft: { name: string; notes: string; exercises: PlanItemInput[] } | null
  preview: Plan | null
  rationale: string
  processing: boolean
  canApply: boolean
  operationId: string | null
  lastTurnOperationId: string | null
  errorCode: string | null
  errorMessage?: string | null
  updatedAt: string
  agent: boolean
  titlePending: boolean
}

export type NavigationPayload = {
  destination: string
  target?: string
  label?: string
  resourceId?: string
}

export type AgentTool = {
  id: string
  assistantEntryId?: string | null
  operationId: string
  name: string
  arguments?: unknown
  preview: {
    destination?: string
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

export type Feedback = 'NONE' | 'LIKE' | 'DISLIKE'

export type UserImageAttachment = {
  id: string
  mediaType: string
  mimeType?: string
  width?: number
  height?: number
}

export type Entry = {
  id: string
  operationId?: string | null
  kind: 'USER' | 'ASSISTANT' | 'EDIT' | 'APPLY' | 'CANCEL' | 'MEMORY' | 'ERROR' | 'TOOL'
  content:
    | string
    | {
        text?: string
        images?: UserImageAttachment[]
        rationale?: string
        streamState?: string
        reasoning?: Reasoning
        revision?: number
        code?: string
        message?: string
      }
  createdAt: string
  feedback?: Feedback
}

export function readUserEntry(entry: Pick<Entry, 'content'>): {
  text: string
  images: UserImageAttachment[]
} {
  if (typeof entry.content === 'string') {
    return { text: entry.content, images: [] }
  }
  if (!entry.content || typeof entry.content !== 'object') {
    return { text: '', images: [] }
  }
  const text = typeof entry.content.text === 'string' ? entry.content.text : ''
  const images = Array.isArray(entry.content.images)
    ? entry.content.images.filter(
        (item): item is UserImageAttachment =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          (typeof item.mediaType === 'string' || typeof item.mimeType === 'string'),
      )
    : []
  return { text, images }
}

export type Memory = {
  id: string
  content: string
  version: number
  sourceTaskId: string | null
  updatedAt: string
}

export type Slice<T> = { items: T[]; page: number; totalPages: number; totalElements: number }

export type TaskSnapshot = {
  task: JioTask
  entries: Entry[]
  totalPages: number
  tools: AgentTool[]
}

export type ChatStreamEvent =
  | {
      type: 'snapshot'
      data: TaskSnapshot
    }
  | { type: 'message_start'; data: { entryId: string; operationId: string; createdAt: string } }
  | { type: 'text_delta'; data: { entryId: string; delta: string } }
  | {
      type: 'reasoning_delta'
      data: { entryId: string; delta: string; kind: 'THINKING' | 'SUMMARY' }
    }
  | { type: 'reasoning_done'; data: { entryId: string } }
  | {
      type: 'message_done'
      data: { entryId: string; text: string; state: string; reasoning?: Reasoning }
    }
  | { type: 'tool_start'; data: { tool: AgentTool; version?: number; updatedAt?: string } }
  | { type: 'tool_done'; data: { tool: AgentTool; version?: number; updatedAt?: string } }
  | {
      type: 'title_updated'
      data: { taskId: string; title: string; titlePending: boolean; version?: number }
    }
  | { type: 'turn_done'; data: { operationId: string; version?: number; updatedAt?: string } }
  | { type: 'turn_stopped'; data: { operationId: string; version?: number; updatedAt?: string } }
  | {
      type: 'turn_error'
      data: {
        operationId: string
        code?: string
        message?: string
        version?: number
        updatedAt?: string
      }
    }

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

export function readNavigationPayload(tool: AgentTool): NavigationPayload | undefined {
  if (tool.name !== 'navigate') return undefined
  if (tool.state !== 'SUCCEEDED' && tool.state !== 'CLIENT') return undefined
  const result = record(tool.result)
  const data = record(result?.data)
  const destination = text(data?.destination) ?? text(tool.preview?.destination)
  if (!destination) return undefined
  return {
    destination,
    target: text(data?.target),
    label: text(data?.label),
    resourceId: text(data?.resourceId),
  }
}

export function readStreamEvent(event: string, value: unknown): ChatStreamEvent | undefined {
  const data = record(value)
  if (!data) return undefined
  switch (event) {
    case 'snapshot':
      if (!record(data.task) || !Array.isArray(data.entries) || !Array.isArray(data.tools))
        return undefined
      return {
        type: 'snapshot',
        data: data as unknown as Extract<ChatStreamEvent, { type: 'snapshot' }>['data'],
      }
    case 'message_start': {
      const entryId = text(data.entryId)
      const operationId = text(data.operationId)
      const createdAt = text(data.createdAt)
      return entryId && operationId && createdAt
        ? { type: 'message_start', data: { entryId, operationId, createdAt } }
        : undefined
    }
    case 'text_delta': {
      const entryId = text(data.entryId)
      const delta = text(data.delta)
      return entryId && delta !== undefined
        ? { type: 'text_delta', data: { entryId, delta } }
        : undefined
    }
    case 'reasoning_delta': {
      const entryId = text(data.entryId)
      const delta = text(data.delta)
      const kind = data.kind === 'SUMMARY' ? 'SUMMARY' : 'THINKING'
      return entryId && delta !== undefined
        ? { type: 'reasoning_delta', data: { entryId, delta, kind } }
        : undefined
    }
    case 'reasoning_done': {
      const entryId = text(data.entryId)
      return entryId ? { type: 'reasoning_done', data: { entryId } } : undefined
    }
    case 'message_done': {
      const entryId = text(data.entryId)
      const body = text(data.text)
      const state = text(data.state)
      if (!entryId || body === undefined || !state) return undefined
      const rawReasoning = record(data.reasoning)
      const reasoning: Reasoning | undefined =
        rawReasoning &&
        typeof rawReasoning.text === 'string' &&
        (rawReasoning.kind === 'THINKING' || rawReasoning.kind === 'SUMMARY') &&
        typeof rawReasoning.state === 'string'
          ? { text: rawReasoning.text, kind: rawReasoning.kind, state: rawReasoning.state }
          : undefined
      return {
        type: 'message_done',
        data: { entryId, text: body, state, ...(reasoning ? { reasoning } : {}) },
      }
    }
    case 'tool_start':
    case 'tool_done':
      return record(data.tool)
        ? {
            type: event,
            data: {
              tool: data.tool as AgentTool,
              ...(typeof data.version === 'number' ? { version: data.version } : {}),
              ...(typeof data.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
            },
          }
        : undefined
    case 'title_updated': {
      const taskId = text(data.taskId)
      const title = text(data.title)
      if (!taskId || title === undefined) return undefined
      return {
        type: 'title_updated',
        data: {
          taskId,
          title,
          titlePending: Boolean(data.titlePending),
          ...(typeof data.version === 'number' ? { version: data.version } : {}),
        },
      }
    }
    case 'turn_done': {
      const operationId = text(data.operationId)
      return operationId
        ? {
            type: 'turn_done',
            data: {
              operationId,
              ...(typeof data.version === 'number' ? { version: data.version } : {}),
              ...(typeof data.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
            },
          }
        : undefined
    }
    case 'turn_stopped': {
      const operationId = text(data.operationId)
      return operationId
        ? {
            type: 'turn_stopped',
            data: {
              operationId,
              ...(typeof data.version === 'number' ? { version: data.version } : {}),
              ...(typeof data.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
            },
          }
        : undefined
    }
    case 'turn_error': {
      const operationId = text(data.operationId)
      return operationId
        ? {
            type: 'turn_error',
            data: {
              operationId,
              code: text(data.code),
              message: text(data.message),
              ...(typeof data.version === 'number' ? { version: data.version } : {}),
              ...(typeof data.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
            },
          }
        : undefined
    }
    default:
      return undefined
  }
}

export function updateReplyFeedback(taskId: string, entryId: string, feedback: Feedback) {
  return requestJson<{ feedback: Feedback }>(
    taskPath(taskId, 'entries/' + encodeURIComponent(entryId) + '/feedback'),
    { method: 'PUT', body: JSON.stringify({ feedback }) },
  )
}

export const taskPath = (id?: string, action?: string) =>
  '/api/v1/ai/tasks' + (id ? '/' + encodeURIComponent(id) : '') + (action ? '/' + action : '')

export const taskSnapshot = (id: string, signal?: AbortSignal) =>
  requestJson<TaskSnapshot>(taskPath(id, 'snapshot'), { signal })

export function taskStream(
  id: string,
  receive: (event: ChatStreamEvent) => void,
  signal: AbortSignal,
) {
  return requestEvents(
    taskPath(id, 'stream'),
    (value, eventName) => {
      const parsed = readStreamEvent(eventName, value)
      if (parsed) receive(parsed)
    },
    signal,
  )
}

const MAX_CHAT_IMAGE_CACHE = 48
const chatImageUrlCache = new Map<string, string>()

function clearChatImageCache() {
  chatImageUrlCache.forEach((url) => URL.revokeObjectURL(url))
  chatImageUrlCache.clear()
}

subscribeAuth(() => {
  if (getAuthState().status !== 'ready') {
    clearChatImageCache()
  }
})

export async function loadChatImageUrl(
  taskId: string,
  imageId: string,
  signal?: AbortSignal,
): Promise<string> {
  const key = `${taskId}:${imageId}`
  const cached = chatImageUrlCache.get(key)
  if (cached) {
    chatImageUrlCache.delete(key)
    chatImageUrlCache.set(key, cached)
    return cached
  }
  const blob = await requestBlob(taskPath(taskId, 'images/' + encodeURIComponent(imageId)), {
    signal,
  })
  const existing = chatImageUrlCache.get(key)
  if (existing) return existing
  if (chatImageUrlCache.size >= MAX_CHAT_IMAGE_CACHE) {
    const oldestKey = chatImageUrlCache.keys().next().value
    if (oldestKey !== undefined) {
      const oldestUrl = chatImageUrlCache.get(oldestKey)
      if (oldestUrl) URL.revokeObjectURL(oldestUrl)
      chatImageUrlCache.delete(oldestKey)
    }
  }
  const objectUrl = URL.createObjectURL(blob)
  chatImageUrlCache.set(key, objectUrl)
  return objectUrl
}

export const mutation = (version = 0) => ({ operationId: crypto.randomUUID(), version })
export const taskWrite = <T>(path: string, method: string, body: unknown, signal?: AbortSignal) =>
  requestJson<T>(path, { method, body: JSON.stringify(body), signal })
