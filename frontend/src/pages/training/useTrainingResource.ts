import { useCallback, useEffect, useRef, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

function trainingCachePolicy(path: string) {
  if (path === '/api/v1/training-plans') {
    return { staleMs: 30_000, tags: ['training:plans'] as const }
  }
  if (path.startsWith('/api/v1/training-plans/')) {
    return { staleMs: 60_000, tags: ['training:plans'] as const }
  }
  if (path.startsWith('/api/v1/training-schedule')) {
    return { staleMs: 60_000, tags: ['training:schedule'] as const }
  }
  return undefined
}

export function useTrainingResource<T>(path: string) {
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((value) => value + 1), [])
  useEffect(() => {
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => window.removeEventListener('ji:agent-data-updated', refresh)
  }, [refresh])
  const [result, setResult] = useState<{
    path: string
    data?: T
    loaded: boolean
    error?: ErrorDescription
  }>()
  const policy = trainingCachePolicy(path)
  const cached = policy ? readQuery<T>(path) : undefined
  const active = result?.path === path ? result : undefined
  const current = active ?? (cached ? { path, data: cached.data, loaded: true } : undefined)
  useErrorNotification('training-load:' + path, current?.error)
  useStartupTask('training:' + path, !!current?.loaded)
  useEffect(() => {
    const activePolicy = trainingCachePolicy(path)
    const controller = new AbortController()
    const request = activePolicy
      ? fetchQuery(path, (signal) => requestJson<T>(path, { signal }), {
          ...activePolicy,
          signal: controller.signal,
          force: revision > 0,
        })
      : requestJson<T>(path, { signal: controller.signal })
    request
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data, loaded: true })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setResult((previous) => ({
            path,
            data:
              previous?.path === path
                ? previous.data
                : activePolicy
                  ? readQuery<T>(path)?.data
                  : undefined,
            loaded: true,
            error: describeError(error),
          }))
      })
    return () => controller.abort()
  }, [path, revision])
  return { ...current, refresh }
}

export function useTrainingMutation() {
  const controller = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  useErrorNotification('training-write', error, 'save')
  useEffect(() => () => controller.current?.abort(), [])
  const run = async <T>(
    work: (signal: AbortSignal) => Promise<T>,
    success: (value: T) => void,
    failure?: (error: unknown) => void,
  ) => {
    if (controller.current) return
    const pending = new AbortController()
    controller.current = pending
    setBusy(true)
    setError(undefined)
    try {
      const result = await work(pending.signal)
      if (!pending.signal.aborted) success(result)
    } catch (error: unknown) {
      if (!pending.signal.aborted) {
        setError(describeError(error))
        failure?.(error)
      }
    } finally {
      if (controller.current === pending) controller.current = null
      if (!pending.signal.aborted) setBusy(false)
    }
  }
  return { busy, run }
}
