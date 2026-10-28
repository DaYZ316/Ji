import { useEffect, useRef, useState } from 'react'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

export function useExerciseResource<T>(path: string | undefined) {
  const [value, setValue] = useState<{ path: string; data?: T; error?: ErrorDescription }>()
  useStartupTask(
    'exercise:' + (path || 'empty'),
    !path || (value?.path === path && !!(value?.data || value?.error)),
  )
  useErrorNotification(
    'exercise-load-' + (path || ''),
    value?.path === path ? value?.error : undefined,
  )
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    requestJson<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setValue({ path, data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setValue({ path, error: describeError(error) })
      })
    return () => controller.abort()
  }, [path])
  return {
    data: value?.path === path ? value?.data : undefined,
    error: value?.path === path ? value?.error : undefined,
  }
}

export function useExerciseMutation() {
  const pending = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  const [fields, setFields] = useState<Record<string, string>>({})
  const toast = useToast()
  useErrorNotification('exercise-write', error)
  useEffect(() => () => pending.current?.abort(), [])
  async function run<T>(
    work: (signal: AbortSignal) => Promise<T>,
    success: (result: T) => void,
    title: string,
  ) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setError(undefined)
    setFields({})
    try {
      const result = await work(controller.signal)
      if (controller.signal.aborted) return
      toast.show({ tone: 'success', title })
      success(result)
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (failure instanceof ApiError && failure.fields) setFields(failure.fields)
        setError(describeError(failure))
      }
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  return { busy, fields, run }
}
