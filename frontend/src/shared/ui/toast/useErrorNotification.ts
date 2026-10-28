import { useEffect, useRef } from 'react'
import type { ErrorDescription } from '@/shared/api/errors'
import { useToast } from './toastContext'
import type { ErrorToastOptions } from './toastStore'

// Keep the original error object so renders and locale changes never restart a notification.
export function useErrorNotification(
  id: string,
  error: ErrorDescription | undefined,
  context?: ErrorToastOptions['context'],
) {
  const toast = useToast()
  const previous = useRef<{ id: string; error?: ErrorDescription }>(undefined)
  useEffect(() => {
    if (previous.current?.id === id && previous.current.error === error) return
    previous.current = { id, error }
    if (error) toast.showError({ id, context, error })
    else toast.dismiss(id)
  }, [id, error, context, toast])
}
