import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { useCurrentWorkout } from '@/shared/training/currentWorkout'
import { Shell } from '@/shared/layout/Shell'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { getProfile, type Profile } from './api'
import styles from './AccountHomePage.module.css'

function useGreetingKey() {
  const hour = new Date().getHours()
  if (hour < 6) return 'night' as const
  if (hour < 12) return 'morning' as const
  if (hour < 14) return 'noon' as const
  if (hour < 18) return 'afternoon' as const
  return 'evening' as const
}

export function AccountHomePage() {
  const { t } = useTranslation('accountHome')
  const greetingKey = useGreetingKey()
  const { data: workout } = useCurrentWorkout()
  const [profile, setProfile] = useState<Pick<Profile, 'nickname'> | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    getProfile(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setProfile(data)
      })
      .catch(() => {
        /* Profile is optional for greeting; silently fall back to no name. */
      })
    return () => controller.abort()
  }, [])

  const name = profile?.nickname
  const greeting = name
    ? t(($) => $.greeting[greetingKey], { name })
    : t(($) => $.greetingAnon[greetingKey])

  return (
    <Shell wide>
      <div className={styles.page}>
        {/* ── Greeting ───────────────────────── */}
        <section className={styles.greeting} aria-labelledby="home-greeting">
          <h1 id="home-greeting">{greeting}</h1>
          <p className={styles.subtitle}>{t(($) => $.subtitle)}</p>
        </section>

        {/* ── Active Workout Banner ──────────── */}
        {workout && (
          <Link to={`/training/workouts/${workout.id}`} className={styles.workoutBanner}>
            <div className={styles.workoutPulse} aria-hidden="true" />
            <div className={styles.workoutInfo}>
              <span className={styles.workoutLabel}>{t(($) => $.activeWorkout)}</span>
              <strong>{workout.name}</strong>
            </div>
            <ArrowButtonContent direction="right" label={t(($) => $.continueWorkout)} />
          </Link>
        )}

        {/* ── Quick Actions ──────────────────── */}
        <section className={styles.actions} aria-label={t(($) => $.quickActions)}>
          <Link to="/training" className={styles.card}>
            <div className={styles.cardIcon} aria-hidden="true">
              <TrainingIcon />
            </div>
            <div className={styles.cardBody}>
              <h2>{t(($) => $.training)}</h2>
              <p>{t(($) => $.trainingDescription)}</p>
            </div>
            <span className={styles.cardArrow} aria-hidden="true">
              ↗
            </span>
          </Link>
          <Link to="/exercises" className={styles.card}>
            <div className={styles.cardIcon} aria-hidden="true">
              <ExercisesIcon />
            </div>
            <div className={styles.cardBody}>
              <h2>{t(($) => $.exercises)}</h2>
              <p>{t(($) => $.exercisesDescription)}</p>
            </div>
            <span className={styles.cardArrow} aria-hidden="true">
              ↗
            </span>
          </Link>
          <Link to="/profile" className={styles.card}>
            <div className={styles.cardIcon} aria-hidden="true">
              <ProfileIcon />
            </div>
            <div className={styles.cardBody}>
              <h2>{t(($) => $.profile)}</h2>
              <p>{t(($) => $.profileDescription)}</p>
            </div>
            <span className={styles.cardArrow} aria-hidden="true">
              ↗
            </span>
          </Link>
        </section>

        {/* ── Stats Row ──────────────────────── */}
        <section className={styles.stats} aria-label={t(($) => $.overview)}>
          <div className={styles.statItem}>
            <span className={styles.statNumber}>876</span>
            <span className={styles.statUnit}>{t(($) => $.exerciseCount)}</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statNumber}>3</span>
            <span className={styles.statUnit}>{t(($) => $.stepCount)}</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statNumber}>10</span>
            <span className={styles.statUnit}>{t(($) => $.planLimit)}</span>
          </div>
        </section>

        {/* ── Feature Highlights ─────────────── */}
        <section className={styles.highlights}>
          <article className={styles.highlight}>
            <span className={styles.highlightNumber} aria-hidden="true">
              01
            </span>
            <h3>{t(($) => $.planTitle)}</h3>
            <p>{t(($) => $.planDescription)}</p>
          </article>
          <article className={styles.highlight}>
            <span className={styles.highlightNumber} aria-hidden="true">
              02
            </span>
            <h3>{t(($) => $.logTitle)}</h3>
            <p>{t(($) => $.logDescription)}</p>
          </article>
          <article className={styles.highlight}>
            <span className={styles.highlightNumber} aria-hidden="true">
              03
            </span>
            <h3>{t(($) => $.reviewTitle)}</h3>
            <p>{t(($) => $.reviewDescription)}</p>
          </article>
        </section>
      </div>
    </Shell>
  )
}

/* ── Inline SVG Icons ─────────────────────────── */

function TrainingIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="1" y="10" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.8" />
      <rect x="19" y="10" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.8" />
      <line
        x1="5"
        y1="12"
        x2="19"
        y2="12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="5" y="7" width="3" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <rect x="16" y="7" width="3" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function ExercisesIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <line
        x1="8"
        y1="10"
        x2="16"
        y2="10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="8"
        y1="14"
        x2="13"
        y2="14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ProfileIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="9" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M4 20c0-3.314 3.582-6 8-6s8 2.686 8 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
