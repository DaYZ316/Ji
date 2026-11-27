import { getAuthState, requestJson, subscribeAuth } from '@/shared/api/client'

export type AiQuotaStatus =
  'OK' | 'NO_SUBSCRIPTION' | 'AUTH_FAILED' | 'UNSUPPORTED' | 'UNAVAILABLE' | 'CONSOLE_AUTH_REQUIRED'

export type AiQuotaWindow = {
  key: string
  label: string | null
  model: string | null
  remainingPercent: number | null
  usedPercent: number | null
  resetsAt: string | null
  unlimited: boolean
  limited: boolean
}

export type AiQuotaBalance = {
  currency: string
  remaining: string
  granted: string | null
  paid: string | null
}

export type AiQuotaView = {
  connectionId: string
  provider: string | null
  status: AiQuotaStatus
  plan: string | null
  windows: AiQuotaWindow[]
  checkedAt: string
  attemptedAt: string
  stale: boolean
  consoleUrl: string | null
  balances?: AiQuotaBalance[]
}

const cache = new Map<string, AiQuotaView>()

const cacheKey = (userId: string, connectionId: string) => userId + ':' + connectionId

export function readCachedAiQuota(userId: string, connectionId: string): AiQuotaView | undefined {
  if (!userId || !connectionId) return undefined
  return cache.get(cacheKey(userId, connectionId))
}

export function writeCachedAiQuota(userId: string, connectionId: string, view: AiQuotaView): void {
  if (!userId || !connectionId) return
  cache.set(cacheKey(userId, connectionId), view)
}

export function fetchPersonalAiQuota(
  connectionId: string,
  refresh: boolean,
  signal: AbortSignal,
): Promise<AiQuotaView> {
  return requestJson<AiQuotaView>(
    '/api/v1/ai/connections/' +
      encodeURIComponent(connectionId) +
      '/quota?refresh=' +
      String(refresh),
    { signal, timeoutMs: 10000 },
  )
}

export function isExhaustedAiQuota(view: AiQuotaView | null | undefined): boolean {
  if (!view) return false
  if (view.status === 'AUTH_FAILED') return true
  if (
    view.windows.some(
      (window) =>
        !window.unlimited && window.remainingPercent !== null && window.remainingPercent <= 0,
    )
  ) {
    return true
  }
  if (
    view.balances?.some((balance) => {
      const amount = Number(balance.remaining)
      return Number.isFinite(amount) && amount <= 0
    })
  ) {
    return true
  }
  return false
}

export function isLowAiQuota(view: AiQuotaView | null | undefined): boolean {
  if (!view || isExhaustedAiQuota(view)) return false
  return view.windows.some(
    (window) =>
      window.limited ||
      (!window.unlimited && window.remainingPercent !== null && window.remainingPercent <= 20),
  )
}

subscribeAuth(() => {
  if (getAuthState().status === 'anonymous') cache.clear()
})
