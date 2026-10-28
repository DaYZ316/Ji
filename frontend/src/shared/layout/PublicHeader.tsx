import { Link, NavLink } from 'react-router'
import { Brand } from '@/shared/ui/Brand'
import { useAuth } from '@/shared/auth/useAuth'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { LanguageButton } from './LanguageButton'
import { ThemeButton } from './ThemeButton'
import styles from './Shell.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'
import { AccountMenu } from './AccountMenu'
import { useCurrentUser } from '@/shared/auth/currentUser'

export function PublicHeader({
  sessionLoadingInContent = false,
  account = false,
}: {
  sessionLoadingInContent?: boolean
  account?: boolean
}) {
  const auth = useAuth()
  const sessionLoading = useSessionLoading()
  const { t } = useTranslation('common')
  const locale = getLocale()
  const { user } = useCurrentUser()

  return (
    <header className={account ? styles.appHeader : styles.publicHeader} lang={locale}>
      <div className={styles.bar + ' ' + styles.publicBar + (account ? ' ' + styles.appBar : '')}>
        <Brand showName={false} />
        {account && (
          <nav className={styles.mainNav} aria-label={t(($) => $.navigation.main)}>
            <NavLink to="/home" end>
              {t(($) => $.navigation.home)}
            </NavLink>
            <NavLink to="/exercises">{t(($) => $.navigation.exercises)}</NavLink>
            <NavLink to="/membership">{t(($) => $.navigation.membership)}</NavLink>
            {user?.role === 'ADMIN' && (
              <NavLink to="/users">{t(($) => $.navigation.users)}</NavLink>
            )}
          </nav>
        )}
        <div className={styles.publicActions} role="group" aria-label={t(($) => $.header.actions)}>
          <LanguageButton />
          <ThemeButton />
          {account ? (
            <AccountMenu />
          ) : (
            <Link className={styles.enterApp} to="/home">
              <span className={styles.enterContent}>
                <span className={styles.enterArrow} aria-hidden="true">
                  <svg viewBox="0 0 16 16" fill="none">
                    <path
                      d="M2.343 8h11.314m0 0-4.984 4.984M13.657 8 8.673 3.016"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                    />
                  </svg>
                </span>
                <span className={styles.enterText}>{t(($) => $.header.enter)}</span>
                <span className={styles.enterDots} aria-hidden="true">
                  <span className={styles.enterDot} />
                </span>
              </span>
            </Link>
          )}
        </div>
        {auth.status === 'loading' && !sessionLoadingInContent && (
          <div className={styles.publicState}>
            <LoadingState label={sessionLoading.label} />
          </div>
        )}
      </div>
    </header>
  )
}
