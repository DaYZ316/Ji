import { requestJson } from '@/shared/api/client'
import type { Settings } from './AiSettings'

export type Source = 'BUILTIN' | 'BYOK'
export type QuotaStatus =
  'OK' | 'NO_SUBSCRIPTION' | 'AUTH_FAILED' | 'UNSUPPORTED' | 'UNAVAILABLE' | 'CONSOLE_AUTH_REQUIRED'
export type QuotaWindow = {
  key: string
  label: string | null
  model: string | null
  remainingPercent: number | null
  usedPercent: number | null
  resetsAt: string | null
  unlimited: boolean
  limited: boolean
}
export type QuotaView = {
  connectionId: string
  provider: string | null
  status: QuotaStatus
  plan: string | null
  windows: QuotaWindow[]
  checkedAt: string
  attemptedAt: string
  stale: boolean
  consoleUrl: string | null
  balances?: { currency: string; remaining: string; granted: string | null; paid: string | null }[]
}
export type UsagePeriod = 'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS'
export type SourceUsage = {
  source: Source
  attempts: number
  successes: number
  failures: number
  inputTokens: number | null
  outputTokens: number | null
  limit: number | null
}
export type ModelUsage = {
  model: string
  attempts: number
  successes: number
  failures: number
  inputTokens: number | null
  outputTokens: number | null
}
export type ConnectionUsage = {
  key: string
  connectionId: string | null
  name: string
  provider: string
  source: Source
  deleted: boolean
  current: boolean
  attempts: number
  successes: number
  failures: number
  inputTokens: number | null
  outputTokens: number | null
  models: ModelUsage[]
}
export type UsageSummary = {
  period: UsagePeriod
  from: string
  to: string
  timeZone: string
  sources: SourceUsage[]
  connections: ConnectionUsage[]
  detailFrom: string | null
  tokensIncomplete: boolean
}

export async function loadQuotaViews(settings: Settings, refresh: boolean, signal: AbortSignal) {
  return Promise.all(
    settings.connections.map(async (connection) => {
      try {
        const view = await requestJson<QuotaView>(
          '/api/v1/ai/connections/' + connection.id + '/quota' + (refresh ? '?refresh=true' : ''),
          { signal, timeoutMs: 10000 },
        )
        return [connection.id, view] as const
      } catch {
        return [connection.id, null] as const
      }
    }),
  )
}

export function mergeQuotas(
  current: Record<string, QuotaView>,
  results: readonly (readonly [string, QuotaView | null])[],
) {
  const next = { ...current }
  for (const [id, view] of results) {
    if (view) next[id] = view
    else if (next[id]) next[id] = { ...next[id], stale: true }
    else {
      const now = new Date().toISOString()
      next[id] = {
        connectionId: id,
        provider: null,
        status: 'UNAVAILABLE',
        plan: null,
        windows: [],
        checkedAt: now,
        attemptedAt: now,
        stale: false,
        consoleUrl: null,
      }
    }
  }
  return next
}

export function loadUsageSummary(period: UsagePeriod, signal: AbortSignal) {
  return requestJson<UsageSummary>('/api/v1/ai/usage/summary?period=' + period, { signal })
}

/** A monotonically increasing token; only the newest request may apply its result. */
export function createRequestGate() {
  let current = 0
  return {
    begin: () => ++current,
    accept: (token: number) => token === current,
  }
}

type VisibilitySource = Pick<
  Document,
  'visibilityState' | 'addEventListener' | 'removeEventListener'
>

/** Loads now and again whenever the page becomes visible. */
export function startVisibilityRefresh(load: () => void, source: VisibilitySource) {
  load()
  const onVisibility = () => {
    if (source.visibilityState === 'visible') load()
  }
  source.addEventListener('visibilitychange', onVisibility)
  return () => source.removeEventListener('visibilitychange', onVisibility)
}

/** Loads now, then every interval while visible; returning from hidden loads immediately. */
export function startPolling(
  load: () => void,
  source: VisibilitySource,
  intervalMs = 60000,
  timers: Pick<typeof globalThis, 'setInterval' | 'clearInterval'> = globalThis,
) {
  load()
  const timer = timers.setInterval(() => {
    if (source.visibilityState === 'visible') load()
  }, intervalMs)
  const onVisibility = () => {
    if (source.visibilityState === 'visible') load()
  }
  source.addEventListener('visibilitychange', onVisibility)
  return () => {
    timers.clearInterval(timer)
    source.removeEventListener('visibilitychange', onVisibility)
  }
}
