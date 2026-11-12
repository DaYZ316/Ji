import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { getLocale } from '@/shared/i18n/i18n'
import { taskPath, taskWrite, type JioTask, type Entry, type Slice } from './jioApi'
import type { ChatEvent } from '@/shared/jio/chatApi'
import { createChatTextBatch, replaceChatEntry } from './chatTextBatch'
import { replyChannel, replyKey } from '@/shared/jio/replyMessages'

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
        if (entry.kind === 'ASSISTANT' && typeof entry.content !== 'string')
          replyChannel(replyKey(id, entry.id)).publish(
            entry.content.rationale ?? '',
            entry.content.streamState,
            false,
            entry.content,
          )
        if (entry.kind === 'USER' && entry.operationId) seenTurns.current.add(entry.operationId)
        const local = live.current.get(entry.id)
        if (
          local &&
          typeof entry.content !== 'string' &&
          typeof local.content !== 'string' &&
          (entry.content.revision !== undefined && local.content.revision !== undefined
            ? entry.content.revision >= local.content.revision
            : entry.content.streamState !== 'STREAMING' ||
              (entry.content.rationale?.length ?? 0) >= (local.content.rationale?.length ?? 0))
        )
          live.current.delete(entry.id)
      }
      const merged = new Map(timeline.items.map((entry) => [entry.id, entry]))
      if (page === 0) live.current.forEach((entry) => merged.set(entry.id, entry))
      setEntries((old) => {
        const previousEntries = new Map(old.map((entry) => [entry.id, entry]))
        const nextEntries = [
          ...new Map(
            [...(accumulate && page === 0 ? old : []), ...merged.values()].map((entry) => [
              entry.id,
              entry,
            ]),
          ).values(),
        ]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
          .map((entry) => {
            const before = previousEntries.get(entry.id)
            if (
              before?.kind === 'ASSISTANT' &&
              entry.kind === 'ASSISTANT' &&
              typeof before.content !== 'string' &&
              typeof entry.content !== 'string'
            ) {
              const beforeText = before.content.rationale
              const nextText = entry.content.rationale
              const beforeMeta = {
                ...before.content,
                rationale: undefined,
                reasoning: undefined,
                revision: undefined,
              }
              const nextMeta = {
                ...entry.content,
                rationale: undefined,
                reasoning: undefined,
                revision: undefined,
              }
              if (JSON.stringify(beforeMeta) === JSON.stringify(nextMeta)) return before
              return { ...entry, content: { ...entry.content, rationale: beforeText ?? nextText } }
            }
            return before && JSON.stringify(before) === JSON.stringify(entry) ? before : entry
          })
        return nextEntries.length === old.length &&
          nextEntries.every((entry, i) => entry === old[i])
          ? old
          : nextEntries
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
    const batch = createChatTextBatch((event) => {
      if (event.kind === 'RESET') live.current.clear()
      if (event.kind === 'TEXT' && event.data.entryId && event.data.createdAt) {
        const channel = replyChannel(replyKey(id, event.data.entryId))
        channel.publish(event.data.text ?? '', event.data.streamState, true, event.data)
        if (channel.get()?.state !== (event.data.streamState ?? 'COMPLETE')) return
        if (
          event.data.revision !== undefined &&
          channel.get()?.sourceRevision !== event.data.revision
        )
          return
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
            reasoning: event.data.reasoning,
            revision: event.data.revision,
          },
        }
        live.current.set(entry.id, entry)
        if (page === 0)
          setEntries((old) => {
            const before = old.find((item) => item.id === entry.id)
            if (!before) return replaceChatEntry(old, entry)
            if (
              typeof before.content !== 'string' &&
              typeof entry.content !== 'string' &&
              before.content.streamState !== entry.content.streamState
            )
              return replaceChatEntry(old, {
                ...entry,
                content: { ...entry.content, rationale: before.content.rationale },
              })
            return old
          })
      } else if (!streamTimer)
        streamTimer = setTimeout(() => {
          streamTimer = undefined
          onFocus()
        }, 150)
    })
    const onStream = (raw: Event) => {
      const event = (raw as CustomEvent<ChatEvent>).detail
      if (event.kind !== 'RESET' && event.taskId !== id) return
      batch.push(event)
    }
    const onVisibility = () => {
      if (document.hidden) batch.flush()
    }
    globalThis.document?.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)
    window.addEventListener('ji:jio-task-updated', onFocus)
    window.addEventListener('ji:jio-stream', onStream)
    return () => {
      abort.abort()
      batch.dispose()
      globalThis.document?.removeEventListener('visibilitychange', onVisibility)
      clearTimeout(timer)
      clearTimeout(streamTimer)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('ji:jio-task-updated', onFocus)
      window.removeEventListener('ji:jio-stream', onStream)
    }
  }, [refresh, task?.processing, active, id, page])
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
  return { task, entries, loaded, busy, blocked, run, reconcile, page, pages, setPage }
}
