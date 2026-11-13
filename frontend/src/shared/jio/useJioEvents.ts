import { useEffect } from 'react'
import { ApiError, describeError } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'
import { chatEvents } from './chatApi'
import { setReplyOwner } from './replyMessages'
import { setUnread, setUnreadOwner } from './unread'

export function useJioEvents(userId: string) {
  const toast = useToast()
  useEffect(() => {
    setReplyOwner(userId)
    setUnreadOwner(userId)
    if (!userId) return
    let cursor: string | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let connection: AbortController | undefined
    let disposed = false
    let running = false
    let failures = 0
    let retryAfterMs = 0
    const connect = async () => {
      if (disposed || running || document.visibilityState === 'hidden' || !navigator.onLine) return
      running = true
      retryAfterMs = 0
      connection = new AbortController()
      try {
        await chatEvents(
          cursor,
          (event) => {
            if (disposed) return
            if (
              event.kind !== 'RESET' &&
              cursor !== undefined &&
              BigInt(event.cursor) <= BigInt(cursor)
            )
              return
            cursor = event.cursor
            failures = 0
            window.dispatchEvent(new CustomEvent('ji:jio-stream', { detail: event }))
            if (event.kind === 'NOTIFICATION' || event.kind === 'RESET') {
              if (typeof event.data.unread === 'number') setUnread(event.data.unread)
              window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
            }
            if (event.kind === 'TOOLS')
              window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
          },
          connection.signal,
        )
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) disposed = true
        else if (!connection.signal.aborted) {
          if (failure instanceof ApiError && (failure.status === 429 || failure.status === 503))
            retryAfterMs = (failure.retryAfterSeconds ?? 5) * 1000
          if (failures === 0) toast.showError({ id: 'jio-stream', error: describeError(failure) })
          failures++
        }
      } finally {
        running = false
        if (!disposed)
          timer = setTimeout(
            () => {
              void connect()
            },
            Math.max(retryAfterMs, Math.min(10000, 500 * 2 ** Math.min(failures, 4))),
          )
      }
    }
    const wake = () => {
      if (document.visibilityState === 'hidden') connection?.abort()
      else {
        clearTimeout(timer)
        void connect()
      }
    }
    void connect()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      disposed = true
      clearTimeout(timer)
      connection?.abort()
      setReplyOwner('')
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [userId, toast])
}
