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
    let hideTimer: ReturnType<typeof setTimeout> | undefined
    let connection: AbortController | undefined
    let disposed = false
    let running = false
    let failures = 0
    let retryAfterMs = 0
    let nextAllowedAt = 0
    const schedule = (delay: number) => {
      clearTimeout(timer)
      if (disposed) return
      timer = setTimeout(
        () => {
          timer = undefined
          void connect()
        },
        Math.max(0, delay),
      )
    }
    const connect = async () => {
      if (disposed || running || document.visibilityState === 'hidden' || !navigator.onLine) return
      const wait = nextAllowedAt - Date.now()
      if (wait > 0) {
        schedule(wait)
        return
      }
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
            nextAllowedAt = 0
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
          if (failure instanceof ApiError && (failure.status === 429 || failure.status === 503)) {
            retryAfterMs = (failure.retryAfterSeconds ?? 5) * 1000
            nextAllowedAt = Math.max(nextAllowedAt, Date.now() + retryAfterMs)
          }
          if (failures === 0) toast.showError({ id: 'jio-stream', error: describeError(failure) })
          failures++
        }
      } finally {
        running = false
        if (!disposed) {
          const backoff = Math.min(10000, 500 * 2 ** Math.min(failures, 4))
          schedule(Math.max(retryAfterMs, nextAllowedAt - Date.now(), backoff))
        }
      }
    }
    const wake = () => {
      if (document.visibilityState === 'hidden') {
        clearTimeout(hideTimer)
        hideTimer = setTimeout(() => {
          hideTimer = undefined
          if (document.visibilityState === 'hidden') connection?.abort()
        }, 15000)
      } else {
        clearTimeout(hideTimer)
        hideTimer = undefined
        if (running) return
        const remaining = nextAllowedAt - Date.now()
        if (remaining > 0) schedule(remaining)
        else {
          clearTimeout(timer)
          void connect()
        }
      }
    }
    void connect()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      disposed = true
      clearTimeout(timer)
      clearTimeout(hideTimer)
      connection?.abort()
      setReplyOwner('')
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [userId, toast])
}
