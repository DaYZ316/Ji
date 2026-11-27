import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { getLocale } from '@/shared/i18n/i18n'
import { type Entry, type JioTask, type Slice, taskPath, taskWrite } from './jioApi'
import type { ChatEvent } from '@/shared/jio/chatApi'
import { replyChannel, replyKey } from '@/shared/jio/replyMessages'

/** Loads the task and its saved entries; no reply streaming or animation state lives here. */
export function useJioTask(
  id: string,
  active = true,
  accumulate = false,
  onSnapshot?: (task: JioTask, entries: Entry[]) => void,
  liveConnected = false,
) {
  const [task, setTask] = useState<JioTask>()
  const [saved, setSaved] = useState<{ operationId?: string | null; entries: Entry[] }>({
    entries: [],
  })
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
  const seenTurns = useRef(new Set<string>())
  const refreshSequence = useRef(0)
  const liveConnectedRef = useRef(liveConnected)
  const scheduleRef = useRef<(() => void) | undefined>(undefined)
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
      if (
        before &&
        next.version === before.version &&
        next.processing === before.processing &&
        next.displayState === before.displayState &&
        next.errorCode === before.errorCode
      )
        return
      if (!before || next.version >= before.version) {
        current.current = next
        setTask(next)
      }
    },
    [id],
  )
  const refresh = useCallback(
    async (signal: AbortSignal) => {
      const sequence = ++refreshSequence.current
      const [next, timeline] = await Promise.all([
        requestJson<JioTask>(taskPath(id), { signal }),
        requestJson<Slice<Entry>>(taskPath(id, 'entries') + '?page=' + page, { signal }),
      ])
      if (
        signal.aborted ||
        sequence !== refreshSequence.current ||
        (current.current && next.version < current.current.version)
      )
        return
      onSnapshot?.(next, timeline.items)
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
        if (entry.kind === 'ASSISTANT' && typeof entry.content !== 'string')
          replyChannel(replyKey(id, entry.id)).publish(
            entry.content.rationale ?? '',
            entry.content.streamState,
            false,
            entry.content,
          )
        if (entry.kind === 'USER' && entry.operationId) seenTurns.current.add(entry.operationId)
      }
      const merged = new Map(timeline.items.map((entry) => [entry.id, entry]))
      const boundary = oldestEntry(timeline.items)
      setSaved((old) => {
        const sameOperation = old.operationId === next.lastTurnOperationId
        const source =
          accumulate && page === 0 && sameOperation
            ? [
                ...old.entries.filter(
                  (entry) => merged.has(entry.id) || isOlderThan(entry, boundary),
                ),
                ...merged.values(),
              ]
            : [...merged.values()]
        const nextEntries = [...new Map(source.map((entry) => [entry.id, entry])).values()].sort(
          (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
        )
        const previousEntries = new Map(old.entries.map((entry) => [entry.id, entry]))
        const mergedEntries = nextEntries.map((entry) => {
          const before = previousEntries.get(entry.id)
          return before && JSON.stringify(before) === JSON.stringify(entry) ? before : entry
        })
        return sameOperation &&
          mergedEntries.length === old.entries.length &&
          mergedEntries.every((entry, index) => entry === old.entries[index])
          ? old
          : { operationId: next.lastTurnOperationId, entries: mergedEntries }
      })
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
    [id, page, accept, accumulate, onSnapshot],
  )
  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let eventTimer: ReturnType<typeof setTimeout> | undefined
    let inFlight = false
    let rerun = false
    let failures = 0
    let authStopped = false
    const clearTimer = () => {
      if (timer !== undefined) {
        clearTimeout(timer)
        timer = undefined
      }
    }
    const schedule = () => {
      clearTimer()
      if (abort.signal.aborted || authStopped || inFlight || !current.current?.processing) return
      const delay =
        failures > 0
          ? Math.min(15000, 3000 * 2 ** (failures - 1))
          : liveConnectedRef.current
            ? 15000
            : 1500
      timer = setTimeout(() => {
        timer = undefined
        void poll()
      }, delay)
    }
    const poll = async () => {
      if (abort.signal.aborted || authStopped) return
      if (inFlight) {
        rerun = true
        return
      }
      clearTimer()
      inFlight = true
      try {
        await refresh(abort.signal)
        failures = 0
      } catch (failure) {
        if (!abort.signal.aborted) {
          setError(describeError(failure))
          if (failure instanceof ApiError && failure.status === 401) authStopped = true
          else failures++
        }
      } finally {
        inFlight = false
        if (!abort.signal.aborted) {
          setLoaded(true)
          if (rerun && !authStopped) {
            rerun = false
            void poll()
          } else schedule()
        }
      }
    }
    scheduleRef.current = schedule
    void poll()
    const onFocus = () => {
      if (!lock.current) void poll()
    }
    const onStream = (raw: Event) => {
      const event = (raw as CustomEvent<ChatEvent>).detail
      if (event.kind === 'TEXT') return
      if (event.kind !== 'RESET' && event.taskId !== id) return
      clearTimeout(eventTimer)
      eventTimer = setTimeout(onFocus, 150)
    }
    window.addEventListener('focus', onFocus)
    window.addEventListener('ji:jio-task-updated', onFocus)
    window.addEventListener('ji:jio-stream', onStream)
    return () => {
      if (scheduleRef.current === schedule) scheduleRef.current = undefined
      abort.abort()
      clearTimer()
      clearTimeout(eventTimer)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('ji:jio-task-updated', onFocus)
      window.removeEventListener('ji:jio-stream', onStream)
    }
  }, [refresh, active, id, page])
  useEffect(() => {
    liveConnectedRef.current = liveConnected
    if (!active) return
    scheduleRef.current?.()
  }, [task?.processing, liveConnected, active])
  const run = useCallback(
    async (action: string, method: string, body: unknown) => {
      const abort = controller.current
      if (!abort || abort.signal.aborted || lock.current || blocked) return undefined
      lock.current = true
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
    [accept, blocked, id, refresh],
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
          (request?.path.endsWith('/turns') || request?.path.endsWith('/resubmit')) &&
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
    entries: saved.operationId === task?.lastTurnOperationId ? saved.entries : [],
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

function isOlderThan(entry: Entry, boundary?: Entry) {
  return (
    !boundary ||
    entry.createdAt < boundary.createdAt ||
    (entry.createdAt === boundary.createdAt && entry.id < boundary.id)
  )
}

function oldestEntry(entries: Entry[]) {
  return entries.reduce<Entry | undefined>(
    (oldest, entry) => (!oldest || isOlderThan(entry, oldest) ? entry : oldest),
    undefined,
  )
}
