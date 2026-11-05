import { useCallback, useEffect, useRef, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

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
  const current = result?.path === path ? result : undefined
  useErrorNotification('training-load:' + path, current?.error)
  useStartupTask('training:' + path, !!current?.loaded)
  useEffect(() => {
    const controller = new AbortController()
    requestJson<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data, loaded: true })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setResult({ path, loaded: true, error: describeError(error) })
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
