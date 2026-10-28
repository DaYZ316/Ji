import type { ErrorDescription } from '@/shared/api/errors'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '@/shared/auth/useAuth'
import { getUser, type OnboardingStep, type User } from '@/shared/api/account'
import { describeError } from '@/shared/api/client'
import { CurrentUser } from '@/shared/auth/currentUser'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

function useUserRequest() {
  const auth = useAuth()
  const [result, setResult] = useState<{
    auth: typeof auth
    user?: User
    error?: ErrorDescription
  }>()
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
  }, [auth])
  const updateNickname = useCallback(
    (nickname: string | null) => {
      setResult((previous) =>
        previous?.auth === auth && previous.user
          ? { ...previous, user: { ...previous.user, nickname } }
          : previous,
      )
    },
    [auth],
  )
  const updateAvatar = useCallback(
    (avatarUrl: string | null) => {
      setResult((previous) =>
        previous?.auth === auth && previous.user
          ? { ...previous, user: { ...previous.user, avatarUrl } }
          : previous,
      )
    },
    [auth],
  )
  const updateOnboardingStep = useCallback(
    (onboardingStep: OnboardingStep) => {
      setResult((previous) =>
        previous?.auth === auth && previous.user
          ? { ...previous, user: { ...previous.user, onboardingStep } }
          : previous,
      )
    },
    [auth],
  )
  return {
    updateAvatar,
    updateOnboardingStep,
    user: result?.auth === auth ? result.user : undefined,
    error: result?.auth === auth ? result.error : undefined,
    updateNickname,
  }
}
export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const value = useUserRequest()
  useStartupTask(
    'currentUser',
    auth.status !== 'loading' && (auth.status !== 'ready' || !!value.user || !!value.error),
  )
  useErrorNotification('current-user', value.error)
  return <CurrentUser.Provider value={value}>{children}</CurrentUser.Provider>
}
