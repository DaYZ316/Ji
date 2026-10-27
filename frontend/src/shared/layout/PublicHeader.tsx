import { Link } from 'react-router'
import { Brand } from '@/shared/ui/Brand'
import { useAuth } from '@/shared/auth/useAuth'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { LanguageButton } from './LanguageButton'
import { ThemeButton } from './ThemeButton'
import styles from './Shell.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'

export function PublicHeader({
  sessionLoadingInContent = false,
}: {
  sessionLoadingInContent?: boolean
}) {
  const auth = useAuth()
  const sessionLoading = useSessionLoading()
  const { t } = useTranslation('common')
  const locale = getLocale()

  return (
    <header className={styles.publicHeader} lang={locale}>
      <div className={styles.bar + ' ' + styles.publicBar}>
        <Brand showName={false} />
        <nav className={styles.publicActions} aria-label={t(($) => $.header.actions)}>
          <LanguageButton />
          <ThemeButton />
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
        </nav>
        {auth.status === 'loading' && !sessionLoadingInContent && (
          <div className={styles.publicState}>
            <LoadingState label={sessionLoading.label} />
          </div>
        )}
      </div>
    </header>
  )
}
