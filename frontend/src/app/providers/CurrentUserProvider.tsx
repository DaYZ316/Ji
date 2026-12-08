import type { ErrorDescription } from '@/shared/api/errors'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/shared/auth/useAuth'
import { getUser, type OnboardingStep, type User } from '@/shared/api/account'
import { describeError, requestJson } from '@/shared/api/client'
import { writeQuery } from '@/shared/api/queryCache'
import { bindLocalePersistence, getLocale, setLocale } from '@/shared/i18n/i18n'
import { normalizeLocale } from '@/shared/i18n/locale'
import { PULL_REFRESH_EVENT } from '@/shared/lib/pageRefresh'
import { CurrentUser } from '@/shared/auth/currentUser'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

function useUserRequest() {
  const auth = useAuth()
  const [refreshRev, setRefreshRev] = useState(0)
  const [result, setResult] = useState<{
    auth: typeof auth
    user?: User
    error?: ErrorDescription
  }>()
  useEffect(() => {
    if (auth.status !== 'ready') return
    const onRefresh = () => setRefreshRev((value) => value + 1)
    window.addEventListener(PULL_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(PULL_REFRESH_EVENT, onRefresh)
  }, [auth.status])
  useEffect(() => {
    if (auth.status !== 'ready') return
    const controller = new AbortController()
    const initialLocale = getLocale()
    getUser(controller.signal)
      .then(async (user) => {
        if (controller.signal.aborted) return
        if (user.locale && getLocale() === initialLocale)
          await setLocale(normalizeLocale(user.locale), false)
        if (!controller.signal.aborted) {
          writeQuery('/api/v1/users/me', user, {
            staleMs: 60_000,
            tags: ['account', 'account:me'],
          })
          setResult({ auth, user })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ auth, error: describeError(error) })
      })
    return () => controller.abort()
  }, [auth, refreshRev])
  const updateNickname = useCallback(
    (nickname: string | null) => {
      setResult((previous) => {
        if (previous?.auth !== auth || !previous.user) return previous
        const nextUser = { ...previous.user, nickname }
        writeQuery('/api/v1/users/me', nextUser, {
          staleMs: 60_000,
          tags: ['account', 'account:me'],
        })
        return { ...previous, user: nextUser }
      })
    },
    [auth],
  )
  const updateAvatar = useCallback(
    (avatarUrl: string | null) => {
      setResult((previous) => {
        if (previous?.auth !== auth || !previous.user) return previous
        const nextUser = { ...previous.user, avatarUrl }
        writeQuery('/api/v1/users/me', nextUser, {
          staleMs: 60_000,
          tags: ['account', 'account:me'],
        })
        return { ...previous, user: nextUser }
      })
    },
    [auth],
  )
  const updateOnboardingStep = useCallback(
    (onboardingStep: OnboardingStep) => {
      setResult((previous) => {
        if (previous?.auth !== auth || !previous.user) return previous
        const nextUser = { ...previous.user, onboardingStep }
        writeQuery('/api/v1/users/me', nextUser, {
          staleMs: 60_000,
          tags: ['account', 'account:me'],
        })
        return { ...previous, user: nextUser }
      })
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
  const [languageError, setLanguageError] = useState<ErrorDescription>()
  const userId = value.user?.id
  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    let pending = Promise.resolve()
    const unbind = bindLocalePersistence((locale) => {
      pending = pending.then(async () => {
        if (controller.signal.aborted) return
        setLanguageError(undefined)
        try {
          await requestJson<void>('/api/v1/users/me/language', {
            method: 'PUT',
            body: JSON.stringify({ locale: locale === 'en' ? 'en-US' : 'zh-CN' }),
            signal: controller.signal,
          })
        } catch (failure) {
          if (!controller.signal.aborted) setLanguageError(describeError(failure))
        }
      })
    })
    return () => {
      unbind()
      controller.abort()
    }
  }, [userId])
  useStartupTask(
    'currentUser',
    auth.status !== 'loading' && (auth.status !== 'ready' || !!value.user || !!value.error),
  )
  useErrorNotification('current-user', value.error)
  useErrorNotification('language-preference', languageError, 'save')
  return <CurrentUser.Provider value={value}>{children}</CurrentUser.Provider>
}
