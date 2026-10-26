import type { ErrorDescription } from '@/shared/api/errors'
import { useEffect, useState } from 'react'
import { getUser, getMembership, type User, type Membership } from '@/shared/api/account'
import { describeError } from '@/shared/api/client'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

export function useAccountData() {
  const [data, setData] = useState<{ user: User; membership: Membership } | null>(null)
  const [error, setError] = useState<ErrorDescription>()
  useStartupTask('account', !!data || !!error)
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
  }, [])
  return { data, error }
}
