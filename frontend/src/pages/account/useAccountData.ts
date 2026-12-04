import type { ErrorDescription } from '@/shared/api/errors'
import { useEffect, useState } from 'react'
import { getMembership, getUser, type Membership, type User } from '@/shared/api/account'
import { describeError } from '@/shared/api/client'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

const USER_KEY = '/api/v1/users/me'
const MEMBERSHIP_KEY = '/api/v1/membership/me'

function readCachedAccountData(): { user: User; membership: Membership } | null {
  const user = readQuery<User>(USER_KEY)?.data
  const membership = readQuery<Membership>(MEMBERSHIP_KEY)?.data
  return user && membership ? { user, membership } : null
}

export function useAccountData(enabled = true) {
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => window.removeEventListener('ji:agent-data-updated', refresh)
  }, [enabled])
  const [data, setData] = useState<{ user: User; membership: Membership } | null>(() =>
    enabled ? readCachedAccountData() : null,
  )
  const [error, setError] = useState<ErrorDescription>()
  const cached = enabled ? (data ?? readCachedAccountData()) : null
  useStartupTask('account', !enabled || !!cached || !!error)
  useErrorNotification('account-data', enabled ? error : undefined)
  useEffect(() => {
    if (!enabled) return
    const cachedUser = readQuery<User>(USER_KEY)
    const cachedMembership = readQuery<Membership>(MEMBERSHIP_KEY)
    if (revision === 0 && cachedUser?.fresh && cachedMembership?.fresh) {
      return
    }
    const controller = new AbortController()
    const force = revision > 0
    Promise.all([
      fetchQuery(USER_KEY, (signal) => getUser(signal), {
        staleMs: 60_000,
        tags: ['account', 'account:me'],
        signal: controller.signal,
        force,
      }),
      fetchQuery(MEMBERSHIP_KEY, (signal) => getMembership(signal), {
        staleMs: 60_000,
        tags: ['account', 'account:membership'],
        signal: controller.signal,
        force,
      }),
    ])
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
  }, [enabled, revision])
  return {
    data: cached,
    error: enabled ? error : undefined,
  }
}
