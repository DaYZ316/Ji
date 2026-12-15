import { requestEvents, requestJson } from '@/shared/api/client'

type ChatReasoning = { text: string; kind: 'THINKING' | 'SUMMARY'; state: string }

export type ChatEvent = {
  cursor: string
  kind: 'RESET' | 'TEXT' | 'TOOLS' | 'STATE' | 'NOTIFICATION'
  taskId: string | null
  operationId: string | null
  data: {
    id?: string
    entryId?: string
    text?: string
    streamState?: string
    createdAt?: string
    live?: boolean
    reasoning?: ChatReasoning
    revision?: number
    unread?: number
    read?: boolean
    kind?: string
    workoutId?: string
    mealId?: string
    mealDate?: string
    mealTitle?: string
    caloriesKcal?: number
    failureCode?: string
    outcome?: 'COMPLETED' | 'FAILED' | 'PARTIAL'
    proposalId?: string
    targetType?: string
    targetId?: string
    targetName?: string
    status?: string
  }
}
export type JioNotice = {
  id: string
  taskId: string | null
  operationId: string
  outcome: 'COMPLETED' | 'FAILED' | 'PARTIAL'
  content: {
    kind?: 'WORKOUT_REPORT' | 'MEAL_LOG'
    workoutId?: string
    workoutName?: string
    mealId?: string
    mealDate?: string
    mealTitle?: string
    caloriesKcal?: number
    failureCode?: string
    title: string
    summary: string
    completed: string[]
    remaining: string[]
  }
  readAt: string | null
  createdAt: string
  updatedAt: string
}
export type NoticePage = {
  items: JioNotice[]
  page: number
  totalPages: number
  totalElements: number
  unread: number
}
export const getNotices = (page = 0, signal?: AbortSignal) =>
  requestJson<NoticePage>('/api/v1/ai/notifications?page=' + page, { signal })
export const readNotice = (id: string, signal?: AbortSignal) =>
  requestJson<void>('/api/v1/ai/notifications/' + encodeURIComponent(id) + '/read', {
    method: 'PUT',
    signal,
  })

export function chatEvents(
  cursor: string | undefined,
  receive: (event: ChatEvent) => void,
  signal: AbortSignal,
  onOpen?: () => void,
) {
  return requestEvents(
    '/api/v1/ai/events' + (cursor === undefined ? '' : '?after=' + encodeURIComponent(cursor)),
    (value) => {
      if (
        !value ||
        typeof value !== 'object' ||
        !('cursor' in value) ||
        typeof value.cursor !== 'string' ||
        !/^\d+$/.test(value.cursor) ||
        !('kind' in value) ||
        !['RESET', 'TEXT', 'TOOLS', 'STATE', 'NOTIFICATION'].includes(String(value.kind)) ||
        !('data' in value) ||
        !value.data ||
        typeof value.data !== 'object'
      )
        throw new Error('INVALID_CHAT_EVENT')
      receive(value as ChatEvent)
    },
    signal,
    undefined,
    undefined,
    onOpen,
  )
}
