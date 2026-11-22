import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import type { ExerciseStats } from '@/shared/exercises/api'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import type { MealCalendar } from '@/shared/nutrition/api'
import { fetchCalendar as fetchMealCalendar, localDateString } from '@/shared/nutrition/api'
import { formatMetricValue } from '@/shared/training/e1rm'
import { E1rmTrendChart } from '@/shared/training/E1rmTrendChart'
import { MuscleDistributionChart } from '@/shared/training/MuscleDistributionChart'
import type {
  MuscleDistribution,
  RecentExercise,
  WorkoutCalendar,
} from '@/shared/training/progress'
import {
  fetchExerciseProgressStats,
  fetchMuscleStats,
  fetchRecentExercises,
  fetchWorkoutCalendar,
} from '@/shared/training/progress'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { currentMonthString } from './cadence'
import { MonthlyCadencePanel } from './MonthlyCadencePanel'
import styles from './ProgressPage.module.css'

const MUSCLES = [
  'CHEST',
  'BACK',
  'SHOULDERS',
  'BICEPS',
  'TRICEPS',
  'FOREARMS',
  'GLUTES',
  'QUADRICEPS',
  'HAMSTRINGS',
  'CALVES',
  'CORE',
  'ADDUCTORS',
  'ABDUCTORS',
  'FULL_BODY',
  'NECK',
] as const

type MuscleCode = (typeof MUSCLES)[number]

const TREND_DAYS = ['30', '90', '180', '365'] as const
const MUSCLE_DAYS = ['7', '30'] as const

function isMuscle(code: string): code is MuscleCode {
  return (MUSCLES as readonly string[]).includes(code)
}

function currentTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function ProgressPage() {
  const { t } = useTranslation('progress')
  const { t: training } = useTranslation('training')
  const locale = getLocale()
  const timeZone = currentTimeZone()
  const today = localDateString()
  const currentMonth = currentMonthString()
  const [month, setMonth] = useState(currentMonth)
  const [monthDirection, setMonthDirection] = useState<'prev' | 'next' | null>(null)
  const [trendDays, setTrendDays] = useState<(typeof TREND_DAYS)[number]>('180')
  const [exercises, setExercises] = useState<RecentExercise[]>()
  const [exercisesLoaded, setExercisesLoaded] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [statsResult, setStatsResult] = useState<{ key: string; data: ExerciseStats }>()
  const [muscleDays, setMuscleDays] = useState<(typeof MUSCLE_DAYS)[number]>('7')
  const [muscleResult, setMuscleResult] = useState<{
    days: string
    data: MuscleDistribution
  }>()
  const [monthResult, setMonthResult] = useState<{
    month: string
    training: WorkoutCalendar
    meal: MealCalendar
  }>()
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState<ErrorDescription>()
  const headingReveal = useReveal<HTMLElement>()
  const trendReveal = useReveal<HTMLElement>()
  const muscleReveal = useReveal<HTMLElement>()
  const monthReveal = useReveal<HTMLDivElement>()

  useErrorNotification('progress:data', error)

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('ji:workout-updated', refresh)
    window.addEventListener('ji:nutrition-updated', refresh)
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => {
      window.removeEventListener('ji:workout-updated', refresh)
      window.removeEventListener('ji:nutrition-updated', refresh)
      window.removeEventListener('ji:agent-data-updated', refresh)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchRecentExercises(6, controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return
        setExercises(items)
        setExercisesLoaded(true)
        setSelected((value) =>
          value && items.some((item) => item.id === value) ? value : items[0]?.id,
        )
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setExercisesLoaded(true)
        setError(describeError(reason))
      })
    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    const requestKey = `${selected}:${trendDays}`
    fetchExerciseProgressStats(selected, timeZone, Number(trendDays), controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setStatsResult({ key: requestKey, data: value })
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(describeError(reason))
      })
    return () => controller.abort()
  }, [selected, timeZone, trendDays, revision])

  useEffect(() => {
    const controller = new AbortController()
    fetchMuscleStats(Number(muscleDays) as 7 | 30, timeZone, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setMuscleResult({ days: muscleDays, data: value })
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(describeError(reason))
      })
    return () => controller.abort()
  }, [muscleDays, timeZone, revision])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      fetchWorkoutCalendar(month, timeZone, controller.signal),
      fetchMealCalendar(month, controller.signal),
    ])
      .then(([trainingValue, mealValue]) => {
        if (controller.signal.aborted) return
        setMonthResult({ month, training: trainingValue, meal: mealValue })
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(describeError(reason))
      })
    return () => controller.abort()
  }, [month, timeZone, revision])

  function handleMonthChange(nextMonth: string) {
    const clamped = nextMonth > currentMonth ? currentMonth : nextMonth
    if (clamped === month) return
    setMonthDirection(clamped < month ? 'prev' : 'next')
    setMonth(clamped)
  }

  function muscleName(code: string) {
    return isMuscle(code) ? training(($) => $.muscles[code]) : code
  }

  const selectedExercise = exercises?.find((item) => item.id === selected)
  const requestedStatsKey = selected ? `${selected}:${trendDays}` : null
  const stats = statsResult?.data
  const statsInitialLoading =
    !exercisesLoaded || (Boolean(requestedStatsKey) && !statsResult && !error)
  const statsRefreshing = Boolean(
    requestedStatsKey && statsResult && statsResult.key !== requestedStatsKey && !error,
  )

  const muscles = muscleResult?.data
  const musclesRefreshing = Boolean(muscleResult && muscleResult.days !== muscleDays && !error)

  const monthLoaded = monthResult !== undefined || Boolean(error)
  const monthRefreshing = Boolean(monthResult && monthResult.month !== month && !error)

  return (
    <Shell wide>
      <header ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.title)}</h1>
          <p className={styles.description}>{t(($) => $.description)}</p>
        </div>
        <ButtonLink className={styles.headerAction} motion="expand" to="/exercises">
          {t(($) => $.library)}
          <ArrowIcon direction="up-right" />
        </ButtonLink>
      </header>

      <div ref={monthReveal}>
        <MonthlyCadencePanel
          month={month}
          currentMonth={currentMonth}
          today={today}
          locale={locale}
          loaded={monthLoaded}
          refreshing={monthRefreshing}
          monthDirection={monthDirection}
          workoutCalendar={monthResult?.training}
          mealCalendar={monthResult?.meal}
          onMonthChange={handleMonthChange}
        />
      </div>

      <div className={styles.analyticsGrid}>
        <section
          ref={trendReveal}
          className={styles.panel}
          aria-labelledby="progress-trend-title"
          aria-busy={statsInitialLoading || statsRefreshing}
        >
          <div className={styles.sectionHeading}>
            <div className={styles.headingWithAccent}>
              <h2 id="progress-trend-title">{t(($) => $.trend.title)}</h2>
              <p className={styles.sectionNote}>{t(($) => $.trend.subtitle)}</p>
            </div>
            {selected && (
              <TextButtonLink
                className={styles.detailLink}
                to={`/exercises/${encodeURIComponent(selected)}`}
              >
                {t(($) => $.trend.openDetail)}
                <ArrowIcon direction="up-right" />
              </TextButtonLink>
            )}
          </div>

          {exercises && exercises.length > 0 && (
            <div className={styles.trendControls}>
              <div
                className={styles.exercisePills}
                role="group"
                aria-label={t(($) => $.trend.selectLabel)}
              >
                {exercises.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={styles.exercisePill}
                    aria-pressed={item.id === selected}
                    onClick={() => setSelected(item.id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
              <div className={styles.rangeSwitch}>
                <SegmentedControl
                  label={t(($) => $.trend.rangeLabel)}
                  value={trendDays}
                  options={TREND_DAYS.map((days) => ({
                    value: days,
                    label: t(($) => $.trend[`days${days}`]),
                  }))}
                  onChange={(value) => setTrendDays(value as (typeof TREND_DAYS)[number])}
                  variant="option"
                />
              </div>
            </div>
          )}

          {statsInitialLoading ? (
            <div
              className={styles.chartSkeleton}
              aria-hidden="true"
              aria-label={t(($) => $.trend.loading)}
            >
              <Skeleton />
              <Skeleton />
            </div>
          ) : exercises && exercises.length === 0 ? (
            <div className={styles.trendEmpty}>
              <svg
                className={styles.emptyChartIcon}
                viewBox="0 0 64 44"
                fill="none"
                aria-hidden="true"
              >
                <path d="M6 34h52" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path
                  className={styles.emptyChartAccent}
                  d="M10 28 24 19l14 4 16-13"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="54" cy="10" r="3" fill="currentColor" />
              </svg>
              <p className={styles.empty}>{t(($) => $.trend.noRecent)}</p>
              <div className={styles.emptyActions}>
                <ButtonLink motion="expand" to="/training">
                  {t(($) => $.trend.startTraining)}
                  <ArrowIcon direction="right" />
                </ButtonLink>
                <TextButtonLink to="/exercises">
                  {t(($) => $.library)}
                  <ArrowIcon direction="up-right" />
                </TextButtonLink>
              </div>
            </div>
          ) : (
            <>
              <E1rmTrendChart
                className={styles.embeddedChart}
                points={stats?.e1rmTrend ?? []}
                title={selectedExercise?.name ?? t(($) => $.trend.title)}
                unitLabel={t(($) => $.trend.unit)}
                emptyLabel={t(($) => $.trend.empty)}
                latestLabel={t(($) => $.trend.latest)}
                peakLabel={t(($) => $.trend.peak)}
                deltaLabel={t(($) => $.trend.delta)}
                loading={statsRefreshing}
              />

              {stats && (
                <dl className={styles.trendHighlights}>
                  <div>
                    <dt>{t(($) => $.trend.bestWeight)}</dt>
                    <dd>
                      <strong className={styles.highlightFigure}>
                        {stats.bestWeight !== null ? formatMetricValue(stats.bestWeight) : '—'}
                      </strong>
                      {stats.bestWeight !== null && (
                        <span className={styles.unit}>{t(($) => $.trend.unit)}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.trend.bestVolume)}</dt>
                    <dd>
                      <strong className={styles.highlightFigure}>
                        {stats.bestSetVolume !== null
                          ? formatMetricValue(stats.bestSetVolume)
                          : '—'}
                      </strong>
                      {stats.bestSetVolume !== null && (
                        <span className={styles.unit}>{t(($) => $.trend.unit)}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.trend.effectiveSets)}</dt>
                    <dd>
                      <strong className={styles.highlightFigure}>{stats.totalEffectiveSets}</strong>
                      <span className={styles.unit}>{t(($) => $.trend.setsUnit)}</span>
                    </dd>
                  </div>
                </dl>
              )}
            </>
          )}
        </section>

        <section
          ref={muscleReveal}
          className={styles.panel}
          aria-labelledby="progress-muscle-title"
          aria-busy={(muscles === undefined && !error) || musclesRefreshing}
        >
          <div className={styles.sectionHeading}>
            <div className={styles.headingWithAccent}>
              <h2 id="progress-muscle-title">{t(($) => $.muscles.title)}</h2>
              <p className={styles.sectionNote}>{t(($) => $.muscles.subtitle)}</p>
            </div>
            <div className={styles.rangeSwitch}>
              <SegmentedControl
                label={t(($) => $.muscles.rangeLabel)}
                value={muscleDays}
                options={MUSCLE_DAYS.map((days) => ({
                  value: days,
                  label: t(($) => $.muscles[`days${days}`]),
                }))}
                onChange={(value) => setMuscleDays(value as (typeof MUSCLE_DAYS)[number])}
                variant="option"
              />
            </div>
          </div>
          <MuscleDistributionChart
            className={styles.embeddedChart}
            items={(muscles?.muscles ?? []).map((entry) => ({
              key: entry.muscle,
              label: muscleName(entry.muscle),
              primarySets: entry.primarySets,
              secondarySets: entry.secondarySets,
            }))}
            title={t(($) => $.muscles.workouts, { count: muscles?.workoutCount ?? 0 })}
            unitLabel={t(($) => $.muscles.setsUnit)}
            emptyLabel={t(($) => $.muscles.empty)}
            totalOverride={muscles?.totalEffectiveSets}
            primaryLegendLabel={t(($) => $.muscles.primaryLegend)}
            secondaryLegendLabel={t(($) => $.muscles.secondaryLegend)}
            frontLabel={t(($) => $.muscles.frontLabel)}
            backLabel={t(($) => $.muscles.backLabel)}
            topLabel={t(($) => $.muscles.topLabel)}
            loading={musclesRefreshing}
          />
        </section>
      </div>
    </Shell>
  )
}
