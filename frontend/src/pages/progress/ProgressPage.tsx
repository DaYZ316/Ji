import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import type { ExerciseStats } from '@/shared/exercises/api'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import type { MealCalendar, WeightEntry, WeightTrend } from '@/shared/nutrition/api'
import {
  announceNutritionUpdated,
  announceWeightUpdated,
  deleteWeightEntry,
  fetchCalendar as fetchMealCalendar,
  fetchDaily,
  fetchProfile,
  fetchWeightTrend,
  localDateString,
  saveProfile,
  saveWeightEntry,
} from '@/shared/nutrition/api'
import { WeightTrendChart } from '@/shared/nutrition/WeightTrendChart'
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
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DatePicker } from '@/shared/ui/DatePicker'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButton, TextButtonLink } from '@/shared/ui/TextButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'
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
const WEIGHT_DAYS = ['30', '90', '180', '365'] as const

function isMuscle(code: string): code is MuscleCode {
  return (MUSCLES as readonly string[]).includes(code)
}

function currentTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

function signedValue(value: number) {
  return value > 0 ? `+${formatMetricValue(value)}` : formatMetricValue(value)
}

function MetricHint({ content }: { content: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Tooltip content={content} open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        shape="circle"
        motion="fade"
        className={styles.metricHint}
        aria-label={content}
        onClick={(event) => {
          // Radix closes the tooltip when its trigger is clicked; keep the click-to-open behavior.
          event.preventDefault()
          setOpen(true)
        }}
      >
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.8" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M6.2 6.25c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8c0 .85-.55 1.58-1.35 1.82-.35.1-.55.4-.55.76v.32"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="7.9" cy="11.4" r="0.85" fill="currentColor" />
        </svg>
      </Button>
    </Tooltip>
  )
}

export function ProgressPage() {
  const { t } = useTranslation('progress')
  const { t: training } = useTranslation('training')
  const { t: nutrition } = useTranslation('nutrition')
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
  const [weightDays, setWeightDays] = useState<(typeof WEIGHT_DAYS)[number]>('90')
  const [weightResult, setWeightResult] = useState<{ days: string; data: WeightTrend }>()
  const [weightEditorOpen, setWeightEditorOpen] = useState(false)
  const [weightDate, setWeightDate] = useState(today)
  const [weightValue, setWeightValue] = useState('')
  const [weightNotes, setWeightNotes] = useState('')
  const [weightSaving, setWeightSaving] = useState(false)
  const [weightDeleting, setWeightDeleting] = useState(false)
  const [weightFormError, setWeightFormError] = useState<string>()
  const [weightDeleteOpen, setWeightDeleteOpen] = useState(false)
  const [weightOutsideEntry, setWeightOutsideEntry] = useState<{
    date: string
    entry: WeightEntry | null
  }>()
  const [calibrating, setCalibrating] = useState(false)
  const weightAttempt = useRef<{ operationId: string; occurredAt: string } | null>(null)
  const weightDateRequest = useRef('')
  const weightDialog = useRef<HTMLDialogElement>(null)
  const weightEditorTitleId = useId()
  const toast = useToast()
  const headingReveal = useReveal<HTMLElement>()
  const trendEntrance = useRevealState<HTMLElement>({ reveal: true })
  const muscleReveal = useReveal<HTMLElement>()
  const monthReveal = useReveal<HTMLDivElement>()
  const weightEntrance = useRevealState<HTMLElement>({ reveal: true })

  useErrorNotification('progress:data', error)

  useEffect(() => {
    const node = weightDialog.current
    if (!node || !weightEditorOpen) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [weightEditorOpen])

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('ji:workout-updated', refresh)
    window.addEventListener('ji:nutrition-updated', refresh)
    window.addEventListener('ji:agent-data-updated', refresh)
    window.addEventListener('ji:weight-updated', refresh)
    return () => {
      window.removeEventListener('ji:workout-updated', refresh)
      window.removeEventListener('ji:nutrition-updated', refresh)
      window.removeEventListener('ji:agent-data-updated', refresh)
      window.removeEventListener('ji:weight-updated', refresh)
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

  useEffect(() => {
    const controller = new AbortController()
    fetchWeightTrend(Number(weightDays), timeZone, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setWeightResult({ days: weightDays, data: value })
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(describeError(reason))
      })
    return () => controller.abort()
  }, [weightDays, timeZone, revision])

  function handleMonthChange(nextMonth: string) {
    const clamped = nextMonth > currentMonth ? currentMonth : nextMonth
    if (clamped === month) return
    setMonthDirection(clamped < month ? 'prev' : 'next')
    setMonth(clamped)
  }

  function muscleName(code: string) {
    return isMuscle(code) ? training(($) => $.muscles[code]) : code
  }

  const weight = weightResult?.data
  const adaptive = weight?.adaptiveTdee
  const adaptiveConfidence = adaptive?.confidence ?? null
  const weightEntryForDate =
    weight?.points.find((point) => point.date === weightDate) ??
    (weightOutsideEntry?.date === weightDate ? (weightOutsideEntry.entry ?? undefined) : undefined)

  function openWeightEditor(date = today) {
    const point = weight?.points.find((item) => item.date === date)
    const fallback = weight?.latestEntry?.weightKg ?? weight?.profileWeightKg
    weightDateRequest.current = date
    setWeightOutsideEntry(undefined)
    setWeightDate(date)
    setWeightValue(point ? String(point.weightKg) : fallback != null ? String(fallback) : '')
    setWeightNotes(point?.notes ?? '')
    setWeightFormError(undefined)
    weightAttempt.current = null
    setWeightEditorOpen(true)
  }

  function changeWeightDate(next: string) {
    setWeightDate(next)
    setWeightFormError(undefined)
    weightAttempt.current = null
    weightDateRequest.current = next
    const point = weight?.points.find((item) => item.date === next)
    if (point) {
      setWeightOutsideEntry(undefined)
      setWeightValue(String(point.weightKg))
      setWeightNotes(point.notes ?? '')
      return
    }
    // Unrecorded date: never carry the previous day's value or notes over.
    setWeightOutsideEntry(undefined)
    const fallback = weight?.latestEntry?.weightKg ?? weight?.profileWeightKg
    setWeightValue(fallback != null ? String(fallback) : '')
    setWeightNotes('')
    // Dates before the loaded window are absent from points; fetch that day so saving keeps
    // the stored version (instead of a 409 conflict) and deletion stays available.
    if (weight && next < weight.startDate) {
      fetchDaily(next, timeZone)
        .then((daily) => {
          if (weightDateRequest.current !== next) return
          setWeightOutsideEntry({ date: next, entry: daily.weightEntry })
          if (daily.weightEntry) {
            setWeightValue(String(daily.weightEntry.weightKg))
            setWeightNotes(daily.weightEntry.notes ?? '')
          }
        })
        .catch((reason: unknown) => {
          if (weightDateRequest.current === next) setError(describeError(reason))
        })
    }
  }

  async function commitWeight() {
    const value = Number(weightValue)
    if (!Number.isFinite(value) || value < 20 || value > 500) {
      setWeightFormError(t(($) => $.weight.editor.invalid))
      return
    }
    setWeightSaving(true)
    const attempt = weightAttempt.current ?? {
      operationId: crypto.randomUUID(),
      occurredAt: new Date().toISOString(),
    }
    weightAttempt.current = attempt
    try {
      const notes = weightNotes.trim()
      const saved = await saveWeightEntry(
        weightDate,
        {
          ...attempt,
          weightKg: Math.round(value * 10) / 10,
          notes: notes ? notes.slice(0, 200) : null,
          version: weightEntryForDate?.version ?? 0,
        },
        timeZone,
      )
      if (weightOutsideEntry?.date === weightDate) {
        // Out-of-window entries are not refreshed with points; keep the returned version.
        setWeightOutsideEntry({ date: weightDate, entry: saved })
      }
      weightAttempt.current = null
      setWeightFormError(undefined)
      toast.show({
        id: 'progress-weight-saved',
        tone: 'success',
        title: t(($) => $.weight.editor.saved),
      })
      announceWeightUpdated()
      setWeightEditorOpen(false)
    } catch (reason: unknown) {
      if (
        reason instanceof ApiError &&
        !reason.outcomeUnknown &&
        reason.status >= 400 &&
        reason.status < 500
      ) {
        weightAttempt.current = null
      }
      setError(describeError(reason))
    } finally {
      setWeightSaving(false)
    }
  }

  async function removeWeight() {
    if (!weightEntryForDate || weightDeleting) return
    setWeightDeleting(true)
    try {
      await deleteWeightEntry(weightDate, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: weightEntryForDate.version,
      })
      toast.show({
        id: 'progress-weight-deleted',
        tone: 'success',
        title: t(($) => $.weight.editor.deleted, { date: weightDate }),
      })
      setWeightDeleteOpen(false)
      if (weightOutsideEntry?.date === weightDate) {
        setWeightOutsideEntry({ date: weightDate, entry: null })
      }
      setWeightValue('')
      setWeightNotes('')
      announceWeightUpdated()
    } catch (reason: unknown) {
      setError(describeError(reason))
    } finally {
      setWeightDeleting(false)
    }
  }

  async function calibrateTarget() {
    const recommended = adaptive?.recommendedTargets
    if (!adaptive || !recommended || calibrating) return
    setCalibrating(true)
    try {
      const current = await fetchProfile(undefined, timeZone)
      await saveProfile(
        {
          operationId: crypto.randomUUID(),
          occurredAt: new Date().toISOString(),
          goal: adaptive.goal,
          targetCaloriesKcal: recommended.caloriesKcal,
          targetProteinG: recommended.proteinG,
          targetCarbsG: recommended.carbsG,
          targetFatG: recommended.fatG,
          trainingDayBonusEnabled: current.trainingDayBonusEnabled,
          version: current.version,
        },
        timeZone,
      )
      toast.show({
        id: 'progress-weight-calibrated',
        tone: 'success',
        title: t(($) => $.weight.adaptive.calibrated),
      })
      announceNutritionUpdated()
    } catch (reason: unknown) {
      setError(describeError(reason))
    } finally {
      setCalibrating(false)
    }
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
  const musclesInitialLoading = muscles === undefined && !error
  const musclesRefreshing = Boolean(muscleResult && muscleResult.days !== muscleDays && !error)

  const monthLoaded = monthResult !== undefined || Boolean(error)
  const monthRefreshing = Boolean(monthResult && monthResult.month !== month && !error)

  const weightInitialLoading = !weightResult && !error
  const weightRefreshing = Boolean(weightResult && weightResult.days !== weightDays && !error)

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
          ref={trendEntrance.ref}
          className={styles.openSection}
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
              <div className={styles.chartHeaderSkeleton}>
                <span className={styles.skeletonChartTitle}>
                  <Skeleton />
                </span>
                <div className={styles.skeletonStatGroup}>
                  <span className={styles.skeletonStatPill}>
                    <Skeleton />
                  </span>
                  <span className={styles.skeletonStatPill}>
                    <Skeleton />
                  </span>
                </div>
              </div>
              <div className={styles.chartCanvasSkeleton}>
                <Skeleton shape="rectangle" />
              </div>
              <dl className={styles.trendHighlights}>
                {[0, 1, 2].map((slot) => (
                  <div key={slot} className={styles.runwaySkeletonItem}>
                    <dt>
                      <span className={styles.skeletonRunwayLabel}>
                        <Skeleton />
                      </span>
                    </dt>
                    <dd>
                      <span className={styles.skeletonRunwayFigure}>
                        <Skeleton />
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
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
                        {stats.bestWeight !== null ? (
                          <AnimatedNumber
                            value={stats.bestWeight}
                            decimals={1}
                            active={trendEntrance.revealed}
                            delay={140}
                            duration={580}
                            format={formatMetricValue}
                          />
                        ) : (
                          '—'
                        )}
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
                        {stats.bestSetVolume !== null ? (
                          <AnimatedNumber
                            value={stats.bestSetVolume}
                            decimals={1}
                            active={trendEntrance.revealed}
                            delay={210}
                            duration={580}
                            format={formatMetricValue}
                          />
                        ) : (
                          '—'
                        )}
                      </strong>
                      {stats.bestSetVolume !== null && (
                        <span className={styles.unit}>{t(($) => $.trend.unit)}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.trend.effectiveSets)}</dt>
                    <dd>
                      <strong className={styles.highlightFigure}>
                        <AnimatedNumber
                          value={stats.totalEffectiveSets}
                          active={trendEntrance.revealed}
                          delay={280}
                          duration={540}
                        />
                      </strong>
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
          className={styles.focusPanel}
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
          {musclesInitialLoading ? (
            <div className={styles.chartSkeleton} aria-hidden="true">
              <div className={styles.chartHeaderSkeleton}>
                <span className={styles.skeletonChartTitle}>
                  <Skeleton />
                </span>
                <div className={styles.skeletonStatGroup}>
                  <span className={styles.skeletonStatPill}>
                    <Skeleton />
                  </span>
                  <span className={styles.skeletonStatPill}>
                    <Skeleton />
                  </span>
                </div>
              </div>
              <div className={styles.muscleSkeletonBody}>
                <div className={styles.muscleBarsSkeleton}>
                  {[0, 1, 2, 3, 4].map((slot) => (
                    <div key={slot} className={styles.muscleBarRowSkeleton}>
                      <div className={styles.muscleBarHeadSkeleton}>
                        <span className={styles.skeletonRunwayLabel}>
                          <Skeleton />
                        </span>
                        <span className={styles.skeletonStatPill}>
                          <Skeleton />
                        </span>
                      </div>
                      <span className={styles.skeletonProgressTrack}>
                        <Skeleton />
                      </span>
                    </div>
                  ))}
                </div>
                <div className={styles.muscleMapSkeleton}>
                  <Skeleton shape="rectangle" />
                </div>
              </div>
            </div>
          ) : (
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
              loading={musclesRefreshing}
            />
          )}
        </section>
      </div>

      <section
        ref={weightEntrance.ref}
        className={styles.weightSection}
        aria-labelledby="progress-weight-title"
        aria-busy={weightInitialLoading || weightRefreshing}
      >
        <div className={styles.sectionHeading}>
          <div className={styles.headingWithAccent}>
            <h2 id="progress-weight-title">{t(($) => $.weight.title)}</h2>
            <p className={styles.sectionNote}>{t(($) => $.weight.subtitle)}</p>
          </div>
          <div className={styles.weightControls}>
            <div className={styles.rangeSwitch}>
              <SegmentedControl
                label={t(($) => $.weight.rangeLabel)}
                value={weightDays}
                options={WEIGHT_DAYS.map((days) => ({
                  value: days,
                  label: t(($) => $.weight[`days${days}`]),
                }))}
                onChange={(value) => {
                  setWeightDays(value as (typeof WEIGHT_DAYS)[number])
                  // Reset the editor against the new window instead of keeping a stale date.
                  weightDateRequest.current = ''
                  setWeightEditorOpen(false)
                  setWeightDeleteOpen(false)
                  setWeightDate(today)
                  setWeightOutsideEntry(undefined)
                  setWeightFormError(undefined)
                  weightAttempt.current = null
                }}
                variant="option"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              motion="rise"
              className={styles.raisedAction}
              onClick={() => openWeightEditor()}
            >
              {t(($) => $.weight.record)}
            </Button>
          </div>
        </div>

        <div className={styles.weightGrid}>
          <div className={styles.weightChartColumn}>
            {weightInitialLoading ? (
              <div
                className={styles.weightChartSkeleton}
                aria-hidden="true"
                aria-label={t(($) => $.weight.loading)}
              >
                <dl className={styles.weightMetrics}>
                  {[0, 1, 2, 3].map((slot) => (
                    <div key={slot} className={styles.runwaySkeletonItem}>
                      <dt>
                        <span className={styles.skeletonRunwayLabel}>
                          <Skeleton />
                        </span>
                      </dt>
                      <dd>
                        <span className={styles.skeletonRunwayFigure}>
                          <Skeleton />
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className={styles.chartHeaderSkeleton}>
                  <span className={styles.skeletonChartTitle}>
                    <Skeleton />
                  </span>
                  <div className={styles.skeletonStatGroup}>
                    <span className={styles.skeletonStatPill}>
                      <Skeleton />
                    </span>
                    <span className={styles.skeletonStatPill}>
                      <Skeleton />
                    </span>
                  </div>
                </div>
                <div className={styles.chartCanvasSkeleton}>
                  <Skeleton shape="rectangle" />
                </div>
              </div>
            ) : (
              <>
                {weight && weight.points.length > 0 && (
                  <dl className={styles.weightMetrics}>
                    <div>
                      <dt>
                        {t(($) => $.weight.latestTrend)}
                        <MetricHint content={t(($) => $.weight.latestTrendHint)} />
                      </dt>
                      <dd>
                        <strong className={styles.highlightFigure}>
                          {weight.latestTrendWeightKg !== null ? (
                            <AnimatedNumber
                              value={weight.latestTrendWeightKg}
                              decimals={1}
                              active={weightEntrance.revealed}
                              duration={600}
                              format={formatMetricValue}
                            />
                          ) : (
                            '—'
                          )}
                        </strong>
                        <span className={styles.unit}>{t(($) => $.weight.unit)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t(($) => $.weight.trendChange)}
                        <MetricHint content={t(($) => $.weight.trendChangeHint)} />
                      </dt>
                      <dd>
                        <strong className={styles.highlightFigure}>
                          {weight.trendChangeKg !== null ? (
                            <AnimatedNumber
                              value={weight.trendChangeKg}
                              decimals={1}
                              active={weightEntrance.revealed}
                              delay={70}
                              duration={580}
                              format={signedValue}
                            />
                          ) : (
                            '—'
                          )}
                        </strong>
                        <span className={styles.unit}>{t(($) => $.weight.unit)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t(($) => $.weight.weeklyRate)}
                        <MetricHint content={t(($) => $.weight.weeklyRateHint)} />
                      </dt>
                      <dd>
                        <strong className={styles.highlightFigure}>
                          {weight.weeklyRateKg !== null ? (
                            <AnimatedNumber
                              value={weight.weeklyRateKg}
                              decimals={1}
                              active={weightEntrance.revealed}
                              delay={140}
                              duration={580}
                              format={signedValue}
                            />
                          ) : (
                            '—'
                          )}
                        </strong>
                        <span className={styles.unit}>{t(($) => $.weight.perWeek)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t(($) => $.weight.weightRange)}
                        <MetricHint content={t(($) => $.weight.weightRangeHint)} />
                      </dt>
                      <dd>
                        <strong className={styles.highlightFigure}>
                          {weight.lowestWeightKg !== null && weight.highestWeightKg !== null ? (
                            <>
                              <AnimatedNumber
                                value={weight.lowestWeightKg}
                                decimals={1}
                                active={weightEntrance.revealed}
                                delay={210}
                                duration={580}
                                format={formatMetricValue}
                              />
                              –
                              <AnimatedNumber
                                value={weight.highestWeightKg}
                                decimals={1}
                                active={weightEntrance.revealed}
                                delay={210}
                                duration={580}
                                format={formatMetricValue}
                              />
                            </>
                          ) : (
                            '—'
                          )}
                        </strong>
                        <span className={styles.unit}>{t(($) => $.weight.unit)}</span>
                      </dd>
                    </div>
                  </dl>
                )}
                <WeightTrendChart
                  className={styles.embeddedChart}
                  points={weight?.points ?? []}
                  title={t(($) => $.weight.chartTitle)}
                  unitLabel={t(($) => $.weight.unit)}
                  emptyLabel={t(($) => $.weight.empty)}
                  trendLabel={t(($) => $.weight.trendLabel)}
                  rawLabel={t(($) => $.weight.rawLabel)}
                  deltaLabel={t(($) => $.weight.deltaLabel)}
                  currentLabel={t(($) => $.weight.currentPoint)}
                  selectedLabel={t(($) => $.weight.selectedPoint)}
                  selectedHint={t(($) => $.weight.selectedHint)}
                  editLabel={t(($) => $.weight.editDay)}
                  onEditDate={(date) => openWeightEditor(date)}
                  loading={weightRefreshing}
                />
              </>
            )}
          </div>

          <aside className={styles.adaptivePanel} aria-label={t(($) => $.weight.adaptive.title)}>
            {weightInitialLoading ? (
              <div className={styles.adaptiveSkeleton} aria-hidden="true">
                <div className={styles.adaptiveHead}>
                  <span className={styles.skeletonChartTitle}>
                    <Skeleton />
                  </span>
                  <span className={styles.skeletonBadge}>
                    <Skeleton />
                  </span>
                </div>
                <span className={styles.skeletonAdaptiveNote}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonAdaptiveFigure}>
                  <Skeleton />
                </span>
                <div className={styles.adaptiveBarsSkeleton}>
                  {[0, 1, 2].map((slot) => (
                    <div key={slot} className={styles.muscleBarRowSkeleton}>
                      <div className={styles.muscleBarHeadSkeleton}>
                        <span className={styles.skeletonRunwayLabel}>
                          <Skeleton />
                        </span>
                        <span className={styles.skeletonStatPill}>
                          <Skeleton />
                        </span>
                      </div>
                      <span className={styles.skeletonProgressTrack}>
                        <Skeleton />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : adaptive?.status === 'READY' &&
              adaptive.estimatedTdeeKcal !== null &&
              adaptive.recommendedTargets ? (
              <>
                <div className={styles.adaptiveHead}>
                  <h3>{t(($) => $.weight.adaptive.title)}</h3>
                  {adaptiveConfidence && (
                    <span className={styles.confidenceBadge} data-level={adaptiveConfidence}>
                      {t(($) => $.weight.adaptive.confidence[adaptiveConfidence])}
                    </span>
                  )}
                </div>
                <p className={styles.sectionNote}>{t(($) => $.weight.adaptive.readyNote)}</p>
                <p className={styles.adaptiveFigure}>
                  <strong className={styles.highlightFigure}>
                    <AnimatedNumber
                      value={adaptive.estimatedTdeeKcal}
                      active={weightEntrance.revealed}
                      delay={140}
                      duration={640}
                    />
                  </strong>
                  <span className={styles.unit}>{t(($) => $.weight.adaptive.perDay)}</span>
                </p>
                <dl className={styles.adaptiveBreakdown}>
                  <div>
                    <dt>{t(($) => $.weight.adaptive.avgIntake)}</dt>
                    <dd>
                      {adaptive.averageIntakeKcal !== null ? (
                        <AnimatedNumber
                          value={adaptive.averageIntakeKcal}
                          active={weightEntrance.revealed}
                          delay={210}
                          duration={560}
                        />
                      ) : (
                        '—'
                      )}{' '}
                      <span className={styles.unit}>{t(($) => $.weight.kcalUnit)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.weight.adaptive.trendDelta)}</dt>
                    <dd>
                      {adaptive.trendChangeKg !== null ? (
                        <AnimatedNumber
                          value={adaptive.trendChangeKg}
                          decimals={1}
                          active={weightEntrance.revealed}
                          delay={280}
                          duration={560}
                          format={signedValue}
                        />
                      ) : (
                        '—'
                      )}{' '}
                      <span className={styles.unit}>{t(($) => $.weight.unit)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.weight.weeklyRate)}</dt>
                    <dd>
                      {adaptive.weeklyRateKg !== null ? (
                        <AnimatedNumber
                          value={adaptive.weeklyRateKg}
                          decimals={1}
                          active={weightEntrance.revealed}
                          delay={350}
                          duration={560}
                          format={signedValue}
                        />
                      ) : (
                        '—'
                      )}{' '}
                      <span className={styles.unit}>{t(($) => $.weight.perWeek)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.weight.adaptive.formula)}</dt>
                    <dd>
                      <AnimatedNumber
                        value={adaptive.formulaTdeeKcal}
                        active={weightEntrance.revealed}
                        delay={420}
                        duration={560}
                      />{' '}
                      <span className={styles.unit}>{t(($) => $.weight.kcalUnit)}</span>
                    </dd>
                  </div>
                </dl>
                <div className={styles.adaptiveTargets}>
                  <div>
                    <span className={styles.adaptiveTargetLabel}>
                      {t(($) => $.weight.adaptive.currentTarget)}
                    </span>
                    <strong>
                      <AnimatedNumber
                        value={adaptive.currentBaseTargets.caloriesKcal}
                        active={weightEntrance.revealed}
                        delay={280}
                        duration={560}
                      />{' '}
                      <span className={styles.unit}>{t(($) => $.weight.kcalUnit)}</span>
                    </strong>
                    <span className={styles.adaptiveMacros}>
                      {nutrition(($) => $.summary.protein)}{' '}
                      <AnimatedNumber
                        value={adaptive.currentBaseTargets.proteinG}
                        decimals={1}
                        active={weightEntrance.revealed}
                        delay={320}
                        duration={520}
                        format={formatMetricValue}
                      />
                      {nutrition(($) => $.units.g)} · {nutrition(($) => $.summary.carbs)}{' '}
                      <AnimatedNumber
                        value={adaptive.currentBaseTargets.carbsG}
                        decimals={1}
                        active={weightEntrance.revealed}
                        delay={320}
                        duration={520}
                        format={formatMetricValue}
                      />
                      {nutrition(($) => $.units.g)} · {nutrition(($) => $.summary.fat)}{' '}
                      <AnimatedNumber
                        value={adaptive.currentBaseTargets.fatG}
                        decimals={1}
                        active={weightEntrance.revealed}
                        delay={320}
                        duration={520}
                        format={formatMetricValue}
                      />
                      {nutrition(($) => $.units.g)}
                    </span>
                  </div>
                  <div data-highlight="true">
                    <span className={styles.adaptiveTargetLabel}>
                      {t(($) => $.weight.adaptive.recommended)}
                    </span>
                    <strong>
                      <AnimatedNumber
                        value={adaptive.recommendedTargets.caloriesKcal}
                        active={weightEntrance.revealed}
                        delay={350}
                        duration={560}
                      />{' '}
                      <span className={styles.unit}>{t(($) => $.weight.kcalUnit)}</span>
                    </strong>
                    <span className={styles.adaptiveMacros}>
                      {nutrition(($) => $.summary.protein)}{' '}
                      <AnimatedNumber
                        value={adaptive.recommendedTargets.proteinG}
                        decimals={1}
                        active={weightEntrance.revealed}
                        delay={390}
                        duration={520}
                        format={formatMetricValue}
                      />
                      {nutrition(($) => $.units.g)} · {nutrition(($) => $.summary.carbs)}{' '}
                      <AnimatedNumber
                        value={adaptive.recommendedTargets.carbsG}
                        decimals={1}
                        active={weightEntrance.revealed}
                        delay={390}
                        duration={520}
                        format={formatMetricValue}
                      />
                      {nutrition(($) => $.units.g)} · {nutrition(($) => $.summary.fat)}{' '}
                      <AnimatedNumber
                        value={adaptive.recommendedTargets.fatG}
                        decimals={1}
                        active={weightEntrance.revealed}
                        delay={390}
                        duration={520}
                        format={formatMetricValue}
                      />
                      {nutrition(($) => $.units.g)}
                    </span>
                  </div>
                </div>
                {adaptive.calibrationSuggested && adaptive.targetDeltaKcal !== null && (
                  <div className={styles.adaptiveCalibration}>
                    <p className={styles.sectionNote}>
                      {t(($) => $.weight.adaptive.targetDelta, {
                        delta: signedValue(adaptive.targetDeltaKcal),
                      })}
                    </p>
                    <LoadingButton
                      type="button"
                      width="full"
                      busy={calibrating}
                      busyLabel={t(($) => $.weight.adaptive.calibrating)}
                      disabled={calibrating}
                      onClick={() => void calibrateTarget()}
                    >
                      {t(($) => $.weight.adaptive.calibrate)}
                    </LoadingButton>
                  </div>
                )}
              </>
            ) : adaptive ? (
              <>
                <h3>{t(($) => $.weight.adaptive.insufficientTitle)}</h3>
                <p className={styles.sectionNote}>{t(($) => $.weight.adaptive.insufficientNote)}</p>
                <ul className={styles.adaptiveProgress}>
                  {[
                    {
                      key: 'mealDays',
                      label: t(($) => $.weight.adaptive.mealDays),
                      current: adaptive.loggedMealDays,
                      required: adaptive.requiredMealDays,
                      unit: t(($) => $.weight.adaptive.daysUnit),
                    },
                    {
                      key: 'weightEntries',
                      label: t(($) => $.weight.adaptive.weightEntries),
                      current: adaptive.weightEntries,
                      required: adaptive.requiredWeightEntries,
                      unit: t(($) => $.weight.adaptive.timesUnit),
                    },
                    {
                      key: 'spanDays',
                      label: t(($) => $.weight.adaptive.spanDays),
                      current: adaptive.spanDays,
                      required: adaptive.requiredSpanDays,
                      unit: t(($) => $.weight.adaptive.daysUnit),
                    },
                  ].map((milestone, index) => {
                    const percent = Math.min(
                      100,
                      Math.round((milestone.current / milestone.required) * 100),
                    )
                    return (
                      <li key={milestone.key}>
                        <div className={styles.adaptiveProgressHead}>
                          <span>{milestone.label}</span>
                          <span className={styles.adaptiveProgressCount}>
                            <AnimatedNumber
                              value={milestone.current}
                              active={weightEntrance.revealed}
                              delay={140 + index * 70}
                              duration={520}
                            />{' '}
                            / {milestone.required} {milestone.unit}
                          </span>
                        </div>
                        <svg
                          className={styles.adaptiveProgressBar}
                          viewBox="0 0 100 4"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <rect
                            className={styles.adaptiveProgressTrack}
                            x={0}
                            y={0}
                            width={100}
                            height={4}
                          />
                          <rect
                            className={styles.adaptiveProgressFill}
                            x={0}
                            y={0}
                            width={percent}
                            height={4}
                          />
                        </svg>
                      </li>
                    )
                  })}
                </ul>
                <p className={styles.sectionNote}>
                  {t(($) => $.weight.adaptive.formulaReference, {
                    value: adaptive.formulaTdeeKcal,
                  })}
                </p>
              </>
            ) : null}
          </aside>
        </div>
      </section>

      <dialog
        ref={weightDialog}
        className={styles.weightDialog}
        aria-labelledby={weightEditorTitleId}
        onClick={(event) => {
          if (event.target === weightDialog.current && !weightSaving && !weightDeleting) {
            setWeightEditorOpen(false)
          }
        }}
        onCancel={(event) => {
          event.preventDefault()
          if (!weightSaving && !weightDeleting) setWeightEditorOpen(false)
        }}
      >
        <div className={styles.weightEditor}>
          <div className={styles.weightEditorHead}>
            <h2 id={weightEditorTitleId}>{t(($) => $.weight.editor.title)}</h2>
            <TextButton
              tone="muted"
              size="sm"
              disabled={weightSaving || weightDeleting}
              onClick={() => setWeightEditorOpen(false)}
            >
              {t(($) => $.weight.editor.close)}
            </TextButton>
          </div>
          <div className={styles.weightEditorBody}>
            <div className={styles.weightEditorFields}>
              <DatePicker
                label={t(($) => $.weight.editor.date)}
                name="progress-weight-date"
                value={weightDate}
                max={today}
                onValueChange={(value) => {
                  if (value) changeWeightDate(value)
                }}
              />
              <NumberField
                label={t(($) => $.weight.editor.weight)}
                unit={t(($) => $.weight.unit)}
                min={20}
                max={500}
                step={0.1}
                disabled={weightSaving || weightDeleting}
                value={weightValue}
                onValueChange={(value) => {
                  setWeightValue(value)
                  if (weightFormError) setWeightFormError(undefined)
                }}
              />
              <FloatingField label={t(($) => $.weight.editor.notes)} className={styles.weightNotes}>
                <input
                  type="text"
                  value={weightNotes}
                  maxLength={200}
                  placeholder={t(($) => $.weight.editor.notesPlaceholder)}
                  disabled={weightSaving || weightDeleting}
                  onChange={(event) => setWeightNotes(event.target.value)}
                />
              </FloatingField>
            </div>
            {weightFormError && (
              <p className={styles.weightFormError} role="alert">
                {weightFormError}
              </p>
            )}
            <div className={styles.weightEditorActions}>
              {weightEntryForDate && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  motion="rise"
                  className={styles.raisedAction}
                  disabled={weightSaving || weightDeleting}
                  onClick={() => setWeightDeleteOpen(true)}
                >
                  {weightDeleting
                    ? t(($) => $.weight.editor.deleting)
                    : t(($) => $.weight.editor.delete)}
                </Button>
              )}
              <LoadingButton
                type="button"
                size="sm"
                width="auto"
                busy={weightSaving}
                busyLabel={t(($) => $.weight.editor.saving)}
                disabled={weightSaving || weightDeleting}
                onClick={() => void commitWeight()}
              >
                {t(($) => $.weight.editor.save)}
              </LoadingButton>
            </div>
          </div>
        </div>
      </dialog>

      <ConfirmDialog
        open={weightDeleteOpen}
        title={t(($) => $.weight.editor.deleteTitle)}
        description={t(($) => $.weight.editor.deleteDescription, { date: weightDate })}
        confirmLabel={t(($) => $.weight.editor.deleteAction)}
        cancelLabel={t(($) => $.weight.editor.cancel)}
        intent="danger"
        busy={weightDeleting}
        onConfirm={() => void removeWeight()}
        onCancel={() => {
          if (weightDeleting) return
          setWeightDeleteOpen(false)
        }}
      />
    </Shell>
  )
}
