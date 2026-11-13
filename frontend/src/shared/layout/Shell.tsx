import type {ReactNode} from 'react'
import {useLocation} from 'react-router'
import {useAuth} from '@/shared/auth/useAuth'
import styles from './Shell.module.css'
import {PublicHeader} from './PublicHeader'
import {useTranslation} from 'react-i18next'
import {getLocale} from '@/shared/i18n/i18n'
import type {Locale} from '@/shared/i18n/locale'
import {useStartupTask} from '@/shared/ui/startup/useStartupTask'

export function Shell({
                        children,
                        wide = false,
                        fullWidth = false,
                        footer,
                        contentLang,
                        sessionLoadingInContent = false,
                        hideHeader = false,
                      }: {
  children: ReactNode
  wide?: boolean
  fullWidth?: boolean
  footer?: ReactNode
  contentLang?: Locale
  sessionLoadingInContent?: boolean
  hideHeader?: boolean
}) {
  const auth = useAuth()
  useStartupTask('route', true)
  const location = useLocation()
  const publicHome = location.pathname === '/'
  const publicLayout = publicHome || auth.status !== 'ready'
  const {t} = useTranslation('common')
  const locale = getLocale()
  return (
    <>
      <a href="#main-content" className={styles.skip} lang={locale}>
        {t(($) => $.navigation.skip)}
      </a>
      {!hideHeader && publicHome && (
        <PublicHeader sessionLoadingInContent={sessionLoadingInContent}/>
      )}
      {!hideHeader && !publicLayout && <PublicHeader account/>}
      <main
        id="main-content"
        lang={contentLang ?? locale}
        className={
          styles.main +
          (publicLayout ? ' ' + styles.publicMain : '') +
          (wide ? ' ' + (publicLayout ? styles.publicWide : styles.wide) : '') +
          (fullWidth ? ' ' + styles.fullWidth : '')
        }
        tabIndex={-1}
      >
        {children}
      </main>
      {footer && (
        <footer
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
