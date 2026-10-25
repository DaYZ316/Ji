import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { restoreSession } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/useAuth'
import { Shell } from '@/shared/layout/Shell'
import { ErrorNotice } from '@/shared/ui/toast/ErrorNotice'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'

export function Protected({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const sessionLoading = useSessionLoading()
  const location = useLocation()
  const { t } = useTranslation('common')
  if (auth.status === 'loading')
    return (
      <Shell contentLang={getLocale()} sessionLoadingInContent>
        <h1>{sessionLoading.title}</h1>
        <LoadingState label={sessionLoading.description} layout="block" size="lg" />
      </Shell>
    )
  if (auth.status === 'error')
    return (
      <Shell contentLang={getLocale()}>
        <h1>{t(($) => $.notifications.titles.session)}</h1>
        <ErrorNotice id="session" error={auth.error} title="session" />
        <button onClick={() => void restoreSession()}>{t(($) => $.actions.retry)}</button>
      </Shell>
    )
  if (auth.status === 'anonymous')
    return (
      <Navigate
        to={'/login?returnTo=' + encodeURIComponent(location.pathname + location.search)}
        replace
      />
    )
  return children
}
