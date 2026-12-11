import { type ReactNode, useEffect } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '@/shared/auth/useAuth'
import { Shell } from '@/shared/layout/Shell'
import { getLocale } from '@/shared/i18n/i18n'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { transitionNavigation } from '@/shared/ui/startup/transitionNavigation'

export function Protected({
  children,
  allowOnboarding = false,
}: {
  children: ReactNode
  allowOnboarding?: boolean
}) {
  const auth = useAuth()
  const { user, error } = useCurrentUser()
  const sessionLoading = useSessionLoading()
  const location = useLocation()
  const awaitingSession = auth.status === 'loading'
  const onboardingLoading =
    allowOnboarding && (awaitingSession || (auth.status === 'ready' && !user && !error))
  useEffect(() => {
    if (
      (awaitingSession || onboardingLoading) &&
      !document.documentElement.hasAttribute('data-startup')
    ) {
      // Session recovery can also be triggered by another tab; show the startup logo screen, not a text page.
      void transitionNavigation(() => {})
    }
  }, [awaitingSession, onboardingLoading])
  if (onboardingLoading) return null
  if (awaitingSession)
    return (
      <Shell contentLang={getLocale()} sessionLoadingInContent disablePullToRefresh>
        {null}
      </Shell>
    )
  if (auth.status === 'anonymous' || auth.status === 'error')
    return (
      <Navigate
        to={'/login?returnTo=' + encodeURIComponent(location.pathname + location.search)}
        replace
      />
    )
  if (!user)
    return error ? null : <LoadingState label={sessionLoading.description} layout="block" />
  if (!allowOnboarding && user.onboardingStep !== 'COMPLETED') {
    const step = user.onboardingStep === 'BODY' ? 'body' : 'identity'
    const target = location.pathname + location.search + (location.hash || '')
    return (
      <Navigate to={'/welcome?step=' + step + '&returnTo=' + encodeURIComponent(target)} replace />
    )
  }
  return children
}
