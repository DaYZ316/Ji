import { useLayoutEffect, useRef } from 'react'
import { Link, matchPath, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { useJio } from '@/shared/jio/context'
import { useCurrentWorkout, workoutRoute } from '@/shared/training/currentWorkout'
import { ButtonLink } from '@/shared/ui/Button'
import { useAppNavigation } from './appNavigation'
import styles from './MobileNavigation.module.css'

const icons = {
  home: 'm3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9',
  training: 'M8 4H6a2 2 0 0 0-2 2v14h16V6a2 2 0 0 0-2-2h-2M8 3h8v4H8zM8 12h2m3 0h3m-8 4h2m3 0h3',
  nutrition: 'M4 11h16a8 8 0 0 1-16 0Zm8 0V4m-4 0c0 2.2 1.8 4 4 4m4-4c0 2.2-1.8 4-4 4',
  progress: 'M4 19V5m0 14h16M7.5 15.5l3.5-4 3 2.5 4.5-5.5',
}

export function MobileNavigation() {
  const { t } = useTranslation('common')
  const { t: trainingText } = useTranslation('training')
  const location = useLocation()
  const links = useAppNavigation()
  const { open } = useJio()
  const { data: workout } = useCurrentWorkout()
  const activeIndex = links.findIndex(({ path }) =>
    matchPath({ path, end: path === '/home' }, location.pathname),
  )
  const current = links[activeIndex]?.path
  const highlight = useRef<HTMLSpanElement>(null)
  const hadSelection = useRef(false)

  useLayoutEffect(() => {
    const node = highlight.current
    if (!node) return
    const selected = activeIndex >= 0
    node.toggleAttribute('data-slide', hadSelection.current && selected)
    // Keep the last position while fading out and set the new position before fading in.
    if (selected) node.style.setProperty('--mobile-nav-offset', `${activeIndex * 100}%`)
    hadSelection.current = selected
  }, [activeIndex])

  return (
    <nav
      className={styles.navigation}
      lang={getLocale()}
      aria-label={t(($) => $.navigation.main)}
      data-mobile-navigation={open ? 'hidden' : 'visible'}
      hidden={open}
    >
      <div className={styles.navigationRow}>
        <div className={styles.dock}>
          <span
            ref={highlight}
            className={styles.highlight}
            data-selected={current ? '' : undefined}
            aria-hidden="true"
          />
          {links.map(({ path, label, icon }) => (
            <Link
              key={path}
              className={styles.link}
              to={path}
              aria-current={path === current ? 'page' : undefined}
              state={{ headerNavFrom: current }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={icons[icon]} />
              </svg>
              <span>{label}</span>
            </Link>
          ))}
        </div>
        {workout && (
          <ButtonLink
            variant="primary"
            shape="circle"
            className={styles.workoutLink}
            to={workoutRoute(workout.id)}
            aria-label={trainingText(($) => $.continue)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path
                className={styles.workoutIconAccent}
                d="M9.5 2.75h5m-2.5 0v3m5.85 2.5 1.65-1.65"
              />
              <circle cx="12" cy="13.5" r="7.75" />
              <path
                className={styles.workoutIconAccent}
                d="M10.75 10.65a.4.4 0 0 0-.6.35v5a.4.4 0 0 0 .6.35l4-2.5a.4.4 0 0 0 0-.7z"
              />
            </svg>
          </ButtonLink>
        )}
      </div>
    </nav>
  )
}
