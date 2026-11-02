import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, useLocation, useNavigationType } from 'react-router'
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

function MainNavigation({ admin }: { admin: boolean }) {
  const { t } = useTranslation('common')
  const locale = getLocale()
  const location = useLocation()
  const navigationType = useNavigationType()
  const navRef = useRef<HTMLElement>(null)
  const previousPath = (location.state as { headerNavFrom?: string } | null)?.headerNavFrom
  const links = [
    { path: '/home', label: t(($) => $.navigation.home) },
    { path: '/exercises', label: t(($) => $.navigation.exercises) },
    { path: '/membership', label: t(($) => $.navigation.membership) },
    ...(admin ? [{ path: '/users', label: t(($) => $.navigation.users) }] : []),
  ]
  const currentPath = links.find(
    ({ path }) => location.pathname === path || location.pathname.startsWith(path + '/'),
  )?.path

  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const anchors = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a'))
    const active = anchors.find((link) => link.getAttribute('aria-current') === 'page')
    const previous = anchors.find((link) => link.getAttribute('href') === previousPath)
    if (!active) return

    function measure(link: HTMLAnchorElement) {
      const style = getComputedStyle(link)
      const left = Number.parseFloat(style.paddingLeft)
      const right = Number.parseFloat(style.paddingRight)
      return { x: link.offsetLeft + left, width: link.offsetWidth - left - right }
    }
    const sync = () => {
      if (!active) return
      const target = measure(active)
      const source = measure(previous ?? active)
      const shortWidth = Math.min(source.width, target.width) / 3
      nav.style.setProperty('--nav-line-x', `${target.x}px`)
      nav.style.setProperty('--nav-line-width', `${target.width}px`)
      nav.style.setProperty('--nav-line-from-x', `${source.x}px`)
      nav.style.setProperty('--nav-line-from-width', `${source.width}px`)
      nav.style.setProperty('--nav-line-short-width', `${shortWidth}px`)
      nav.style.setProperty(
        '--nav-line-short-from-x',
        `${source.x + (source.width - shortWidth) / 2}px`,
      )
      nav.style.setProperty(
        '--nav-line-short-to-x',
        `${target.x + (target.width - shortWidth) / 2}px`,
      )
    }
    sync()
    nav.dataset.indicator = 'true'
    nav.toggleAttribute(
      'data-moving',
      navigationType !== 'POP' && !!previous && previous !== active,
    )
    const observer = new ResizeObserver(sync)
    observer.observe(nav)
    anchors.forEach((link) => observer.observe(link))
    return () => {
      observer.disconnect()
      delete nav.dataset.indicator
      delete nav.dataset.moving
    }
  }, [admin, locale, location.key, location.pathname, navigationType, previousPath])

  return (
    <nav ref={navRef} className={styles.mainNav} aria-label={t(($) => $.navigation.main)}>
      {links.map(({ path, label }) => (
        <NavLink key={path} to={path} end={path === '/home'} state={{ headerNavFrom: currentPath }}>
          {label}
        </NavLink>
      ))}
      <span key={location.key} className={styles.mainNavLine} aria-hidden="true" />
    </nav>
  )
}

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
        {account && <MainNavigation admin={user?.role === 'ADMIN'} />}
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
