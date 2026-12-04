import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { subscribeFavorites } from './api'

const METADATA_PATH = '/api/v1/exercises/metadata'

function cachePolicy(path: string) {
  if (path === METADATA_PATH) {
    return {
      staleMs: Infinity,
      maxAgeMs: Infinity,
      tags: ['exercises:metadata'] as const,
    }
  }
  return {
    staleMs: 30_000,
    maxAgeMs: 300_000,
    tags: [path.includes('?') ? 'exercises:list' : 'exercises:detail'] as const,
  }
}

export function useExerciseResource<T>(path: string | undefined, locale?: string) {
  const isMetadata = path === METADATA_PATH
  const cacheable = Boolean(path && path.startsWith('/api/v1/'))
  const cacheKey = `${locale ?? ''}|${path ?? ''}`
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (isMetadata) return
    const refresh = () => setRevision((value) => value + 1)
    const unsubscribe = subscribeFavorites(refresh)
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => {
      unsubscribe()
      window.removeEventListener('ji:agent-data-updated', refresh)
    }
  }, [isMetadata])
  const [value, setValue] = useState<{
    path: string
    locale?: string
    data?: T
    error?: ErrorDescription
  }>()
  const active = value && value.path === path && value.locale === locale ? value : undefined
  const cached = cacheable ? readQuery<T>(cacheKey)?.data : undefined
  const data = active?.data ?? cached
  const error = active?.error
  useStartupTask('exercise:' + (path || 'empty'), !path || !!(data || error))
  useErrorNotification('exercise-load-' + (path || ''), error)
  useEffect(() => {
    if (!path) return
    if (cacheable) {
      const existing = readQuery<T>(cacheKey)
      if (revision === 0 && existing?.fresh) return
    }
    const controller = new AbortController()
    const request = cacheable
      ? fetchQuery(cacheKey, (signal) => requestJson<T>(path, { signal }), {
          ...cachePolicy(path),
          signal: controller.signal,
          force: revision > 0,
        })
      : requestJson<T>(path, { signal: controller.signal })
    request
      .then((next) => {
        if (!controller.signal.aborted) setValue({ path, locale, data: next })
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted)
          setValue((previous) => ({
            path,
            locale,
            data:
              previous?.path === path && previous.locale === locale
                ? previous.data
                : cacheable
                  ? readQuery<T>(cacheKey)?.data
                  : undefined,
            error: describeError(failure),
          }))
      })
    return () => controller.abort()
  }, [path, locale, revision, cacheable, cacheKey])
  return {
    data,
    error,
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
