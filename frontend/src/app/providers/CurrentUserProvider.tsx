import type { ErrorDescription } from '@/shared/api/errors'
import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '@/shared/auth/useAuth'
import { getUser, type User } from '@/shared/api/account'
import { describeError } from '@/shared/api/client'
import { CurrentUser } from '@/shared/auth/currentUser'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'

function useUserRequest() {
  const auth = useAuth()
  const [result, setResult] = useState<{
    auth: typeof auth
    user?: User
    error?: ErrorDescription
  }>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (auth.status !== 'ready') return
    const controller = new AbortController()
    getUser(controller.signal)
      .then((user) => {
        if (!controller.signal.aborted) setResult({ auth, user })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ auth, error: describeError(error) })
      })
    return () => controller.abort()
  }, [auth, attempt])
  return {
    user: result?.auth === auth ? result.user : undefined,
    error: result?.auth === auth ? result.error : undefined,
    retry: () => {
      setResult(undefined)
      retry((n) => n + 1)
    },
  }
}
export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const value = useUserRequest()
  useErrorNotification('current-user', value.error, 'account')
  return <CurrentUser.Provider value={value}>{children}</CurrentUser.Provider>
}
