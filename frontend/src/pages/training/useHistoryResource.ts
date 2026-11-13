import { useEffect, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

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
  const current =
    result && result.path === path && result.revision === revision ? result : undefined
  const data = current?.data ?? (path ? cache?.get(path) : undefined)
  const loaded = !path || !!current || !!data
  useStartupTask('training-history:' + (path ?? 'idle'), loaded)
  useErrorNotification('training-history:' + path, current?.error)

  useEffect(() => {
    if (!path || cache?.has(path)) return
    const controller = new AbortController()
    requestJson<T>(path, { signal: controller.signal })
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
