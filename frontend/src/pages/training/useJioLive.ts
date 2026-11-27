import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/shared/api/client'
import { replyChannel, replyKey } from '@/shared/jio/replyMessages'
import { isAgentOrigin } from '@/shared/jio/agentOrigins'
import { type Entry, type JioTask, taskLive } from './jioApi'
import {
  applyLive,
  clearLive,
  liveReplies,
  type LiveReply,
  pruneSavedReplies,
  subscribeLiveMeta,
  syncSavedReplies,
} from './liveReplies'

const seenOperations = new Set<string>()

/** Keeps one task live stream while the turn runs; saved entries remain the fallback. */
export function useJioLive(id: string, active: boolean) {
  const [connection, setConnection] = useState<{ operation: string | null }>()
  const [entries, setEntries] = useState<LiveReply[]>(() => liveReplies())
  const initialized = useRef(false)
  const recovered = useRef<string | null>(null)
  useEffect(() => subscribeLiveMeta(() => setEntries(liveReplies())), [])
  useEffect(() => {
    return () => {
      initialized.current = false
      recovered.current = null
      clearLive()
    }
  }, [id, active])
  const acceptSaved = useCallback(
    (task: JioTask, saved: Entry[]) => {
      if (!active || task.id !== id) return
      const operation = task.processing ? task.operationId : null
      const initial = !initialized.current
      const currentOperation = task.operationId ?? task.lastTurnOperationId
      const freshOperation =
        initial &&
        currentOperation &&
        isAgentOrigin(currentOperation) &&
        !seenOperations.has(currentOperation)
          ? currentOperation
          : undefined
      if (initial) recovered.current = freshOperation ? null : (operation ?? null)
      initialized.current = true
      if (currentOperation) {
        seenOperations.add(currentOperation)
        if (seenOperations.size > 200) seenOperations.delete(seenOperations.values().next().value!)
      }
      syncSavedReplies(saved, initial, freshOperation)
      pruneSavedReplies(saved, currentOperation)
      setConnection((before) =>
        !initial && before?.operation === operation ? before : { operation },
      )
    },
    [id, active],
  )
  useEffect(() => {
    const operation = connection?.operation
    if (!active || !operation || !initialized.current) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    let failures = 0
    let retryAfterMs = 0
    const connect = async () => {
      retryAfterMs = 0
      try {
        await taskLive(
          id,
          (event) => {
            if (abort.signal.aborted) return
            const snap = event.type === 'snapshot' && recovered.current === operation
            applyLive(event, snap)
            if (snap) recovered.current = null
            if (event.type === 'append' && event.text.length > 0) {
              const channel = replyChannel(replyKey(id, event.entryId))
              const current = channel.get()
              if (current?.reasoning?.state === 'STREAMING')
                channel.publish(current.text, current.state, true, {
                  reasoning: { ...current.reasoning, state: 'COMPLETE' },
                })
            }
            if (event.type === 'reasoning' || event.type === 'snapshot' || event.type === 'done') {
              const channel = replyChannel(replyKey(id, event.entryId))
              const current = channel.get()
              if (event.type === 'reasoning' && current && current.state !== 'STREAMING') return
              channel.publish(
                event.type === 'reasoning' ? (current?.text ?? '') : event.text,
                event.type === 'reasoning' ? (current?.state ?? 'STREAMING') : event.state,
                true,
                { reasoning: event.reasoning },
              )
            }
          },
          abort.signal,
        )
        failures = 0
      } catch (failure) {
        if (abort.signal.aborted || stopped) return
        if (failure instanceof ApiError && failure.status === 404) {
          stopped = true
          return
        }
        if (failure instanceof ApiError && (failure.status === 429 || failure.status === 503))
          retryAfterMs = (failure.retryAfterSeconds ?? 5) * 1000
        failures++
      }
      if (stopped || abort.signal.aborted) return
      timer = setTimeout(
        () => {
          void connect()
        },
        Math.max(retryAfterMs, Math.min(5000, 400 * 2 ** Math.min(failures, 4))),
      )
    }
    void connect()
    return () => {
      stopped = true
      abort.abort()
      clearTimeout(timer)
    }
  }, [id, active, connection])
  return { entries, acceptSaved }
}
