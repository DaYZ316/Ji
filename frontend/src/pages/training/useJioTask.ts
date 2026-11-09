import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { getLocale } from '@/shared/i18n/i18n'
import { taskPath, taskWrite, type JioTask, type Entry, type Slice } from './jioApi'
import type { ChatEvent } from '@/shared/jio/chatApi'
import { useSmoothedEntries } from './useSmoothedEntries'

export function useJioTask(id: string, active = true, accumulate = false) {
  const [task, setTask] = useState<JioTask>()
  const [entries, setEntries] = useState<Entry[]>([])
  const [page, setPage] = useState(0)
  const [pages, setPages] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState<'conflict' | 'uncertain'>()
  const [error, setError] = useState<ErrorDescription>()
  const current = useRef<JioTask>(undefined)
  const controller = useRef<AbortController>(undefined)
  const lock = useRef(false)
  const pending = useRef<{ path: string; method: string; body: unknown }>(undefined)
  const live = useRef(new Map<string, Entry>())
  const seenTurns = useRef(new Set<string>())
  const { displayEntries, receive, reset } = useSmoothedEntries(
    entries,
    id + ':' + page,
    active && page === 0 && loaded && task?.id === id,
    !!task && ['STOPPED', 'FAILED', 'CANCELLED'].includes(task.displayState),
  )
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    return () => abort.abort()
  }, [id])
  useErrorNotification('jio-task-' + id, error)
  const accept = useCallback(
    (next: JioTask) => {
      if (next.id !== id) return
      const before = current.current
      if (!before || next.version >= before.version) {
        current.current = next
        setTask(next)
      }
    },
    [id],
  )
  const refresh = useCallback(
    async (signal: AbortSignal) => {
      const [next, timeline] = await Promise.all([
        requestJson<JioTask>(taskPath(id), { signal }),
        requestJson<Slice<Entry>>(taskPath(id, 'entries') + '?page=' + page, { signal }),
      ])
      if (signal.aborted) return
      const previous = current.current
      if (
        previous &&
        !next.agent &&
        !previous.processing &&
        next.version > previous.version &&
        next.artifactRevisionId !== previous.artifactRevisionId &&
        !lock.current
      )
        setBlocked('conflict')
      accept(next)
      for (const entry of timeline.items) {
        if (entry.kind === 'USER' && entry.operationId) seenTurns.current.add(entry.operationId)
        const local = live.current.get(entry.id)
        if (
          local &&
          typeof entry.content !== 'string' &&
          typeof local.content !== 'string' &&
          (entry.content.streamState !== 'STREAMING' ||
            (entry.content.rationale?.length ?? 0) >= (local.content.rationale?.length ?? 0))
        )
          live.current.delete(entry.id)
      }
      const merged = new Map(timeline.items.map((entry) => [entry.id, entry]))
      if (page === 0) live.current.forEach((entry) => merged.set(entry.id, entry))
      setEntries((old) =>
        [
          ...new Map(
            [...(accumulate && page === 0 ? old : []), ...merged.values()].map((entry) => [
              entry.id,
              entry,
            ]),
          ).values(),
        ].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)),
      )
      setPages(timeline.totalPages)
      if (next.errorCode) {
        if (next.errorMessage)
          setError({
            kind: 'server',
            message: next.errorMessage,
            locale: getLocale(),
            code: next.errorCode,
          })
        else setError({ kind: 'local', key: 'unavailable' })
      }
      return next
    },
    [id, page, accept, accumulate],
  )
  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let streamTimer: ReturnType<typeof setTimeout> | undefined
    const poll = async () => {
      try {
        await refresh(abort.signal)
      } catch (failure) {
        if (!abort.signal.aborted) setError(describeError(failure))
      } finally {
        if (!abort.signal.aborted) {
          setLoaded(true)
          if (current.current?.processing)
            timer = setTimeout(() => {
              void poll()
            }, 1500)
        }
      }
    }
    void poll()
    const onFocus = () => {
      if (!lock.current) void poll()
    }
    const onStream = (raw: Event) => {
      const event = (raw as CustomEvent<ChatEvent>).detail
      if (event.kind !== 'RESET' && event.taskId !== id) return
      if (event.kind === 'RESET') {
        live.current.clear()
        reset()
      }
      if (event.kind === 'TEXT' && event.data.entryId && event.data.createdAt) {
        const entry: Entry = {
          id: event.data.entryId,
          operationId: event.operationId,
          kind: 'ASSISTANT',
          createdAt: event.data.createdAt,
          content: {
            rationale: event.data.text ?? '',
            questions: [],
            memories: [],
            streamState: event.data.streamState,
          },
        }
        live.current.set(entry.id, entry)
        if (page === 0) receive(entry)
        if (page === 0)
          setEntries((old) =>
            [entry, ...old.filter((item) => item.id !== entry.id)].sort(
              (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
            ),
          )
      } else if (!streamTimer)
        streamTimer = setTimeout(() => {
          streamTimer = undefined
          onFocus()
        }, 150)
    }
    window.addEventListener('focus', onFocus)
    window.addEventListener('ji:jio-task-updated', onFocus)
    window.addEventListener('ji:jio-stream', onStream)
    return () => {
      abort.abort()
      clearTimeout(timer)
      clearTimeout(streamTimer)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('ji:jio-task-updated', onFocus)
      window.removeEventListener('ji:jio-stream', onStream)
    }
  }, [refresh, task?.processing, active, id, page, receive, reset])
  const run = useCallback(
    async (action: string, method: string, body: unknown) => {
      const abort = controller.current
      if (!abort || abort.signal.aborted || lock.current || blocked) return undefined
      lock.current = true
      if (action === 'stop' || action === 'cancel') reset()
      setBusy(true)
      setError(undefined)
      const request = pending.current ?? { path: taskPath(id, action), method, body }
      pending.current = request
      try {
        const next = await taskWrite<JioTask>(
          request.path,
          request.method,
          request.body,
          abort.signal,
        )
        if (abort.signal.aborted) return undefined
        if (request.method === 'DELETE') {
          pending.current = undefined
          return current.current
        }
        accept(next)
        window.dispatchEvent?.(new CustomEvent('ji:jio-task-updated', { detail: id }))
        pending.current = undefined
        try {
          await refresh(abort.signal)
        } catch (failure) {
          if (!abort.signal.aborted) setError(describeError(failure))
        }
        return next
      } catch (failure) {
        if (!abort.signal.aborted) {
          setError(describeError(failure))
          if (failure instanceof ApiError && failure.status < 500) {
            pending.current = undefined
            if (failure.status === 409) setBlocked('conflict')
          } else setBlocked('uncertain')
        }
        return undefined
      } finally {
        lock.current = false
        if (!abort.signal.aborted) setBusy(false)
      }
    },
    [accept, blocked, id, refresh, reset],
  )
  const reconcile = async () => {
    const abort = controller.current
    if (!abort) return
    try {
      const next = await refresh(abort.signal)
      if (!abort.signal.aborted) {
        const request = pending.current
        const input = request?.body as { operationId?: string } | undefined
        const accepted =
          request?.path.endsWith('/turns') &&
          !!input?.operationId &&
          (input.operationId === next?.lastTurnOperationId ||
            seenTurns.current.has(input.operationId))
        pending.current = undefined
        setBlocked(undefined)
        setError(undefined)
        return { task: next, turnAccepted: !!accepted }
      }
    } catch (failure) {
      if (!abort.signal.aborted) setError(describeError(failure))
    }
  }
  return {
    task,
    entries,
    displayEntries,
    loaded,
    busy,
    blocked,
    run,
    reconcile,
    page,
    pages,
    setPage,
  }
}
