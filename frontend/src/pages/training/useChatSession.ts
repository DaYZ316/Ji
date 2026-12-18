import { useCallback, useEffect, useReducer, useRef } from 'react'
import { announceAiPlanRefresh } from '@/shared/account/aiPlan'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import { dispatchWeeklyScheduleUpdated } from '@/shared/training/weeklySchedule'
import { AI_CHANNELS_REFRESH_EVENT, announceAiChannelsRefresh } from '@/shared/jio/aiChannels'
import { useJio } from '@/shared/jio/context'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  type AgentTool,
  type ChatStreamEvent,
  type Entry,
  type JioTask,
  mutation,
  type Slice,
  type TaskSnapshot,
  taskPath,
  taskSnapshot,
  taskStream,
  taskWrite,
} from './jioApi'

export type ChatSessionState = {
  task?: JioTask
  entries: Entry[]
  tools: AgentTool[]
  loaded: boolean
  olderPage: number
  totalPages: number
  loadingOlder: boolean
  busy: boolean
}

type ReasoningTiming = { startedAtMs?: number; durationMs?: number }

type Action =
  | { type: 'reset' }
  | {
      type: 'snapshot'
      task: JioTask
      entries: Entry[]
      totalPages: number
      tools: AgentTool[]
    }
  | { type: 'older_loading'; loading: boolean }
  | { type: 'older_loaded'; entries: Entry[]; page: number; totalPages: number }
  | { type: 'busy'; busy: boolean }
  | { type: 'task_accepted'; task: JioTask }
  | { type: 'message_start'; entryId: string; operationId: string; createdAt: string }
  | {
      type: 'delta_batch'
      text: Map<string, string>
      reasoning: Map<string, { delta: string; kind: 'THINKING' | 'SUMMARY' }>
      now?: number
    }
  | { type: 'reasoning_done'; entryId: string; now?: number }
  | {
      type: 'message_done'
      entryId: string
      text: string
      state: string
      reasoning?: { text: string; kind: 'THINKING' | 'SUMMARY'; state: string }
      now?: number
    }
  | { type: 'tool_upsert'; tool: AgentTool; version?: number; updatedAt?: string }
  | { type: 'title_updated'; title: string; titlePending: boolean; version?: number }
  | {
      type: 'turn_finished'
      displayState: JioTask['displayState']
      version?: number
      updatedAt?: string
    }

const initialState: ChatSessionState = {
  entries: [],
  tools: [],
  loaded: false,
  olderPage: 0,
  totalPages: 0,
  loadingOlder: false,
  busy: false,
}

function mergeEntries(existing: Entry[], incoming: Entry[], replaceAfterReset = false): Entry[] {
  const byId = new Map<string, Entry>()
  if (!replaceAfterReset) {
    for (const entry of existing) byId.set(entry.id, entry)
  }
  for (const entry of incoming) byId.set(entry.id, entry)
  return [...byId.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  )
}

function resolveReasoningDuration(
  current: ReasoningTiming | undefined,
  now: number,
): number | undefined {
  if (current?.durationMs !== undefined) return current.durationMs
  if (current?.startedAtMs !== undefined) return Math.max(1000, now - current.startedAtMs)
  return undefined
}

export function chatSessionReducer(state: ChatSessionState, action: Action): ChatSessionState {
  switch (action.type) {
    case 'reset':
      return initialState
    case 'snapshot': {
      if (
        state.task &&
        action.task.id === state.task.id &&
        action.task.version < state.task.version
      ) {
        return state
      }
      // Keep already-loaded older pages unless a resubmit shortened history (fewer totalPages or missing page-0 overlap).
      const oldestIncoming = action.entries.reduce<Entry | undefined>(
        (oldest, entry) =>
          !oldest ||
          entry.createdAt < oldest.createdAt ||
          (entry.createdAt === oldest.createdAt && entry.id < oldest.id)
            ? entry
            : oldest,
        undefined,
      )
      const keptOlder =
        state.olderPage > 0 && oldestIncoming
          ? state.entries.filter(
              (entry) =>
                entry.createdAt < oldestIncoming.createdAt ||
                (entry.createdAt === oldestIncoming.createdAt && entry.id < oldestIncoming.id),
            )
          : []
      const timings = new Map<string, ReasoningTiming>()
      for (const entry of state.entries) {
        if (
          entry.kind === 'ASSISTANT' &&
          typeof entry.content !== 'string' &&
          entry.content.reasoning &&
          (entry.content.reasoning.startedAtMs !== undefined ||
            entry.content.reasoning.durationMs !== undefined)
        ) {
          timings.set(entry.id, {
            startedAtMs: entry.content.reasoning.startedAtMs,
            durationMs: entry.content.reasoning.durationMs,
          })
        }
      }
      const incomingWithTiming = action.entries.map((entry) => {
        if (
          entry.kind !== 'ASSISTANT' ||
          typeof entry.content === 'string' ||
          !entry.content.reasoning
        ) {
          return entry
        }
        const saved = timings.get(entry.id)
        if (!saved) return entry
        return {
          ...entry,
          content: {
            ...entry.content,
            reasoning: {
              ...entry.content.reasoning,
              ...(saved.startedAtMs !== undefined ? { startedAtMs: saved.startedAtMs } : {}),
              ...(saved.durationMs !== undefined ? { durationMs: saved.durationMs } : {}),
            },
          },
        }
      })
      return {
        ...state,
        task: action.task,
        entries: mergeEntries(keptOlder, incomingWithTiming),
        tools: [...action.tools],
        loaded: true,
        totalPages: action.totalPages,
        olderPage: action.totalPages === 0 ? 0 : Math.min(state.olderPage, action.totalPages - 1),
      }
    }
    case 'older_loading':
      return { ...state, loadingOlder: action.loading }
    case 'older_loaded':
      return {
        ...state,
        entries: mergeEntries(state.entries, action.entries),
        olderPage: action.page,
        totalPages: action.totalPages,
        loadingOlder: false,
      }
    case 'busy':
      return { ...state, busy: action.busy }
    case 'task_accepted':
      return {
        ...state,
        task: !state.task || action.task.version >= state.task.version ? action.task : state.task,
      }
    case 'message_start': {
      if (state.entries.some((entry) => entry.id === action.entryId)) {
        return state.task
          ? {
              ...state,
              task: { ...state.task, processing: true, operationId: action.operationId },
            }
          : state
      }
      const nextEntry: Entry = {
        id: action.entryId,
        operationId: action.operationId,
        kind: 'ASSISTANT',
        createdAt: action.createdAt,
        content: { rationale: '', streamState: 'STREAMING' },
      }
      return {
        ...state,
        task: state.task
          ? { ...state.task, processing: true, operationId: action.operationId }
          : state.task,
        entries: mergeEntries(state.entries, [nextEntry]),
      }
    }
    case 'delta_batch': {
      const now = action.now ?? Date.now()
      let changed = false
      const entries = state.entries.map((entry) => {
        if (entry.kind !== 'ASSISTANT' || typeof entry.content === 'string') return entry
        const textDelta = action.text.get(entry.id)
        const reasoningDelta = action.reasoning.get(entry.id)
        if (!textDelta && !reasoningDelta) return entry
        changed = true
        const currentReasoning = entry.content.reasoning
        let nextReasoning = currentReasoning
        if (reasoningDelta) {
          nextReasoning = {
            text: (currentReasoning?.text ?? '') + reasoningDelta.delta,
            kind: reasoningDelta.kind,
            state: 'STREAMING',
            startedAtMs: currentReasoning?.startedAtMs ?? now,
          }
        } else if (textDelta && currentReasoning?.state === 'STREAMING') {
          const durationMs = resolveReasoningDuration(currentReasoning, now)
          nextReasoning = {
            ...currentReasoning,
            state: 'COMPLETE',
            ...(durationMs !== undefined ? { durationMs } : {}),
          }
        }
        return {
          ...entry,
          content: {
            ...entry.content,
            streamState: 'STREAMING',
            rationale: (entry.content.rationale ?? '') + (textDelta ?? ''),
            ...(nextReasoning ? { reasoning: nextReasoning } : {}),
          },
        }
      })
      return changed ? { ...state, entries } : state
    }
    case 'reasoning_done': {
      const now = action.now ?? Date.now()
      return {
        ...state,
        entries: state.entries.map((entry) => {
          if (
            entry.id !== action.entryId ||
            entry.kind !== 'ASSISTANT' ||
            typeof entry.content === 'string' ||
            !entry.content.reasoning
          )
            return entry
          const durationMs = resolveReasoningDuration(entry.content.reasoning, now)
          return {
            ...entry,
            content: {
              ...entry.content,
              reasoning: {
                ...entry.content.reasoning,
                state: 'COMPLETE',
                ...(durationMs !== undefined ? { durationMs } : {}),
              },
            },
          }
        }),
      }
    }
    case 'message_done': {
      const now = action.now ?? Date.now()
      const existing = state.entries.find((entry) => entry.id === action.entryId)
      if (!existing) return state
      if (
        action.state === 'DISCARDED' ||
        (action.state === 'INTERRUPTED' && !action.text && !action.reasoning)
      ) {
        return {
          ...state,
          entries: state.entries.filter((entry) => entry.id !== action.entryId),
        }
      }
      return {
        ...state,
        entries: state.entries.map((entry) => {
          if (entry.id !== action.entryId || typeof entry.content === 'string') return entry
          const prevReasoning = entry.content.reasoning
          const incomingReasoning = action.reasoning
          let nextReasoning = prevReasoning
          if (incomingReasoning) {
            const startedAtMs = prevReasoning?.startedAtMs
            const durationMs =
              incomingReasoning.state !== 'STREAMING'
                ? resolveReasoningDuration(prevReasoning, now)
                : prevReasoning?.durationMs
            nextReasoning = {
              ...incomingReasoning,
              ...(startedAtMs !== undefined ? { startedAtMs } : {}),
              ...(durationMs !== undefined ? { durationMs } : {}),
            }
          } else if (prevReasoning && action.state !== 'STREAMING') {
            const durationMs = resolveReasoningDuration(prevReasoning, now)
            nextReasoning = {
              ...prevReasoning,
              state: action.state === 'INTERRUPTED' ? 'INTERRUPTED' : 'COMPLETE',
              ...(durationMs !== undefined ? { durationMs } : {}),
            }
          }
          return {
            ...entry,
            content: {
              ...entry.content,
              rationale: action.text,
              streamState: action.state,
              ...(nextReasoning ? { reasoning: nextReasoning } : {}),
            },
          }
        }),
      }
    }
    case 'tool_upsert': {
      const index = state.tools.findIndex((tool) => tool.id === action.tool.id)
      const tools =
        index >= 0
          ? state.tools.map((tool, i) => (i === index ? action.tool : tool))
          : [action.tool, ...state.tools]
      const task =
        state.task && action.version !== undefined
          ? {
              ...state.task,
              version: Math.max(state.task.version, action.version),
              ...(action.updatedAt ? { updatedAt: action.updatedAt } : {}),
            }
          : state.task
      return { ...state, tools, ...(task ? { task } : {}) }
    }
    case 'title_updated':
      if (!state.task) return state
      return {
        ...state,
        task: {
          ...state.task,
          title: action.title || state.task.title,
          titlePending: action.titlePending,
          ...(action.version !== undefined
            ? { version: Math.max(state.task.version, action.version) }
            : {}),
        },
      }
    case 'turn_finished':
      if (!state.task) return state
      return {
        ...state,
        task: {
          ...state.task,
          processing: false,
          operationId: null,
          displayState: action.displayState,
          ...(action.version !== undefined
            ? { version: Math.max(state.task.version, action.version) }
            : {}),
          ...(action.updatedAt ? { updatedAt: action.updatedAt } : {}),
        },
      }
  }
}

export function useChatSession(id: string, active: boolean, locale?: string) {
  const toast = useToast()
  const { refreshPlan } = useJio()
  const [state, dispatch] = useReducer(chatSessionReducer, initialState)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  const controllerRef = useRef<AbortController>(undefined)
  useEffect(() => {
    dispatch({ type: 'reset' })
    const abort = new AbortController()
    controllerRef.current = abort
    return () => abort.abort()
  }, [id])

  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let frame = 0
    let disposed = false
    let running = false
    let failures = 0
    let retryAfterMs = 0
    let sseSnapshotArrived = false
    let bootstrapInFlight = false
    const bootstrapAbort = new AbortController()
    const onOuterBootstrapAbort = () => bootstrapAbort.abort()
    abort.signal.addEventListener('abort', onOuterBootstrapAbort, { once: true })
    const textBuffer = new Map<string, string>()
    const reasoningBuffer = new Map<string, { delta: string; kind: 'THINKING' | 'SUMMARY' }>()

    const flushBuffers = () => {
      if (frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
      if (!textBuffer.size && !reasoningBuffer.size) return
      const text = new Map(textBuffer)
      const reasoning = new Map(reasoningBuffer)
      textBuffer.clear()
      reasoningBuffer.clear()
      dispatch({ type: 'delta_batch', text, reasoning, now: Date.now() })
    }

    const scheduleFlush = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        flushBuffers()
      })
    }

    const handleEvent = (event: ChatStreamEvent) => {
      if (disposed) return
      switch (event.type) {
        case 'snapshot':
          sseSnapshotArrived = true
          bootstrapAbort.abort()
          textBuffer.clear()
          reasoningBuffer.clear()
          if (frame) {
            cancelAnimationFrame(frame)
            frame = 0
          }
          dispatch({
            type: 'snapshot',
            task: event.data.task,
            entries: event.data.entries,
            totalPages: event.data.totalPages,
            tools: event.data.tools,
          })
          break
        case 'message_start':
          flushBuffers()
          dispatch({ type: 'message_start', ...event.data })
          break
        case 'text_delta':
          textBuffer.set(
            event.data.entryId,
            (textBuffer.get(event.data.entryId) ?? '') + event.data.delta,
          )
          scheduleFlush()
          break
        case 'reasoning_delta': {
          const prev = reasoningBuffer.get(event.data.entryId)
          reasoningBuffer.set(event.data.entryId, {
            delta: (prev?.delta ?? '') + event.data.delta,
            kind: event.data.kind,
          })
          scheduleFlush()
          break
        }
        case 'reasoning_done':
          flushBuffers()
          dispatch({ type: 'reasoning_done', entryId: event.data.entryId, now: Date.now() })
          break
        case 'message_done':
          textBuffer.delete(event.data.entryId)
          reasoningBuffer.delete(event.data.entryId)
          flushBuffers()
          dispatch({ type: 'message_done', ...event.data, now: Date.now() })
          break
        case 'tool_start':
          dispatch({
            type: 'tool_upsert',
            tool: event.data.tool,
            version: event.data.version,
            updatedAt: event.data.updatedAt,
          })
          break
        case 'tool_done': {
          const tool = event.data.tool
          dispatch({
            type: 'tool_upsert',
            tool,
            version: event.data.version,
            updatedAt: event.data.updatedAt,
          })
          if (tool.state === 'SUCCEEDED' && tool.name !== 'navigate') {
            window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
            if (tool.name.startsWith('workout_'))
              window.dispatchEvent(new CustomEvent('ji:workout-updated'))
            if (tool.name.startsWith('weekly_')) dispatchWeeklyScheduleUpdated()
            if (tool.name.startsWith('nutrition_'))
              window.dispatchEvent(new Event('ji:nutrition-updated'))
            if (tool.name.startsWith('weight_'))
              window.dispatchEvent(new Event('ji:weight-updated'))
          }
          break
        }
        case 'title_updated':
          if (event.data.taskId === id) {
            dispatch({
              type: 'title_updated',
              title: event.data.title,
              titlePending: event.data.titlePending,
              version: event.data.version,
            })
          }
          break
        case 'turn_done':
          flushBuffers()
          dispatch({
            type: 'turn_finished',
            displayState: 'ANSWERED',
            version: event.data.version,
            updatedAt: event.data.updatedAt,
          })
          window.dispatchEvent(new CustomEvent(AI_CHANNELS_REFRESH_EVENT))
          refreshPlan?.()
          break
        case 'turn_stopped':
          flushBuffers()
          dispatch({
            type: 'turn_finished',
            displayState: 'STOPPED',
            version: event.data.version,
            updatedAt: event.data.updatedAt,
          })
          window.dispatchEvent(new CustomEvent(AI_CHANNELS_REFRESH_EVENT))
          refreshPlan?.()
          break
        case 'turn_error':
          flushBuffers()
          dispatch({
            type: 'turn_finished',
            displayState: 'FAILED',
            version: event.data.version,
            updatedAt: event.data.updatedAt,
          })
          if (event.data.message) {
            toast.show({ id: 'jio-turn-error-' + id, tone: 'error', title: event.data.message })
          }
          window.dispatchEvent(new CustomEvent(AI_CHANNELS_REFRESH_EVENT))
          refreshPlan?.()
          break
      }
    }

    const scheduleReconnect = (delay: number) => {
      clearTimeout(timer)
      if (disposed || document.visibilityState === 'hidden') return
      timer = setTimeout(() => {
        timer = undefined
        void connect()
      }, delay)
    }

    let streamAbort: AbortController | undefined
    const loadBootstrapSnapshot = async () => {
      if (disposed || sseSnapshotArrived || bootstrapInFlight || bootstrapAbort.signal.aborted) {
        return
      }
      bootstrapInFlight = true
      try {
        const snap = await taskSnapshot(id, bootstrapAbort.signal)
        if (disposed || sseSnapshotArrived || bootstrapAbort.signal.aborted) return
        dispatch({
          type: 'snapshot',
          task: snap.task,
          entries: snap.entries,
          totalPages: snap.totalPages,
          tools: snap.tools,
        })
      } catch (failure) {
        if (disposed || bootstrapAbort.signal.aborted || abort.signal.aborted) return
        if (failure instanceof ApiError && failure.status === 404) {
          disposed = true
          streamAbort?.abort()
          toast.showError({ id: 'jio-task-' + id, error: describeError(failure) })
        } else if (failure instanceof ApiError && failure.status === 401) {
          disposed = true
          streamAbort?.abort()
        }
      } finally {
        bootstrapInFlight = false
      }
    }

    const connect = async () => {
      if (disposed || running || document.visibilityState === 'hidden') return
      running = true
      retryAfterMs = 0
      streamAbort = new AbortController()
      const onOuterAbort = () => streamAbort?.abort()
      abort.signal.addEventListener('abort', onOuterAbort, { once: true })
      try {
        await taskStream(
          id,
          (event) => {
            failures = 0
            handleEvent(event)
          },
          streamAbort.signal,
        )
      } catch (failure) {
        if (failure instanceof ApiError && (failure.status === 401 || failure.status === 404)) {
          disposed = true
          if (failure.status === 404) {
            toast.showError({ id: 'jio-task-' + id, error: describeError(failure) })
          }
        } else if (!streamAbort.signal.aborted && !abort.signal.aborted) {
          if (failure instanceof ApiError && (failure.status === 429 || failure.status === 503)) {
            retryAfterMs = (failure.retryAfterSeconds ?? 5) * 1000
          }
          failures++
        }
      } finally {
        running = false
        abort.signal.removeEventListener('abort', onOuterAbort)
        if (!disposed && !abort.signal.aborted) {
          if (!stateRef.current.loaded && !sseSnapshotArrived) {
            void loadBootstrapSnapshot()
          }
          const delay = failures === 0 ? 500 : Math.min(5000, 500 * 2 ** Math.min(failures, 4))
          scheduleReconnect(Math.max(retryAfterMs, delay))
        }
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer)
        if (!running) void connect()
      } else {
        clearTimeout(timer)
        streamAbort?.abort()
      }
    }

    const onOnline = () => {
      if (!running) {
        clearTimeout(timer)
        void connect()
      }
    }

    void loadBootstrapSnapshot()
    void connect()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)

    return () => {
      disposed = true
      clearTimeout(timer)
      if (frame) cancelAnimationFrame(frame)
      abort.signal.removeEventListener('abort', onOuterBootstrapAbort)
      bootstrapAbort.abort()
      abort.abort()
      streamAbort?.abort()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
    }
  }, [id, active, locale, refreshPlan, toast])

  const refreshSnapshot = useCallback(
    async (signal: AbortSignal): Promise<TaskSnapshot | undefined> => {
      try {
        const snap = await taskSnapshot(id, signal)
        if (!signal.aborted) {
          dispatch({
            type: 'snapshot',
            task: snap.task,
            entries: snap.entries,
            totalPages: snap.totalPages,
            tools: snap.tools,
          })
        }
        return snap
      } catch {
        return undefined
      }
    },
    [id],
  )

  const sendMessage = useCallback(
    async (text: string, images?: readonly string[]) => {
      const current = stateRef.current.task
      const signal = controllerRef.current?.signal
      if (!current || !signal || signal.aborted || stateRef.current.busy || current.processing)
        return false
      const message = text.trim()
      const cleanedImages = images?.filter(Boolean) ?? []
      if (
        (!message && cleanedImages.length === 0) ||
        message.length > 4000 ||
        cleanedImages.length > 4
      )
        return false
      dispatch({ type: 'busy', busy: true })
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const payload = {
        ...mutation(current.version),
        message,
        ...(cleanedImages.length > 0 ? { images: cleanedImages } : {}),
        timeZone,
      }
      try {
        const next = await taskWrite<JioTask>(taskPath(id, 'turns'), 'POST', payload, signal)
        if (!signal.aborted) dispatch({ type: 'task_accepted', task: next })
        return true
      } catch (failure) {
        if (
          !signal.aborted &&
          failure instanceof ApiError &&
          failure.status === 409 &&
          failure.code === 'AI_PLANNING_CONFLICT'
        ) {
          const refreshed = await refreshSnapshot(signal)
          if (
            refreshed &&
            refreshed.task.status === 'OPEN' &&
            !refreshed.task.processing &&
            refreshed.task.lastTurnOperationId === current.lastTurnOperationId
          ) {
            try {
              const retried = await taskWrite<JioTask>(
                taskPath(id, 'turns'),
                'POST',
                {
                  ...mutation(refreshed.task.version),
                  message,
                  ...(cleanedImages.length > 0 ? { images: cleanedImages } : {}),
                  timeZone,
                },
                signal,
              )
              if (!signal.aborted) dispatch({ type: 'task_accepted', task: retried })
              return true
            } catch (retryError) {
              if (!signal.aborted) {
                if (retryError instanceof ApiError && retryError.code === 'AI_VISION_UNSUPPORTED') {
                  announceAiPlanRefresh()
                  announceAiChannelsRefresh()
                }
                toast.showError({ id: 'jio-send-' + id, error: describeError(retryError) })
              }
              return false
            }
          }
        }
        if (!signal.aborted) {
          if (failure instanceof ApiError && failure.code === 'AI_VISION_UNSUPPORTED') {
            announceAiPlanRefresh()
            announceAiChannelsRefresh()
          }
          toast.showError({ id: 'jio-send-' + id, error: describeError(failure) })
        }
        return false
      } finally {
        if (!signal.aborted) dispatch({ type: 'busy', busy: false })
      }
    },
    [id, refreshSnapshot, toast],
  )

  const editAndResend = useCallback(
    async (entryId: string, text: string) => {
      const current = stateRef.current.task
      const signal = controllerRef.current?.signal
      if (
        !current ||
        !signal ||
        signal.aborted ||
        stateRef.current.busy ||
        current.processing ||
        current.status !== 'OPEN'
      )
        return false
      const message = text.trim()
      if (!message || message.length > 4000) return false
      dispatch({ type: 'busy', busy: true })
      try {
        const next = await taskWrite<JioTask>(
          taskPath(id, 'entries/' + encodeURIComponent(entryId) + '/resubmit'),
          'POST',
          { ...mutation(current.version), message },
          signal,
        )
        if (!signal.aborted) dispatch({ type: 'task_accepted', task: next })
        return true
      } catch (failure) {
        if (
          !signal.aborted &&
          failure instanceof ApiError &&
          failure.status === 409 &&
          failure.code === 'AI_PLANNING_CONFLICT'
        ) {
          void refreshSnapshot(signal)
        }
        if (!signal.aborted)
          toast.showError({ id: 'jio-resubmit-' + id, error: describeError(failure) })
        return false
      } finally {
        if (!signal.aborted) dispatch({ type: 'busy', busy: false })
      }
    },
    [id, refreshSnapshot, toast],
  )

  const stop = useCallback(async () => {
    const current = stateRef.current.task
    const signal = controllerRef.current?.signal
    if (!current || !signal || signal.aborted || stateRef.current.busy) return
    dispatch({ type: 'busy', busy: true })
    try {
      const next = await taskWrite<JioTask>(
        taskPath(id, 'stop'),
        'POST',
        mutation(current.version),
        signal,
      )
      if (!signal.aborted) dispatch({ type: 'task_accepted', task: next })
    } catch (failure) {
      if (
        !signal.aborted &&
        failure instanceof ApiError &&
        failure.status === 409 &&
        failure.code === 'AI_PLANNING_CONFLICT'
      ) {
        const refreshed = await refreshSnapshot(signal)
        if (refreshed && !refreshed.task.processing) {
          return
        }
      }
      if (!signal.aborted) toast.showError({ id: 'jio-stop-' + id, error: describeError(failure) })
    } finally {
      if (!signal.aborted) dispatch({ type: 'busy', busy: false })
    }
  }, [id, refreshSnapshot, toast])

  const loadOlder = useCallback(async () => {
    const signal = controllerRef.current?.signal
    const { loadingOlder, olderPage, totalPages } = stateRef.current
    if (!signal || signal.aborted || loadingOlder || olderPage + 1 >= totalPages) return
    const nextPage = olderPage + 1
    dispatch({ type: 'older_loading', loading: true })
    try {
      const page = await requestJson<Slice<Entry>>(taskPath(id, 'entries') + '?page=' + nextPage, {
        signal,
      })
      if (!signal.aborted) {
        dispatch({
          type: 'older_loaded',
          entries: page.items,
          page: nextPage,
          totalPages: page.totalPages,
        })
      }
    } catch (failure) {
      if (!signal.aborted) {
        dispatch({ type: 'older_loading', loading: false })
        toast.showError({ id: 'jio-older', error: describeError(failure) })
      }
    }
  }, [id, toast])

  return {
    ...state,
    sendMessage,
    editAndResend,
    stop,
    loadOlder,
  }
}
