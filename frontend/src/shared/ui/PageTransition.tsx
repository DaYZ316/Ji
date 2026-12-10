import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Route, Routes, useLocation, useNavigationType } from 'react-router'
import styles from './PageTransition.module.css'
import { resolveRouteDirection } from './routeDirection'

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
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={styles.dot} data-page-transition-dot="">
          <svg viewBox="757 300 129 127" focusable="false">
            <path fill="currentColor" fillRule="evenodd" d={LOGO_DOT_PATH} />
          </svg>
        </span>
      ))}
    </span>
  )
}

export function PageTransition({ children, layout }: { children: ReactNode; layout?: ReactNode }) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const [displayLocation, setDisplayLocation] = useState(location)
  const displayed = useRef(location)

  useLayoutEffect(() => {
    if (displayed.current === location) return
    const pathChanged = displayed.current.pathname !== location.pathname
    const direction = resolveRouteDirection(
      displayed.current.pathname,
      location.pathname,
      navigationType,
    )
    const root = document.documentElement
    let cancelled = false
    const update = () => {
      if (cancelled) return
      displayed.current = location
      setDisplayLocation(location)
      if (pathChanged && !location.hash && !root.hasAttribute('data-startup')) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      }
    }

    if (
      !pathChanged ||
      !document.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      root.matches(
        '[data-startup], [data-theme-transition], [data-history-turn], [data-workout-step]',
      )
    ) {
      update()
      return
    }

    root.setAttribute('data-route-transition', '')
    root.setAttribute('data-route-direction', direction)
    const transition = document.startViewTransition(() => flushSync(update))
    const cleanup = () => {
      if (!cancelled) {
        root.removeAttribute('data-route-transition')
        root.removeAttribute('data-route-direction')
      }
    }
    void transition.ready.catch(() => transition.skipTransition())
    void transition.finished.then(cleanup, cleanup)

    return () => {
      cancelled = true
      transition.skipTransition()
      root.removeAttribute('data-route-transition')
      root.removeAttribute('data-route-direction')
    }
  }, [location, navigationType])

  return (
    <Routes location={displayLocation}>
      {layout ? <Route element={layout}>{children}</Route> : children}
    </Routes>
  )
}
