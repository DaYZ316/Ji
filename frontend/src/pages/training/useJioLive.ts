import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api/client'
import { replyChannel, replyKey } from '@/shared/jio/replyMessages'
import { taskLive } from './jioApi'
import { applyLive, clearLive, liveReplies, subscribeLiveMeta, type LiveReply } from './liveReplies'

/** Keeps one task live stream while the turn runs; saved entries remain the fallback. */
export function useJioLive(id: string, active: boolean, operation: string | null | undefined) {
  const [entries, setEntries] = useState<LiveReply[]>(() => liveReplies())
  useEffect(() => subscribeLiveMeta(() => setEntries(liveReplies())), [])
  useEffect(() => {
    return () => clearLive()
  }, [id])
  useEffect(() => {
    if (!active || !operation) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    let failures = 0
    const connect = async () => {
      try {
        await taskLive(
          id,
          (event) => {
            if (abort.signal.aborted) return
            applyLive(event)
            if (event.type === 'reasoning' || event.type === 'snapshot' || event.type === 'done') {
              const channel = replyChannel(replyKey(id, event.entryId))
              channel.publish(
                event.type === 'reasoning' ? (channel.get()?.text ?? '') : event.text,
                event.type === 'reasoning' ? (channel.get()?.state ?? 'STREAMING') : event.state,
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
        failures++
      }
      if (stopped || abort.signal.aborted) return
      timer = setTimeout(
        () => {
          void connect()
        },
        Math.min(5000, 400 * 2 ** Math.min(failures, 4)),
      )
    }
    void connect()
    return () => {
      stopped = true
      abort.abort()
      clearTimeout(timer)
    }
  }, [id, active, operation])
  return entries
}
