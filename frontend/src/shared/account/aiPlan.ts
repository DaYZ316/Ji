import { useEffect, useRef, useState } from 'react'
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
  dailyClaimedToday: boolean
  dailyClaimable: boolean
}

export type DailyBonusClaim = {
  grantedPoints: number
  alreadyClaimed: boolean
  plan: AiPlan
}

export type PointGrantType = 'FREE_WELCOME' | 'SUBSCRIPTION_MONTHLY' | 'DAILY_BONUS'

export type PointGrantStatus = 'ACTIVE' | 'DEPLETED' | 'EXPIRED' | 'INACTIVE'

export type PointsBilling = {
  inputPer1k: number
  outputPer1k: number
  minPerRequest: number
  fastFixedPoints: number
  dailyTtlDays: number
}

export type PointGrantItem = {
  id: string
  type: PointGrantType
  grantKey: string
  amount: number
  remaining: number
  used: number
  effectiveAt: string
  expiresAt: string | null
  createdAt: string
  status: PointGrantStatus
}

export type DailyPointUsage = {
  date: string
  points: number
  attempts: number
  fastAttempts: number
  inputTokens: number | null
  outputTokens: number | null
}

export type PointsLedger = {
  plan: AiPlan
  billing: PointsBilling
  grants: PointGrantItem[]
  dailyUsage: DailyPointUsage[]
  timeZone: string
}

const AI_PLAN_REFRESH_EVENT = 'ji:ai-plan-refresh'
const AI_PLAN_CHANNEL_NAME = 'ji-ai-plan'
const dismissedDailyCheckins = new Set<string>()

function openPlanChannel() {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null
  return new BroadcastChannel(AI_PLAN_CHANNEL_NAME)
}

function dismissedCheckinKey(userId: string, dayKey: string) {
  return `ji:daily-checkin-dismissed:${userId}:${dayKey}`
}

export function isDailyCheckinDismissed(userId: string, dayKey: string): boolean {
  const key = dismissedCheckinKey(userId, dayKey)
  if (dismissedDailyCheckins.has(key)) return true
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export function dismissDailyCheckin(userId: string, dayKey: string): void {
  const key = dismissedCheckinKey(userId, dayKey)
  dismissedDailyCheckins.add(key)
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, '1')
  } catch {
    /* Session storage is optional in restricted environments. */
  }
}

export function announceAiPlanRefresh(nextPlan?: AiPlan) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<AiPlan | undefined>(AI_PLAN_REFRESH_EVENT, { detail: nextPlan }),
    )
  }
  const channel = openPlanChannel()
  if (channel) {
    channel.postMessage('refresh')
    channel.close()
  }
}

export function subscribeAiPlan(listener: (plan?: AiPlan) => void) {
  if (typeof window === 'undefined') return () => {}
  const onEvent = (event: Event) => {
    listener((event as CustomEvent<AiPlan | undefined>).detail)
  }
  const onChannel = () => {
    listener(undefined)
  }
  const channel = openPlanChannel()
  window.addEventListener(AI_PLAN_REFRESH_EVENT, onEvent)
  channel?.addEventListener('message', onChannel)
  return () => {
    window.removeEventListener(AI_PLAN_REFRESH_EVENT, onEvent)
    channel?.removeEventListener('message', onChannel)
    channel?.close()
  }
}

export const loadAiPlan = (signal?: AbortSignal) =>
  requestJson<AiPlan>('/api/v1/ai/plan', { signal })

export const claimDailyBonus = (signal?: AbortSignal) =>
  requestJson<DailyBonusClaim>('/api/v1/ai/daily-bonus/claim', { method: 'POST', signal })

export const loadPointsLedger = (signal?: AbortSignal) =>
  requestJson<PointsLedger>('/api/v1/ai/points', { signal })

/**
 * Loads the plan once per signed-in account and refreshes on explicit plan events or when the
 * current Asia/Shanghai day rolls over while the tab stays open. Header controls stay hidden while
 * it is unknown; a failed read leaves AI hidden rather than exposing an entry the server rejects.
 */
export function useAiPlan(userId: string | undefined) {
  const [plan, setPlan] = useState<AiPlan>()
  const [revision, setRevision] = useState(0)
  const resetsAtRef = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    resetsAtRef.current = plan?.freeDailyResetsAt
  }, [plan?.freeDailyResetsAt])

  useEffect(() => {
    const unsubscribe = subscribeAiPlan((nextPlan) => {
      if (nextPlan) setPlan(nextPlan)
      else setRevision((value) => value + 1)
    })
    const checkDayRollover = () => {
      if (document.visibilityState === 'hidden') return
      const resetsAt = resetsAtRef.current
      if (!resetsAt) return
      const deadline = Date.parse(resetsAt)
      if (Number.isFinite(deadline) && Date.now() >= deadline) {
        setRevision((value) => value + 1)
      }
    }
    window.addEventListener('focus', checkDayRollover)
    document.addEventListener('visibilitychange', checkDayRollover)
    return () => {
      unsubscribe()
      window.removeEventListener('focus', checkDayRollover)
      document.removeEventListener('visibilitychange', checkDayRollover)
    }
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
