import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import { Brand } from '@/shared/ui/Brand'
import { useAuth } from '@/shared/auth/useAuth'
import { useCurrentUser } from '@/shared/auth/currentUser'
import styles from './Shell.module.css'
import { PublicHeader } from './PublicHeader'
import { LanguageButton } from './LanguageButton'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

export function Shell({
  children,
  wide = false,
  fullWidth = false,
  footer,
  contentLang = 'zh-CN',
  sessionLoadingInContent = false,
}: {
  children: ReactNode
  wide?: boolean
  fullWidth?: boolean
  footer?: ReactNode
  contentLang?: Locale
  sessionLoadingInContent?: boolean
}) {
  const auth = useAuth()
  useStartupTask('route', true)
  const location = useLocation()
  const { user, error } = useCurrentUser()
  const { t } = useTranslation('common')
  const locale = getLocale()
  return (
    <>
      <a href="#main-content" className={styles.skip} lang={locale}>
        {t(($) => $.navigation.skip)}
      </a>
      {auth.status !== 'ready' && location.pathname === '/' && (
        <PublicHeader sessionLoadingInContent={sessionLoadingInContent} />
      )}
      {auth.status === 'ready' && (
        <header className={styles.header} lang={locale}>
          <div className={styles.bar}>
            <Brand />
            <nav className={styles.nav} aria-label={t(($) => $.navigation.main)}>
              <NavLink to="/" end>
                {t(($) => $.navigation.home)}
              </NavLink>
              {auth.status === 'ready' && (
                <>
                  <NavLink to="/account">{t(($) => $.navigation.account)}</NavLink>
                  <NavLink to="/membership">{t(($) => $.navigation.membership)}</NavLink>
                </>
              )}
              {user?.role === 'ADMIN' && (
                <NavLink to="/users">{t(($) => $.navigation.users)}</NavLink>
              )}
            </nav>
            <div className={styles.identity}>
              {user ? (
                <>
                  <Tooltip content={user.username} side="bottom">
                    <span className={styles.username} tabIndex={0}>
                      {user.username}
                    </span>
                  </Tooltip>
                  <span className="tag">
                    {user.role === 'ADMIN' ? t(($) => $.header.admin) : t(($) => $.header.user)}
                  </span>
                </>
              ) : !error ? (
                <span>{t(($) => $.header.userLoading)}</span>
              ) : null}
              <LanguageButton />
            </div>
          </div>
        </header>
      )}
      <main
        id="main-content"
        lang={contentLang}
        className={
          styles.main +
          (auth.status !== 'ready' ? ' ' + styles.publicMain : '') +
          (wide ? ' ' + (auth.status === 'ready' ? styles.wide : styles.publicWide) : '') +
          (fullWidth ? ' ' + styles.fullWidth : '')
        }
        tabIndex={-1}
      >
        {children}
      </main>
      <footer
        lang={footer ? contentLang : locale}
        className={
          styles.footer +
          (auth.status !== 'ready' ? ' ' + styles.publicFooter : '') +
          (footer ? ' ' + styles.customFooter : '')
        }
      >
        {footer ?? <a href="/fonts/licenses.html">{t(($) => $.navigation.licenses)}</a>}
      </footer>
    </>
  )
}
