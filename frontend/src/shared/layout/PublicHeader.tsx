import { Link } from 'react-router'
import { Brand } from '@/shared/ui/Brand'
import { useAuth } from '@/shared/auth/useAuth'
import { toggleTheme, usePreferences } from '@/shared/lib/preferences'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { LanguageButton } from './LanguageButton'
import { useCircleHover } from './useCircleHover'
import styles from './Shell.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'

export function PublicHeader({
  sessionLoadingInContent = false,
}: {
  sessionLoadingInContent?: boolean
}) {
  const auth = useAuth()
  const sessionLoading = useSessionLoading()
  const { theme } = usePreferences()
  const { t } = useTranslation('common')
  const locale = getLocale()
  const themeHover = useCircleHover()

  return (
    <header className={styles.publicHeader} lang={locale}>
      <div className={styles.bar + ' ' + styles.publicBar}>
        <Brand showName={false} label={t(($) => $.brand.home)} />
        <nav className={styles.publicActions} aria-label={t(($) => $.header.actions)}>
          <LanguageButton />
          <Tooltip
            content={
              theme === 'dark' ? t(($) => $.header.themeLight) : t(($) => $.header.themeDark)
            }
            side="bottom"
          >
            <button
              {...themeHover}
              type="button"
              className={styles.quietButton + ' ' + styles.themeButton}
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? t(($) => $.header.themeLight) : t(($) => $.header.themeDark)
              }
            >
              <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
                <g className={theme === 'dark' ? styles.themePreview : styles.themeCurrent}>
                  <path
                    className={styles.sunCore}
                    d="M21.2 16c0 2.9-2.3 5.2-5.2 5.2s-5.2-2.3-5.2-5.2 2.3-5.2 5.2-5.2 5.2 2.3 5.2 5.2Z"
                  />
                  <g key={theme} className={styles.sunRays}>
                    {Array.from({ length: 8 }, (_, index) => (
                      <path
                        key={index}
                        transform={`rotate(${index * 45} 16 16)`}
                        d="M15.1 1.5c3.6 1.8 3.6 5.1 1.3 6.6-1.1.8-1.9 1.5-2.3 2.2-1.4-1.7-.5-3.4.7-5.1 1-1.5 1.4-2.6.3-3.7Z"
                      />
                    ))}
                  </g>
                </g>
                <g className={theme === 'dark' ? styles.themeCurrent : styles.themePreview}>
                  <path d="M18.2 2.4C10.3 2.7 3 9.3 3 17.2 3 24.6 8.9 30 16.3 30c5.9 0 11.3-3.4 13.7-10-2.5 3.5-5.9 5-9.9 5-6.7 0-10.2-4.8-9.9-10.9.3-5.2 3.7-9.2 8-11.7Z" />
                  <path
                    key={theme}
                    className={styles.moonStar}
                    d="M23 6.5c.4 2.9 1.6 4.1 4.5 4.5-2.9.4-4.1 1.6-4.5 4.5-.4-2.9-1.6-4.1-4.5-4.5 2.9-.4 4.1-1.6 4.5-4.5Z"
                  />
                </g>
              </svg>
            </button>
          </Tooltip>
          <Link className={styles.enterApp} to="/login?returnTo=%2Faccount">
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
            <LoadingState size="sm" label={sessionLoading.label} />
          </div>
        )}
      </div>
    </header>
  )
}
