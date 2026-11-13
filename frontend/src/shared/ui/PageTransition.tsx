import {useLayoutEffect, useRef} from 'react'
import {useLocation} from 'react-router'
import {useTranslation} from 'react-i18next'
import {getLocale} from '@/shared/i18n/i18n'
import styles from './PageTransition.module.css'

const LOGO_DOT_PATH =
  'M811,300 L797,304 L787,309 L780,314 L769,326 L762,338 L758,351 L758,356 L757,357 L758,376 L763,391 L765,393 L767,398 L774,407 L783,415 L796,422 L809,426 L815,426 L816,427 L833,426 L834,425 L844,423 L859,415 L870,405 L876,397 L880,390 L884,378 L885,364 L886,363 L885,361 L885,353 L881,339 L877,331 L868,319 L860,312 L848,305 L836,301 L831,301 L830,300Z'

export function PageTransitionDots({
                                     size = 'lg',
                                     count = 4,
                                   }: {
  size?: 'sm' | 'md' | 'lg' | 'button'
  count?: 3 | 4
}) {
  return (
    <span className={`${styles.dots}${size === 'md' ? '' : ' ' + styles[size]}`} aria-hidden="true">
      {Array.from({length: count}, (_, index) => (
        <span key={index} className={styles.dot} data-page-transition-dot="">
          <svg viewBox="757 300 129 127" focusable="false">
            <path fill="currentColor" fillRule="evenodd" d={LOGO_DOT_PATH}/>
          </svg>
        </span>
      ))}
    </span>
  )
}

export function PageTransition({enabled = false}: { enabled?: boolean } = {}) {
  const location = useLocation()
  const {t} = useTranslation('startup')
  const overlayRef = useRef<HTMLDivElement>(null)
  const previousPathRef = useRef(location.pathname)

  useLayoutEffect(() => {
    if (previousPathRef.current === location.pathname) return
    const previousPath = previousPathRef.current
    previousPathRef.current = location.pathname

    const overlay = overlayRef.current
    if (!overlay || document.documentElement.hasAttribute('data-startup')) return

    if (!location.hash) {
      window.scrollTo({top: 0, left: 0, behavior: 'instant'})
    }

    const from = (location.state as { accountNavFrom?: string } | null)?.accountNavFrom
    const accountSwitch =
      (previousPath === '/profile' && location.pathname === '/account' && from === 'profile') ||
      (previousPath === '/account' && location.pathname === '/profile' && from === 'settings')

    if (
      !enabled ||
      accountSwitch ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      overlay.hidden = true
      delete overlay.dataset.state
      return
    }

    overlay.hidden = false
    overlay.dataset.state = 'wave'

    // The theme curve reaches half the wave's travel about 94ms after it starts.
    const revealTimer = window.setTimeout(() => {
      overlay.dataset.state = 'revealing'
    }, 94)
    const hideTimer = window.setTimeout(() => {
      overlay.hidden = true
      delete overlay.dataset.state
    }, 720)

    return () => {
      window.clearTimeout(revealTimer)
      window.clearTimeout(hideTimer)
      overlay.hidden = true
      delete overlay.dataset.state
    }
  }, [enabled, location.pathname, location.hash, location.state])

  return (
    <div
      ref={overlayRef}
      hidden
      data-route-transition=""
      className={styles.overlay}
      role="status"
      aria-live="polite"
      aria-label={t(($) => $.loading)}
      lang={getLocale()}
    >
      <svg
        key={location.pathname}
        className={styles.wave}
        viewBox="0 0 100 300"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M0 130 C30 90 70 100 100 120 V280 C65 250 25 250 0 300 Z"/>
      </svg>
    </div>
  )
}
