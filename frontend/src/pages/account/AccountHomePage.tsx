import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { Shell } from '@/shared/layout/Shell'
import { useCurrentWorkout, workoutRoute } from '@/shared/training/currentWorkout'
import { Avatar } from '@/shared/ui/Avatar'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import {
  calendarTotals,
  currentMonth,
  monthLength,
  monthStart,
  useHomeCalendar,
  useHomePlans,
} from './homeData'
import styles from './AccountHomePage.module.css'

export function AccountHomePage() {
  const { t } = useTranslation('account')
  const { user } = useCurrentUser()
  const workout = useCurrentWorkout()
  const plans = useHomePlans()
  const month = currentMonth()
  const calendar = useHomeCalendar(month)
  const locale = getLocale()
  const monthLabel = formatDate(monthStart(month), locale, { month: 'long' })
  const headingReveal = useReveal<HTMLElement>()
  const dashboardReveal = useReveal<HTMLDivElement>()
  const plansReveal = useReveal<HTMLElement>()
  useErrorNotification('home:current-workout', workout.error)
  const displayName = user?.nickname || user?.username
  const current = workout.data
  const totals = calendar.data ? calendarTotals(calendar.data.days) : undefined
  const recordedDays = calendar.data
    ? new Set(calendar.data.days.map((day) => day.date))
    : undefined

  return (
    <Shell wide>
      <header ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.home.title)}</h1>
          <p className={styles.description}>{t(($) => $.home.description)}</p>
        </div>
        {user && displayName && (
          <Link className={styles.identity} to="/profile">
            <span className={styles.avatar} aria-hidden="true">
              <Avatar seed={user.id} url={user.avatarUrl} />
            </span>
            <span className={styles.identityName}>{displayName}</span>
            <ArrowIcon direction="up-right" />
          </Link>
        )}
      </header>
      <div ref={dashboardReveal} className={styles.dashboard}>
        <section
          className={styles.focus}
          data-state={current ? 'active' : 'ready'}
          aria-labelledby="home-focus-title"
          aria-busy={!workout.loaded}
        >
          <div className={styles.focusCopy}>
            {!workout.loaded ? (
              <h2 id="home-focus-title">{t(($) => $.home.current.checking)}</h2>
            ) : current ? (
              <>
                <p className={styles.eyebrow}>
                  {current.status === 'PAUSED'
                    ? t(($) => $.home.current.paused)
                    : t(($) => $.home.current.inProgress)}
                </p>
                <h2 id="home-focus-title">{current.name}</h2>
                <p className={styles.focusNote}>{t(($) => $.home.current.resumeNote)}</p>
              </>
            ) : (
              <>
                <p className={styles.eyebrow}>{t(($) => $.home.ready.eyebrow)}</p>
                <h2 id="home-focus-title">{t(($) => $.home.ready.title)}</h2>
                <p className={styles.focusNote}>{t(($) => $.home.ready.note)}</p>
              </>
            )}
          </div>
          <div className={styles.focusAction}>
            {workout.loaded ? (
              <ButtonLink
                className={styles.focusButton}
                to={current ? workoutRoute(current.id) : '/training'}
              >
                <ArrowButtonContent
                  direction="right"
                  label={current ? t(($) => $.home.current.resume) : t(($) => $.home.ready.start)}
                />
              </ButtonLink>
            ) : (
              <span className={styles.focusSkeleton} aria-hidden="true">
                <Skeleton shape="rectangle" />
              </span>
            )}
          </div>
        </section>
        <section
          className={styles.month}
          aria-labelledby="home-month-title"
          aria-busy={!calendar.loaded}
        >
          <div className={styles.sectionHeading}>
            <h2 id="home-month-title">{t(($) => $.home.month.title, { month: monthLabel })}</h2>
            <TextButtonLink to="/training#training-history">
              {t(($) => $.home.month.history)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
          </div>
          {calendar.data ? (
            <div className={styles.trail} aria-hidden="true">
              {Array.from({ length: monthLength(month) }, (_, index) => {
                const day = `${month}-${String(index + 1).padStart(2, '0')}`
                return <span key={day} data-recorded={recordedDays?.has(day) ? '' : undefined} />
              })}
            </div>
          ) : calendar.loaded ? null : (
            <span className={styles.trailLoading} aria-hidden="true">
              <Skeleton shape="rectangle" />
            </span>
          )}
          <dl className={styles.stats}>
            <MonthStat
              label={t(($) => $.home.month.recordDays)}
              value={totals?.days}
              unit={t(($) => $.home.month.daysUnit)}
              loading={!calendar.loaded}
              locale={locale}
            />
            <MonthStat
              label={t(($) => $.home.month.records)}
              value={totals?.records}
              unit={t(($) => $.home.month.recordsUnit)}
              loading={!calendar.loaded}
              locale={locale}
            />
            <MonthStat
              label={t(($) => $.home.month.sets)}
              value={totals?.sets}
              unit={t(($) => $.home.month.setsUnit)}
              loading={!calendar.loaded}
              locale={locale}
            />
          </dl>
          {totals?.records === 0 && (
            <p className={styles.monthEmpty}>{t(($) => $.home.month.empty)}</p>
          )}
          {!calendar.loaded && (
            <span className={styles.srOnly} role="status">
              {t(($) => $.home.month.loading)}
            </span>
          )}
        </section>
      </div>
      <section
        ref={plansReveal}
        className={styles.plans}
        aria-labelledby="home-plans-title"
        aria-busy={!plans.loaded}
      >
        <div className={styles.sectionHeading}>
          <h2 id="home-plans-title">{t(($) => $.home.plans.title)}</h2>
          <TextButtonLink to="/training">
            {t(($) => $.home.plans.all)}
            <ArrowIcon direction="up-right" />
          </TextButtonLink>
        </div>
        {plans.data && plans.data.length > 0 && (
          <ul className={styles.planList}>
            {plans.data.slice(0, 3).map((plan) => (
              <li key={plan.id}>
                <Link
                  className={styles.planRow}
                  to={`/training/plans/${encodeURIComponent(plan.id)}/read`}
                >
                  <span className={styles.planMain}>
                    <span className={styles.planName}>{plan.name}</span>
                    <span className={styles.planMeta}>
                      {t(($) => $.home.plans.exercises, { count: plan.exerciseCount })}
                    </span>
                  </span>
                  <span className={styles.planArrow} aria-hidden="true">
                    <ArrowIcon direction="up-right" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {plans.data?.length === 0 && (
          <div className={styles.empty}>
            <div className={styles.emptyCopy}>
              <h3>{t(($) => $.home.plans.emptyTitle)}</h3>
              <p>{t(($) => $.home.plans.emptyNote)}</p>
            </div>
            <ButtonLink className={styles.emptyAction} to="/training/plans/new">
              <ArrowButtonContent direction="right" label={t(($) => $.home.plans.create)} />
            </ButtonLink>
          </div>
        )}
        {!plans.loaded && (
          <ul className={styles.planList} aria-hidden="true">
            {[0, 1, 2].map((row) => (
              <li key={row} className={styles.planSkeleton}>
                <Skeleton />
                <Skeleton />
              </li>
            ))}
          </ul>
        )}
        {!plans.loaded && (
          <span className={styles.srOnly} role="status">
            {t(($) => $.home.plans.loading)}
          </span>
        )}
      </section>
    </Shell>
  )
}

function MonthStat({
  label,
  value,
  unit,
  loading,
  locale,
}: {
  label: string
  value?: number
  unit: string
  loading: boolean
  locale: Locale
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {value === undefined ? (
          loading ? (
            <span className={styles.statLoading} aria-hidden="true">
              <Skeleton />
            </span>
          ) : (
            <span className={styles.missing}>—</span>
          )
        ) : (
          <>
            <span className={styles.figure}>{formatNumber(value, locale)}</span>
            <span className={styles.unit}>{unit}</span>
          </>
        )}
      </dd>
    </div>
  )
}
