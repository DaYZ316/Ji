import { useEffect, useState } from 'react'
import { requestJson } from '@/shared/api/client'
import type { Tier } from '@/shared/api/account'

/** The account's AI entitlement and current official-credit window. */
export type AiPlan = {
  tier: Tier
  aiEnabled: boolean
  byokEnabled: boolean
  admin: boolean
  monthlyPoints: number | null
  usedPoints: number
  periodStart: string | null
  periodEnd: string | null
}

export const loadAiPlan = (signal?: AbortSignal) =>
  requestJson<AiPlan>('/api/v1/ai/plan', { signal })

/**
 * Loads the plan once per signed-in account. Header controls stay hidden while it is unknown;
 * a failed read leaves AI hidden rather than exposing an entry that the server will reject.
 */
export function useAiPlan(userId: string | undefined) {
  const [plan, setPlan] = useState<AiPlan>()
  // SessionJio is keyed by account, so the component (and this state) starts fresh per user.
  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    loadAiPlan(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setPlan(value)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPlan(undefined)
      })
    return () => controller.abort()
  }, [userId])
  return plan
}
