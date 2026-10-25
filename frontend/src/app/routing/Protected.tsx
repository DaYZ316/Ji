import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { restoreSession } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/useAuth'
import { Shell } from '@/shared/layout/Shell'
import styles from './Protected.module.css'
import { ErrorText } from '@/shared/ui/ErrorText'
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
        <h1>{t(($) => $.session.error)}</h1>
        <p className={styles.intro} role="alert">
          <ErrorText error={auth.error} />
        </p>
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
