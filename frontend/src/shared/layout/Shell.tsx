import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from '@/shared/auth/useAuth'
import styles from './Shell.module.css'
import { PublicHeader } from './PublicHeader'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { PullToRefresh } from '@/shared/ui/PullToRefresh'

export function Shell({
  children,
  wide = false,
  fullWidth = false,
  publicHeader = false,
  footer,
  contentLang,
  sessionLoadingInContent = false,
  hideHeader = false,
  hideMobileNavigation = false,
  disablePullToRefresh = false,
}: {
  children: ReactNode
  wide?: boolean
  fullWidth?: boolean
  publicHeader?: boolean
  footer?: ReactNode
  contentLang?: Locale
  sessionLoadingInContent?: boolean
  hideHeader?: boolean
  hideMobileNavigation?: boolean
  disablePullToRefresh?: boolean
}) {
  const auth = useAuth()
  useStartupTask('route', true)
  const footerReveal = useReveal<HTMLElement>()
  const location = useLocation()
  const publicHome = location.pathname === '/'
  const publicLayout = publicHome || auth.status !== 'ready'
  const appLayout = !publicLayout && !fullWidth && !hideHeader
  const showMobileNavigation = appLayout && !hideMobileNavigation
  const { t } = useTranslation('common')
  const locale = getLocale()
  return (
    <>
      <a href="#main-content" className={styles.skip} lang={locale}>
        {t(($) => $.navigation.skip)}
      </a>
      {!hideHeader && (publicHome || (publicHeader && publicLayout)) && (
        <PublicHeader sessionLoadingInContent={sessionLoadingInContent} />
      )}
      {!hideHeader && !publicLayout && <PublicHeader account />}
      <main
        id="main-content"
        data-app-layout={appLayout || undefined}
        data-mobile-navigation-enabled={showMobileNavigation || undefined}
        data-no-pull-refresh={disablePullToRefresh || hideHeader ? '' : undefined}
        lang={contentLang ?? locale}
        className={
          styles.main +
          (appLayout ? ' ' + styles.appMain : '') +
          (showMobileNavigation ? ' ' + styles.withMobileNavigation : '') +
          (publicLayout ? ' ' + styles.publicMain : '') +
          (wide ? ' ' + (publicLayout ? styles.publicWide : styles.wide) : '') +
          (fullWidth ? ' ' + styles.fullWidth : '')
        }
        tabIndex={-1}
      >
        <PullToRefresh disabled={disablePullToRefresh || hideHeader} flush={fullWidth} />
        {children}
      </main>
      {footer && (
        <footer
          ref={footerReveal}
          lang={contentLang ?? locale}
          className={
            styles.footer +
            (publicLayout ? ' ' + styles.publicFooter : '') +
            ' ' +
            styles.customFooter
          }
        >
          {footer}
        </footer>
      )}
    </>
  )
}
