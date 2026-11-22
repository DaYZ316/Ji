import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import type { ExerciseStats } from '@/shared/exercises/api'
import { Shell } from '@/shared/layout/Shell'
import type { MealCalendar } from '@/shared/nutrition/api'
import { fetchCalendar as fetchMealCalendar } from '@/shared/nutrition/api'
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
import { FloatingField } from '@/shared/ui/FloatingField'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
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

function isMuscle(code: string): code is MuscleCode {
  return (MUSCLES as readonly string[]).includes(code)
}

function currentTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function ProgressPage() {
  const { t } = useTranslation('progress')
  const { t: training } = useTranslation('training')
  const timeZone = currentTimeZone()
  const month = currentMonth()
  const [trendDays, setTrendDays] = useState<'30' | '90' | '180' | '365'>('180')
  const [exercises, setExercises] = useState<RecentExercise[]>()
  const [exercisesLoaded, setExercisesLoaded] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [stats, setStats] = useState<ExerciseStats>()
  const [statsLoaded, setStatsLoaded] = useState(false)
  const [muscleDays, setMuscleDays] = useState<'7' | '30'>('7')
  const [muscles, setMuscles] = useState<MuscleDistribution>()
  const [calendar, setCalendar] = useState<WorkoutCalendar>()
  const [meals, setMeals] = useState<MealCalendar>()
  const [monthLoaded, setMonthLoaded] = useState(false)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState<ErrorDescription>()
  const headingReveal = useReveal<HTMLElement>()
  const trendReveal = useReveal<HTMLElement>()
  const muscleReveal = useReveal<HTMLElement>()
  const monthReveal = useReveal<HTMLElement>()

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
    fetchExerciseProgressStats(selected, timeZone, Number(trendDays), controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setStats(value)
        setStatsLoaded(true)
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setStatsLoaded(true)
        setError(describeError(reason))
      })
    return () => controller.abort()
  }, [selected, timeZone, trendDays, revision])

  useEffect(() => {
    const controller = new AbortController()
    fetchMuscleStats(Number(muscleDays) as 7 | 30, timeZone, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setMuscles(value)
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
        setCalendar(trainingValue)
        setMeals(mealValue)
        setMonthLoaded(true)
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setMonthLoaded(true)
        setError(describeError(reason))
      })
    return () => controller.abort()
  }, [month, timeZone, revision])

  const trainingTotals = (calendar?.days ?? []).reduce(
    (total, day) => ({
      records: total.records + day.recordCount,
      sets: total.sets + day.completedSets,
    }),
    { records: 0, sets: 0 },
  )
  const mealTotals = (meals?.days ?? []).reduce(
    (total, day) => ({
      meals: total.meals + day.mealCount,
      calories: total.calories + day.caloriesKcal,
    }),
    { meals: 0, calories: 0 },
  )

  function muscleName(code: string) {
    return isMuscle(code) ? training(($) => $.muscles[code]) : code
  }

  const selectedExercise = exercises?.find((item) => item.id === selected)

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

      <section
        ref={monthReveal}
        className={styles.monthPanel}
        aria-labelledby="progress-month-title"
        aria-busy={!monthLoaded}
      >
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="progress-month-title">{t(($) => $.month.title)}</h2>
            <p className={styles.sectionNote}>{t(($) => $.month.subtitle)}</p>
          </div>
          <span className={styles.monthBadge}>{month}</span>
        </div>
        {!monthLoaded ? (
          <div
            className={styles.monthSkeleton}
            aria-hidden="true"
            aria-label={t(($) => $.month.loading)}
          >
            {[0, 1, 2, 3].map((slot) => (
              <div key={slot} className={styles.monthSkeletonItem}>
                <Skeleton />
                <Skeleton />
              </div>
            ))}
          </div>
        ) : trainingTotals.records === 0 && mealTotals.meals === 0 ? (
          <p className={styles.empty}>{t(($) => $.month.empty)}</p>
        ) : (
          <dl className={styles.monthStats}>
            <div>
              <dt>{t(($) => $.month.trainingRecords)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{trainingTotals.records}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.records)}</span>
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.month.completedSets)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{trainingTotals.sets}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.sets)}</span>
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.month.meals)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{mealTotals.meals}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.meals)}</span>
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.month.calories)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{Math.round(mealTotals.calories)}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.calories)}</span>
              </dd>
            </div>
          </dl>
        )}
      </section>

      <div className={styles.analyticsGrid}>
        <section
          ref={trendReveal}
          className={styles.panel}
          aria-labelledby="progress-trend-title"
          aria-busy={!exercisesLoaded || (Boolean(selected) && !statsLoaded)}
        >
          <div className={styles.sectionHeading}>
            <div>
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
              <div className={styles.selectWrap}>
                <FloatingField label={t(($) => $.trend.selectLabel)}>
                  <SearchSelect
                    searchable={exercises.length > 6}
                    value={selected ?? ''}
                    onChange={(event) => {
                      setStatsLoaded(false)
                      setStats(undefined)
                      setSelected(event.target.value)
                    }}
                  >
                    {exercises.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </SearchSelect>
                </FloatingField>
              </div>
              <div
                className={styles.pillTrack}
                role="group"
                aria-label={t(($) => $.trend.rangeLabel)}
              >
                {(['30', '90', '180', '365'] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    className={styles.trackOption}
                    aria-pressed={trendDays === days}
                    onClick={() => {
                      setStatsLoaded(false)
                      setTrendDays(days)
                    }}
                  >
                    {t(($) => $.trend[`days${days}`])}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!exercisesLoaded || (Boolean(selected) && !statsLoaded) ? (
            <div
              className={styles.chartSkeleton}
              aria-hidden="true"
              aria-label={t(($) => $.trend.loading)}
            >
              <Skeleton />
              <Skeleton />
            </div>
          ) : exercises && exercises.length === 0 ? (
            <p className={styles.empty}>
              {t(($) => $.trend.noRecent)}{' '}
              <TextButtonLink to="/exercises">{t(($) => $.library)}</TextButtonLink>
            </p>
          ) : (
            <E1rmTrendChart
              className={styles.embeddedChart}
              points={stats?.e1rmTrend ?? []}
              title={selectedExercise?.name ?? t(($) => $.trend.title)}
              unitLabel={t(($) => $.trend.unit)}
              emptyLabel={t(($) => $.trend.empty)}
              latestLabel={t(($) => $.trend.latest)}
              peakLabel={t(($) => $.trend.peak)}
            />
          )}
        </section>

        <section
          ref={muscleReveal}
          className={styles.panel}
          aria-labelledby="progress-muscle-title"
          aria-busy={muscles === undefined && !error}
        >
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="progress-muscle-title">{t(($) => $.muscles.title)}</h2>
              <p className={styles.sectionNote}>{t(($) => $.muscles.subtitle)}</p>
            </div>
            <div
              className={styles.pillTrack}
              role="group"
              aria-label={t(($) => $.muscles.rangeLabel)}
            >
              {(['7', '30'] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  className={styles.trackOption}
                  aria-pressed={muscleDays === days}
                  onClick={() => setMuscleDays(days)}
                >
                  {t(($) => $.muscles[`days${days}`])}
                </button>
              ))}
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
          />
        </section>
      </div>
    </Shell>
  )
}
