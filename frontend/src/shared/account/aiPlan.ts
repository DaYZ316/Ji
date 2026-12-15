import { useEffect, useRef, useState } from 'react'
import { ApiError, requestJson } from '@/shared/api/client'
import { fetchQuery, invalidateTags, readQuery, writeQuery } from '@/shared/api/queryCache'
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
  cycleDays: number
  topupRemainingPoints: number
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

export type PointGrantType = 'FREE_WELCOME' | 'SUBSCRIPTION_MONTHLY' | 'DAILY_BONUS' | 'TOPUP_PACK'

export type PointGrantStatus = 'ACTIVE' | 'DEPLETED' | 'EXPIRED' | 'INACTIVE'

export type PointsBilling = {
  inputPer1k: number
  outputPer1k: number
  minPerRequest: number
  fastFixedPoints: number
  dailyTtlDays: number
  cycleDays: number
}

export type PointRedemptionResult = {
  grantedPoints: number
  codeMask: string
  plan: AiPlan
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

const AI_PLAN_KEY = '/api/v1/ai/plan'
const AI_PLAN_STALE_MS = 60_000
const AI_PLAN_TAGS = ['account', 'account:ai-plan'] as const
const AI_PLAN_TIMEOUT_MS = 15_000
const AI_PLAN_RETRY_DELAYS_MS = [1500, 3000, 6000, 12_000, 20_000] as const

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

export function isRetryableAiPlanError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') return false
  if (error instanceof ApiError) {
    return error.status === 408 || error.status === 429 || error.status >= 500
  }
  return true
}

/** Writes an already-fetched plan into the shared cache and updates same-tab listeners. */
export function syncAiPlanCache(nextPlan: AiPlan) {
  writeQuery(AI_PLAN_KEY, nextPlan, { staleMs: AI_PLAN_STALE_MS, tags: AI_PLAN_TAGS })
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<AiPlan | undefined>(AI_PLAN_REFRESH_EVENT, { detail: nextPlan }),
    )
  }
}

export function announceAiPlanRefresh(nextPlan?: AiPlan) {
  if (nextPlan) {
    writeQuery(AI_PLAN_KEY, nextPlan, { staleMs: AI_PLAN_STALE_MS, tags: AI_PLAN_TAGS })
  } else {
    invalidateTags(['account:ai-plan'])
  }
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
    listener((event as CustomEvent<AiPlan | undefined>).detail ?? undefined)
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
  requestJson<AiPlan>(AI_PLAN_KEY, { signal, timeoutMs: AI_PLAN_TIMEOUT_MS })

export const claimDailyBonus = (signal?: AbortSignal) =>
  requestJson<DailyBonusClaim>('/api/v1/ai/daily-bonus/claim', { method: 'POST', signal })

export const loadPointsLedger = (signal?: AbortSignal) =>
  requestJson<PointsLedger>('/api/v1/ai/points', { signal })

export const redeemPointCode = (code: string, signal?: AbortSignal) =>
  requestJson<PointRedemptionResult>('/api/v1/ai/points/redeem', {
    method: 'POST',
    body: JSON.stringify({ code }),
    signal,
  })

/**
 * Loads the plan once per signed-in account, shares it via queryCache, retries transient failures
 * with bounded backoff, and refreshes on focus/visibility/online recovery or Asia/Shanghai day
 * rollover. Header controls stay hidden while unknown; a failed read leaves AI hidden rather than
 * exposing an entry the server rejects.
 */
export function useAiPlan(userId: string | undefined) {
  const [plan, setPlan] = useState<AiPlan | undefined>(() =>
    userId ? readQuery<AiPlan>(AI_PLAN_KEY)?.data : undefined,
  )
  const [revision, setRevision] = useState(0)
  const planRef = useRef<AiPlan | undefined>(plan)
  const resetsAtRef = useRef<string | null | undefined>(plan?.freeDailyResetsAt)
  const retryCountRef = useRef(0)
  const forceNextRef = useRef(false)

  useEffect(() => {
    planRef.current = userId ? plan : undefined
    resetsAtRef.current = userId ? plan?.freeDailyResetsAt : undefined
  }, [plan, userId])

  useEffect(() => {
    const unsubscribe = subscribeAiPlan((nextPlan) => {
      if (nextPlan) {
        retryCountRef.current = 0
        setPlan(nextPlan)
      } else {
        forceNextRef.current = true
        retryCountRef.current = 0
        setRevision((value) => value + 1)
      }
    })
    const recoverOrCheckRollover = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      if (!planRef.current) {
        retryCountRef.current = 0
        setRevision((value) => value + 1)
        return
      }
      const resetsAt = resetsAtRef.current
      if (!resetsAt) return
      const deadline = Date.parse(resetsAt)
      if (Number.isFinite(deadline) && Date.now() >= deadline) {
        forceNextRef.current = true
        setRevision((value) => value + 1)
      }
    }
    const onOnline = () => {
      if (!planRef.current) {
        retryCountRef.current = 0
        setRevision((value) => value + 1)
      }
    }
    window.addEventListener('focus', recoverOrCheckRollover)
    document.addEventListener('visibilitychange', recoverOrCheckRollover)
    window.addEventListener('online', onOnline)
    return () => {
      unsubscribe()
      window.removeEventListener('focus', recoverOrCheckRollover)
      document.removeEventListener('visibilitychange', recoverOrCheckRollover)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  // SessionJio is keyed by account, so the component (and this state) starts fresh per user.
  useEffect(() => {
    if (!userId) return
    const force = forceNextRef.current
    forceNextRef.current = false
    if (revision === 0 && !force && readQuery<AiPlan>(AI_PLAN_KEY)?.fresh) return
    const controller = new AbortController()
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    fetchQuery(AI_PLAN_KEY, (signal) => loadAiPlan(signal), {
      staleMs: AI_PLAN_STALE_MS,
      tags: AI_PLAN_TAGS,
      signal: controller.signal,
      force,
    })
      .then((value) => {
        if (controller.signal.aborted) return
        retryCountRef.current = 0
        setPlan(value)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const cached = readQuery<AiPlan>(AI_PLAN_KEY)?.data
        if (cached) {
          setPlan((current) => current ?? cached)
          return
        }
        setPlan((current) => current ?? undefined)
        if (
          !planRef.current &&
          isRetryableAiPlanError(error) &&
          retryCountRef.current < AI_PLAN_RETRY_DELAYS_MS.length
        ) {
          const delay = AI_PLAN_RETRY_DELAYS_MS[retryCountRef.current++]
          retryTimer = setTimeout(() => {
            if (!controller.signal.aborted) setRevision((value) => value + 1)
          }, delay)
        }
      })
    return () => {
      controller.abort()
      if (retryTimer !== undefined) clearTimeout(retryTimer)
    }
  }, [userId, revision])
  return userId ? (plan ?? readQuery<AiPlan>(AI_PLAN_KEY)?.data) : undefined
}
