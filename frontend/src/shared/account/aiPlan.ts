import { useEffect, useState } from 'react'
import { requestJson } from '@/shared/api/client'
import type { Tier } from '@/shared/api/account'

/** The account's AI entitlement and current official-credit pools. */
export type AiPlan = {
  tier: Tier
  aiEnabled: boolean
  officialEnabled: boolean
  byokEnabled: boolean
  usesPoints: boolean
  admin: boolean
  totalPoints: number | null
  baseRemainingPoints: number | null
  baseTotalPoints: number | null
  dailyRemainingPoints: number
  dailyGrantPoints: number
  dailyTtlDays: number
  nextDailyExpiryAt: string | null
  monthlyPoints: number | null
  usedPoints: number
  periodStart: string | null
  periodEnd: string | null
  fastAiEnabled: boolean
  freeDailyFastLimit: number
  freeDailyFastUsed: number
  freeDailyResetsAt: string | null
  fastFixedPoints: number
}

const AI_PLAN_REFRESH_EVENT = 'ji:ai-plan-refresh'

export function announceAiPlanRefresh() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AI_PLAN_REFRESH_EVENT))
  }
}

export const loadAiPlan = (signal?: AbortSignal) =>
  requestJson<AiPlan>('/api/v1/ai/plan', { signal })

/**
 * Loads the plan once per signed-in account and refreshes on explicit plan events. Header controls
 * stay hidden while it is unknown; a failed read leaves AI hidden rather than exposing an entry
 * that the server will reject.
 */
export function useAiPlan(userId: string | undefined) {
  const [plan, setPlan] = useState<AiPlan>()
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const onRefresh = () => setRevision((value) => value + 1)
    window.addEventListener(AI_PLAN_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(AI_PLAN_REFRESH_EVENT, onRefresh)
  }, [])

  // SessionJio is keyed by account, so the component (and this state) starts fresh per user.
  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    loadAiPlan(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setPlan(value)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPlan((current) => current ?? undefined)
      })
    return () => controller.abort()
  }, [userId, revision])
  return userId ? plan : undefined
}
