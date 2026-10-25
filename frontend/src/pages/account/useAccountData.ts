import type { ErrorDescription } from '@/shared/api/errors'
import { useEffect, useState } from 'react'
import { getUser, getMembership, type User, type Membership } from '@/shared/api/account'
import { describeError } from '@/shared/api/client'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'

export function useAccountData() {
  const [data, setData] = useState<{ user: User; membership: Membership } | null>(null)
  const [error, setError] = useState<ErrorDescription>()
  const [attempt, setAttempt] = useState(0)
  useErrorNotification('account-data', error, 'account')
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([getUser(controller.signal), getMembership(controller.signal)])
      .then(([user, membership]) => {
        if (!controller.signal.aborted) {
          setData({ user, membership })
          setError(undefined)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(describeError(error))
      })
    return () => controller.abort()
  }, [attempt])
  return {
    data,
    error,
    retry: () => {
      setError(undefined)
      setAttempt((value) => value + 1)
    },
  }
}
