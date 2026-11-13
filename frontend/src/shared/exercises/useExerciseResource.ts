import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { subscribeFavorites } from './api'

export function useExerciseResource<T>(path: string | undefined, locale?: string) {
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    const unsubscribe = subscribeFavorites(refresh)
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => {
      unsubscribe()
      window.removeEventListener('ji:agent-data-updated', refresh)
    }
  }, [])
  const [value, setValue] = useState<{
    path: string
    locale?: string
    data?: T
    error?: ErrorDescription
  }>()
  useStartupTask(
    'exercise:' + (path || 'empty'),
    !path || (value?.path === path && value.locale === locale && !!(value.data || value.error)),
  )
  useErrorNotification(
    'exercise-load-' + (path || ''),
    value && value.path === path && value.locale === locale ? value.error : undefined,
  )
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    requestJson<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setValue({ path, locale, data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setValue((previous) => ({
            path,
            locale,
            data: previous?.path === path && previous.locale === locale ? previous.data : undefined,
            error: describeError(error),
          }))
      })
    return () => controller.abort()
  }, [path, locale, revision])
  return {
    data: value && value.path === path && value.locale === locale ? value.data : undefined,
    error: value && value.path === path && value.locale === locale ? value.error : undefined,
  }
}

export function useExerciseMutation(names: readonly string[] = []) {
  const pending = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  const fieldErrors = useFieldErrors(names)
  const toast = useToast()
  useErrorNotification('exercise-write', error, 'save')
  useEffect(() => () => pending.current?.abort(), [])

  async function run<T>(
    work: (signal: AbortSignal) => Promise<T>,
    success: (result: T) => void,
    title?: ReactNode,
  ) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setError(undefined)
    fieldErrors.clear()
    try {
      const result = await work(controller.signal)
      if (controller.signal.aborted) return
      if (title) toast.show({ tone: 'success', title })
      success(result)
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(fieldErrors.accept(failure))
      }
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return { busy, ...fieldErrors, run }
}
