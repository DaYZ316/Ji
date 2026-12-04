import { useEffect, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

function historyMonthNow() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function historyDayNow() {
  const now = new Date()
  return `${historyMonthNow()}-${String(now.getDate()).padStart(2, '0')}`
}

function historyCachePolicy(path: string) {
  if (!path.startsWith('/api/v1/workouts')) return undefined
  if (path.startsWith('/api/v1/workouts/calendar?')) {
    const month = new URL(path, 'http://localhost').searchParams.get('month')
    const isCurrent = !month || month === historyMonthNow()
    return {
      staleMs: isCurrent ? 60_000 : 600_000,
      maxAgeMs: isCurrent ? 300_000 : 1_800_000,
      tags: ['training:history', 'progress:training'] as const,
    }
  }
  if (path.startsWith('/api/v1/workouts/stats/muscles?')) {
    return {
      staleMs: 60_000,
      tags: ['training:history', 'progress:training'] as const,
    }
  }
  if (path.startsWith('/api/v1/workouts?')) {
    const day = new URL(path, 'http://localhost').searchParams.get('date')
    const isToday = !day || day === historyDayNow()
    return {
      staleMs: isToday ? 30_000 : 300_000,
      tags: ['training:history'] as const,
    }
  }
  return undefined
}

// 月历、当天列表各自隔离请求；仅展开详情传入页面内缓存。
export function useHistoryResource<T>(
  path: string | undefined,
  revision: number,
  cache?: Map<string, T>,
) {
  const [result, setResult] = useState<{
    path: string
    revision: number
    data?: T
    error?: ErrorDescription
  }>()
  const policy = path && !cache ? historyCachePolicy(path) : undefined
  const current =
    result && result.path === path && result.revision === revision ? result : undefined
  const cached =
    path && !current
      ? (cache?.get(path) ?? (policy && revision === 0 ? readQuery<T>(path)?.data : undefined))
      : undefined
  const data = current?.data ?? cached
  const loaded = !path || !!current || !!data
  useStartupTask('training-history:' + (path ?? 'idle'), loaded)
  useErrorNotification('training-history:' + path, current?.error)

  useEffect(() => {
    if (!path || cache?.has(path)) return
    const activePolicy = !cache ? historyCachePolicy(path) : undefined
    if (activePolicy && revision === 0 && readQuery<T>(path)?.fresh) return
    const controller = new AbortController()
    const request = activePolicy
      ? fetchQuery(path, (signal) => requestJson<T>(path, { signal }), {
          ...activePolicy,
          signal: controller.signal,
          force: revision > 0,
        })
      : requestJson<T>(path, { signal: controller.signal })
    request
      .then((next) => {
        if (controller.signal.aborted) return
        cache?.set(path, next)
        setResult({ path, revision, data: next })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ path, revision, error: describeError(error) })
      })
    return () => controller.abort()
  }, [path, revision, cache])
  return { data, loaded }
}
