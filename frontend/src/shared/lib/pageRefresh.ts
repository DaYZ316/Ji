import { useEffect, useRef } from 'react'
import { announceAiPlanRefresh } from '@/shared/account/aiPlan'
import { invalidateAllQueries, waitForInFlightQueries } from '@/shared/api/queryCache'

export const PULL_REFRESH_EVENT = 'ji:pull-refresh'

type RefreshHandler = () => void | Promise<unknown>

const handlers = new Set<RefreshHandler>()
let activeRefresh: Promise<void> | null = null

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function registerPullRefresh(handler: RefreshHandler): () => void {
  handlers.add(handler)
  return () => {
    handlers.delete(handler)
  }
}

export function usePullRefresh(handler: RefreshHandler): void {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  }, [handler])

  useEffect(() => {
    return registerPullRefresh(() => latest.current())
  }, [])
}

export function triggerPageRefresh(): Promise<void> {
  if (activeRefresh) return activeRefresh

  activeRefresh = (async () => {
    invalidateAllQueries()

    const handlerPromises: Promise<unknown>[] = []
    for (const handler of [...handlers]) {
      try {
        const result = handler()
        if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
          handlerPromises.push(Promise.resolve(result))
        }
      } catch {
        // Individual handlers surface request errors via their own toast notifications.
      }
    }

    announceAiPlanRefresh()

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
      window.dispatchEvent(new CustomEvent(PULL_REFRESH_EVENT))
    }

    // Give React effects triggered by the events a brief window to enqueue fetchQuery requests.
    await delay(60)

    await Promise.race([
      Promise.allSettled([...handlerPromises, waitForInFlightQueries({ maxWaitMs: 5000 })]),
      delay(6000),
    ])
  })().finally(() => {
    activeRefresh = null
  })

  return activeRefresh
}
