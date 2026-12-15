import { useEffect, useSyncExternalStore } from 'react'
import { ApiError } from '@/shared/api/client'
import { announceNutritionUpdated } from '@/shared/nutrition/api'
import { chatEvents, readNotice } from './chatApi'
import { setUnread, setUnreadOwner, shouldSuppressNotificationUnread } from './unread'

export type JioStreamStatus = 'connecting' | 'connected' | 'degraded'

let streamStatus: JioStreamStatus = 'connecting'
const statusListeners = new Set<() => void>()

function setJioStreamStatus(next: JioStreamStatus) {
  if (streamStatus === next) return
  streamStatus = next
  statusListeners.forEach((listener) => listener())
}

function subscribeStreamStatus(listener: () => void) {
  statusListeners.add(listener)
  return () => {
    statusListeners.delete(listener)
  }
}

export function getJioStreamStatus(): JioStreamStatus {
  return streamStatus
}

export function useJioStreamStatus(): JioStreamStatus {
  return useSyncExternalStore(subscribeStreamStatus, getJioStreamStatus)
}

export function useJioEvents(userId: string) {
  useEffect(() => {
    setUnreadOwner(userId)
    if (!userId) {
      setJioStreamStatus('connecting')
      return
    }
    let cursor: string | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let hideTimer: ReturnType<typeof setTimeout> | undefined
    let connection: AbortController | undefined
    let disposed = false
    let running = false
    let failures = 0
    let retryAfterMs = 0
    let nextAllowedAt = 0
    let hadOpened = false
    let needsReconnectSync = false
    let syncedThisConnection = false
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
      syncedThisConnection = false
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
            const hadCursor = cursor !== undefined
            cursor = event.cursor
            failures = 0
            nextAllowedAt = 0
            window.dispatchEvent(new CustomEvent('ji:jio-stream', { detail: event }))
            if (event.kind === 'NOTIFICATION') {
              const isAiEdit = event.data.kind === 'AI_EDIT'
              const suppressUnread =
                !isAiEdit &&
                !event.data.read &&
                typeof event.data.id === 'string' &&
                event.data.id.length > 0 &&
                shouldSuppressNotificationUnread(event)
              if (suppressUnread && typeof event.data.id === 'string') {
                const noticeId = event.data.id
                if (typeof event.data.unread === 'number') {
                  setUnread(Math.max(0, event.data.unread - 1))
                }
                void readNotice(noticeId).catch(() => {
                  if (!disposed && typeof event.data.unread === 'number') {
                    setUnread(event.data.unread)
                  }
                })
              } else if (typeof event.data.unread === 'number') {
                setUnread(event.data.unread)
              }
              if (event.data.kind === 'MEAL_LOG' && event.data.outcome === 'COMPLETED') {
                announceNutritionUpdated()
              }
              if (isAiEdit) {
                window.dispatchEvent(new CustomEvent('ji:ai-edit-updated', { detail: event.data }))
              }
              window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
            } else if (event.kind === 'RESET') {
              if (typeof event.data.unread === 'number') setUnread(event.data.unread)
              window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
              if (hadCursor && !syncedThisConnection) {
                syncedThisConnection = true
                window.dispatchEvent(new CustomEvent('ji:jio-stream-reconnected'))
              }
            }
            if (event.kind === 'TOOLS')
              window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
          },
          connection.signal,
          () => {
            if (disposed) return
            failures = 0
            nextAllowedAt = 0
            setJioStreamStatus('connected')
            if (hadOpened && needsReconnectSync) {
              needsReconnectSync = false
              syncedThisConnection = true
              window.dispatchEvent(new CustomEvent('ji:jio-stream-reconnected'))
            }
            hadOpened = true
          },
        )
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) {
          disposed = true
          setJioStreamStatus('connecting')
        } else if (!connection.signal.aborted) {
          if (failure instanceof ApiError && (failure.status === 429 || failure.status === 503)) {
            retryAfterMs = (failure.retryAfterSeconds ?? 5) * 1000
            nextAllowedAt = Math.max(nextAllowedAt, Date.now() + retryAfterMs)
          }
          failures++
          if (failures >= 2) {
            setJioStreamStatus('degraded')
          }
        }
      } finally {
        running = false
        if (!disposed) {
          if (hadOpened) {
            needsReconnectSync = true
          }
          if (document.visibilityState !== 'hidden' && failures < 2) {
            setJioStreamStatus('connecting')
          }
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
    const onOffline = () => {
      if (hadOpened) {
        needsReconnectSync = true
      }
      connection?.abort()
    }
    void connect()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    window.addEventListener('offline', onOffline)
    return () => {
      disposed = true
      clearTimeout(timer)
      clearTimeout(hideTimer)
      connection?.abort()
      setJioStreamStatus('connecting')
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      window.removeEventListener('offline', onOffline)
    }
  }, [userId])
}
