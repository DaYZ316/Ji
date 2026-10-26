import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '@/shared/auth/useAuth'
import { Shell } from '@/shared/layout/Shell'
import { getLocale } from '@/shared/i18n/i18n'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'

export function Protected({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const sessionLoading = useSessionLoading()
  const location = useLocation()
  if (auth.status === 'loading')
    return (
      <Shell contentLang={getLocale()} sessionLoadingInContent>
        <h1>{sessionLoading.title}</h1>
        <LoadingState label={sessionLoading.description} layout="block" size="lg" />
      </Shell>
    )
  if (auth.status === 'anonymous' || auth.status === 'error')
    return (
      <Navigate
        to={'/login?returnTo=' + encodeURIComponent(location.pathname + location.search)}
        replace
      />
    )
  return children
}
