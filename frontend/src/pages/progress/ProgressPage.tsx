import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import type { ExerciseStats } from '@/shared/exercises/api'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import type {
  MealCalendar,
  WeeklyMetabolismReport,
  WeightEntry,
  WeightTrend,
} from '@/shared/nutrition/api'
import {
  announceNutritionUpdated,
  announceWeightUpdated,
  applyWeeklyReport,
  deleteWeightEntry,
  dismissWeeklyReport,
  fetchCalendar as fetchMealCalendar,
  fetchDaily,
  fetchLatestWeeklyReport,
  fetchProfile,
  fetchWeightTrend,
  localDateString,
  readCachedCalendar as readCachedMealCalendar,
  readCachedLatestWeeklyReport,
  readCachedWeightTrend,
  saveProfile,
  saveWeightEntry,
} from '@/shared/nutrition/api'
import { WeightTrendChart } from '@/shared/nutrition/WeightTrendChart'
import { formatMetricValue } from '@/shared/training/e1rm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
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
  readCachedExerciseProgressStats,
  readCachedMuscleStats,
  readCachedRecentExercises,
  readCachedWorkoutCalendar,
} from '@/shared/training/progress'
import { AddIcon } from '@/shared/ui/AddIcon'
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
import { useLayoutMotion } from '@/shared/ui/useLayoutMotion'
import { AdaptiveTdeePanel } from './AdaptiveTdeePanel'
import { BodyMeasurementsPanel } from './BodyMeasurementsPanel'
import { currentMonthString } from './cadence'
import { MonthlyCadencePanel } from './MonthlyCadencePanel'
import { WeeklyMetabolismReportBanner } from '@/shared/nutrition/WeeklyMetabolismReportBanner'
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

type ProgressMobileTab = 'overview' | 'training' | 'body'

export function ProgressPage() {
  const { t } = useTranslation('progress')
  const { t: training } = useTranslation('training')
  const locale = getLocale()
  const isMobile = useIsMobile()
  const location = useLocation()
  const navigate = useNavigate()
  const timeZone = currentTimeZone()
  const today = localDateString()
  const currentMonth = currentMonthString()
  const [month, setMonth] = useState(currentMonth)
  const [monthDirection, setMonthDirection] = useState<'prev' | 'next' | null>(null)
  const [trendDays, setTrendDays] = useState<(typeof TREND_DAYS)[number]>('180')
  const [exercises, setExercises] = useState<RecentExercise[] | undefined>(() =>
    readCachedRecentExercises(6),
  )
  const [exercisesLoaded, setExercisesLoaded] = useState(
    () => readCachedRecentExercises(6) !== undefined,
  )
  const [selected, setSelected] = useState<string | undefined>(
    () => readCachedRecentExercises(6)?.[0]?.id,
  )
  const [statsState, setStatsResult] = useState<{ key: string; data: ExerciseStats }>()
  const [muscleDays, setMuscleDays] = useState<(typeof MUSCLE_DAYS)[number]>('7')
  const [muscleState, setMuscleResult] = useState<
    | {
        days: string
        data: MuscleDistribution
      }
    | undefined
  >(() => {
    const cached = readCachedMuscleStats(7, timeZone)
    return cached ? { days: '7', data: cached } : undefined
  })
  const [monthState, setMonthResult] = useState<{
    month: string
    training: WorkoutCalendar
    meal: MealCalendar
  }>()
  const [trainingRev, setTrainingRev] = useState(0)
  const [mealRev, setMealRev] = useState(0)
  const [weightRev, setWeightRev] = useState(0)
  const [error, setError] = useState<ErrorDescription>()
  const [weightDays, setWeightDays] = useState<(typeof WEIGHT_DAYS)[number]>('90')
  const [weightState, setWeightResult] = useState<{ days: string; data: WeightTrend } | undefined>(
    () => {
      const cached = readCachedWeightTrend(90, timeZone)
      return cached ? { days: '90', data: cached } : undefined
    },
  )
  const [weightEditorOpen, setWeightEditorOpen] = useState(false)
  const [weightDate, setWeightDate] = useState(today)
  const [weightValue, setWeightValue] = useState('')
  const [bodyFatPctValue, setBodyFatPctValue] = useState('')
  const [chestCmValue, setChestCmValue] = useState('')
  const [waistCmValue, setWaistCmValue] = useState('')
  const [hipCmValue, setHipCmValue] = useState('')
  const [armCmValue, setArmCmValue] = useState('')
  const [thighCmValue, setThighCmValue] = useState('')
  const [metricsExpanded, setMetricsExpanded] = useState(false)
  const [weightNotes, setWeightNotes] = useState('')
  const [weightSaving, setWeightSaving] = useState(false)
  const [weightDeleting, setWeightDeleting] = useState(false)
  const [weightFormError, setWeightFormError] = useState<string>()
  const [weightDeleteOpen, setWeightDeleteOpen] = useState(false)
  const [weightOutsideEntry, setWeightOutsideEntry] = useState<{
    date: string
    entry: WeightEntry | null
  }>()
  const [weeklyReport, setWeeklyReport] = useState<WeeklyMetabolismReport | null>(
    () => readCachedLatestWeeklyReport(timeZone) ?? null,
  )
  const [reportApplying, setReportApplying] = useState(false)
  const [reportDismissing, setReportDismissing] = useState(false)
  const [calibrating, setCalibrating] = useState(false)
  const weightAttempt = useRef<{ operationId: string; occurredAt: string } | null>(null)
  const weightDateRequest = useRef('')
  const weightDialog = useRef<HTMLDialogElement>(null)
  const weightEditorTitleId = useId()
  const toast = useToast()
  const headingReveal = useReveal<HTMLElement>()
  const { ref: trendRef, revealed: trendRevealed } = useRevealState<HTMLElement>({ reveal: true })
  const muscleReveal = useReveal<HTMLElement>()
  const monthReveal = useReveal<HTMLDivElement>()
  const { ref: weightRef, revealed: weightRevealed } = useRevealState<HTMLElement>({
    reveal: true,
  })
  const layoutMotionRef = useLayoutMotion<HTMLDivElement>()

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
    const onWorkout = () => setTrainingRev((value) => value + 1)
    const onNutrition = () => {
      setMealRev((value) => value + 1)
      setWeightRev((value) => value + 1)
    }
    const onWeight = () => setWeightRev((value) => value + 1)
    const onAgent = () => {
      setTrainingRev((value) => value + 1)
      setMealRev((value) => value + 1)
      setWeightRev((value) => value + 1)
    }
    window.addEventListener('ji:workout-updated', onWorkout)
    window.addEventListener('ji:nutrition-updated', onNutrition)
    window.addEventListener('ji:agent-data-updated', onAgent)
    window.addEventListener('ji:weight-updated', onWeight)
    return () => {
      window.removeEventListener('ji:workout-updated', onWorkout)
      window.removeEventListener('ji:nutrition-updated', onNutrition)
      window.removeEventListener('ji:agent-data-updated', onAgent)
      window.removeEventListener('ji:weight-updated', onWeight)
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
  }, [trainingRev])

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
  }, [selected, timeZone, trendDays, trainingRev])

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
  }, [muscleDays, timeZone, trainingRev])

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
  }, [month, timeZone, trainingRev, mealRev])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      fetchWeightTrend(Number(weightDays), timeZone, controller.signal),
      fetchLatestWeeklyReport(timeZone, controller.signal).catch(() => null),
    ])
      .then(([value, report]) => {
        if (controller.signal.aborted) return
        setWeightResult({ days: weightDays, data: value })
        if (report !== undefined) setWeeklyReport(report)
        setError(undefined)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(describeError(reason))
      })
    return () => controller.abort()
  }, [weightDays, timeZone, weightRev])

  function handleMonthChange(nextMonth: string) {
    const clamped = nextMonth > currentMonth ? currentMonth : nextMonth
    if (clamped === month) return
    setMonthDirection(clamped < month ? 'prev' : 'next')
    setMonth(clamped)
  }

  function muscleName(code: string) {
    return isMuscle(code) ? training(($) => $.muscles[code]) : code
  }

  const requestedStatsKey = selected ? `${selected}:${trendDays}` : null
  const cachedStats = selected
    ? readCachedExerciseProgressStats(selected, timeZone, Number(trendDays))
    : undefined
  const statsResult =
    statsState?.key === requestedStatsKey
      ? statsState
      : cachedStats && requestedStatsKey
        ? { key: requestedStatsKey, data: cachedStats }
        : statsState
  const cachedMuscle = readCachedMuscleStats(Number(muscleDays) as 7 | 30, timeZone)
  const muscleResult =
    muscleState?.days === muscleDays
      ? muscleState
      : cachedMuscle
        ? { days: muscleDays, data: cachedMuscle }
        : muscleState
  const cachedTrainingCal = readCachedWorkoutCalendar(month, timeZone)
  const cachedMealCal = readCachedMealCalendar(month)
  const monthResult =
    monthState?.month === month
      ? monthState
      : cachedTrainingCal && cachedMealCal
        ? { month, training: cachedTrainingCal, meal: cachedMealCal }
        : monthState
  const cachedWeight = readCachedWeightTrend(Number(weightDays), timeZone)
  const weightResult =
    weightState?.days === weightDays
      ? weightState
      : cachedWeight
        ? { days: weightDays, data: cachedWeight }
        : weightState
  const weight = weightResult?.data
  const adaptive = weight?.adaptiveTdee
  const weightEntryForDate =
    weight?.points.find((point) => point.date === weightDate) ??
    (weightOutsideEntry?.date === weightDate ? (weightOutsideEntry.entry ?? undefined) : undefined)

  function applyMeasurementInputs(
    entry?: {
      bodyFatPct?: number | null
      chestCm?: number | null
      waistCm?: number | null
      hipCm?: number | null
      armCm?: number | null
      thighCm?: number | null
    } | null,
    expandMeasurements = false,
  ) {
    setBodyFatPctValue(entry?.bodyFatPct != null ? String(entry.bodyFatPct) : '')
    setChestCmValue(entry?.chestCm != null ? String(entry.chestCm) : '')
    setWaistCmValue(entry?.waistCm != null ? String(entry.waistCm) : '')
    setHipCmValue(entry?.hipCm != null ? String(entry.hipCm) : '')
    setArmCmValue(entry?.armCm != null ? String(entry.armCm) : '')
    setThighCmValue(entry?.thighCm != null ? String(entry.thighCm) : '')
    const hasAnyMetric =
      entry?.bodyFatPct != null ||
      entry?.chestCm != null ||
      entry?.waistCm != null ||
      entry?.hipCm != null ||
      entry?.armCm != null ||
      entry?.thighCm != null
    setMetricsExpanded(expandMeasurements || hasAnyMetric)
  }

  function openWeightEditor(date = today, expandMeasurements = false) {
    const point = weight?.points.find((item) => item.date === date)
    const fallback = weight?.latestEntry?.weightKg ?? weight?.profileWeightKg
    weightDateRequest.current = date
    setWeightOutsideEntry(undefined)
    setWeightDate(date)
    setWeightValue(
      point
        ? point.weightKg != null
          ? String(point.weightKg)
          : ''
        : !expandMeasurements && fallback != null
          ? String(fallback)
          : '',
    )
    applyMeasurementInputs(point, expandMeasurements)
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
      setWeightValue(point.weightKg != null ? String(point.weightKg) : '')
      applyMeasurementInputs(point)
      setWeightNotes(point.notes ?? '')
      return
    }
    // Unrecorded date: never carry the previous day's value or notes over.
    setWeightOutsideEntry(undefined)
    const fallback = weight?.latestEntry?.weightKg ?? weight?.profileWeightKg
    setWeightValue(fallback != null ? String(fallback) : '')
    applyMeasurementInputs(null)
    setWeightNotes('')
    // Dates before the loaded window are absent from points; fetch that day so saving keeps
    // the stored version (instead of a 409 conflict) and deletion stays available.
    if (weight && next < weight.startDate) {
      fetchDaily(next, timeZone)
        .then((daily) => {
          if (weightDateRequest.current !== next) return
          setWeightOutsideEntry({ date: next, entry: daily.weightEntry })
          if (daily.weightEntry) {
            setWeightValue(
              daily.weightEntry.weightKg != null ? String(daily.weightEntry.weightKg) : '',
            )
            applyMeasurementInputs(daily.weightEntry)
            setWeightNotes(daily.weightEntry.notes ?? '')
          }
        })
        .catch((reason: unknown) => {
          if (weightDateRequest.current === next) setError(describeError(reason))
        })
    }
  }

  function parseOptionalMetric(
    raw: string,
    min: number,
    max: number,
    label: string,
  ): { ok: true; value: number | null } | { ok: false; message: string } {
    const trimmed = raw.trim()
    if (!trimmed) return { ok: true, value: null }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
      return {
        ok: false,
        message: t(($) => $.weight.editor.invalidMetric, { label, min, max }),
      }
    }
    return { ok: true, value: Math.round(parsed * 10) / 10 }
  }

  async function commitWeight() {
    let weightKg: number | null = null
    if (weightValue.trim()) {
      const value = Number(weightValue)
      if (!Number.isFinite(value) || value < 20 || value > 500) {
        setWeightFormError(t(($) => $.weight.editor.invalid))
        return
      }
      weightKg = Math.round(value * 10) / 10
    }

    const bodyFat = parseOptionalMetric(
      bodyFatPctValue,
      3,
      70,
      t(($) => $.weight.editor.bodyFatPct),
    )
    if (!bodyFat.ok) {
      setWeightFormError(bodyFat.message)
      return
    }
    const chest = parseOptionalMetric(
      chestCmValue,
      40,
      200,
      t(($) => $.weight.editor.chestCm),
    )
    if (!chest.ok) {
      setWeightFormError(chest.message)
      return
    }
    const waist = parseOptionalMetric(
      waistCmValue,
      35,
      200,
      t(($) => $.weight.editor.waistCm),
    )
    if (!waist.ok) {
      setWeightFormError(waist.message)
      return
    }
    const hip = parseOptionalMetric(
      hipCmValue,
      45,
      200,
      t(($) => $.weight.editor.hipCm),
    )
    if (!hip.ok) {
      setWeightFormError(hip.message)
      return
    }
    const arm = parseOptionalMetric(
      armCmValue,
      12,
      80,
      t(($) => $.weight.editor.armCm),
    )
    if (!arm.ok) {
      setWeightFormError(arm.message)
      return
    }
    const thigh = parseOptionalMetric(
      thighCmValue,
      25,
      120,
      t(($) => $.weight.editor.thighCm),
    )
    if (!thigh.ok) {
      setWeightFormError(thigh.message)
      return
    }

    if (
      weightKg === null &&
      bodyFat.value === null &&
      chest.value === null &&
      waist.value === null &&
      hip.value === null &&
      arm.value === null &&
      thigh.value === null
    ) {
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
          weightKg,
          bodyFatPct: bodyFat.value,
          chestCm: chest.value,
          waistCm: waist.value,
          hipCm: hip.value,
          armCm: arm.value,
          thighCm: thigh.value,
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
      applyMeasurementInputs(null)
      setWeightNotes('')
      announceWeightUpdated()
    } catch (reason: unknown) {
      setError(describeError(reason))
    } finally {
      setWeightDeleting(false)
    }
  }

  async function applyWeeklyCalibration(report: WeeklyMetabolismReport) {
    if (reportApplying || reportDismissing) return
    setReportApplying(true)
    try {
      const updated = await applyWeeklyReport(report.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: report.version,
      })
      setWeeklyReport(updated)
      toast.show({
        id: 'progress-weekly-report-applied',
        tone: 'success',
        title: t(($) => $.weight.weeklyReport.applied),
      })
      announceNutritionUpdated()
    } catch (reason: unknown) {
      setError(describeError(reason))
    } finally {
      setReportApplying(false)
    }
  }

  async function dismissWeeklyCalibration(report: WeeklyMetabolismReport) {
    if (reportApplying || reportDismissing) return
    setReportDismissing(true)
    try {
      const updated = await dismissWeeklyReport(report.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: report.version,
      })
      setWeeklyReport(updated)
    } catch (reason: unknown) {
      setError(describeError(reason))
    } finally {
      setReportDismissing(false)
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

  const mobileTab: ProgressMobileTab =
    location.hash === '#training' ? 'training' : location.hash === '#body' ? 'body' : 'overview'
  const showOverview = !isMobile || mobileTab === 'overview'
  const showTraining = !isMobile || mobileTab === 'training'
  const showBody = !isMobile || mobileTab === 'body'

  function selectMobileTab(next: ProgressMobileTab) {
    if (next === mobileTab) return
    const nextHash = next === 'overview' ? '' : `#${next}`
    void navigate(
      { search: location.search, hash: nextHash },
      { replace: true, preventScrollReset: true },
    )
    if (window.scrollY > 80) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })
    }
  }

  return (
    <Shell wide>
      <header ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.title)}</h1>
          <p className={styles.description}>{t(($) => $.description)}</p>
        </div>
        <div className={styles.headerActions}>
          {isMobile ? (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                motion="drop"
                className={styles.raisedAction}
                onClick={() => openWeightEditor()}
              >
                <AddIcon />
                <span>{t(($) => $.weight.record)}</span>
              </Button>
              <TextButtonLink className={styles.headerLibraryLink} to="/exercises">
                {t(($) => $.library)}
                <ArrowIcon direction="up-right" />
              </TextButtonLink>
            </>
          ) : (
            <ButtonLink className={styles.headerAction} motion="expand" to="/exercises">
              {t(($) => $.library)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
          )}
        </div>
      </header>

      {isMobile && (
        <div className={styles.mobileTabBar}>
          <SegmentedControl
            label={t(($) => $.tabs.label)}
            value={mobileTab}
            options={[
              { value: 'overview', label: t(($) => $.tabs.overview) },
              { value: 'training', label: t(($) => $.tabs.training) },
              { value: 'body', label: t(($) => $.tabs.body) },
            ]}
            onChange={(value) => selectMobileTab(value as ProgressMobileTab)}
          />
        </div>
      )}

      <div ref={layoutMotionRef}>
        {showOverview && (
          <div className={isMobile ? styles.mobileTabPanel : undefined}>
            {isMobile && weeklyReport && (
              <div className={styles.overviewBannerSlot}>
                <WeeklyMetabolismReportBanner
                  compact
                  report={weeklyReport}
                  applying={reportApplying}
                  dismissing={reportDismissing}
                  onApply={(report) => void applyWeeklyCalibration(report)}
                  onDismiss={(report) => void dismissWeeklyCalibration(report)}
                />
              </div>
            )}
            <div ref={monthReveal} data-layout-item="">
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
          </div>
        )}

        {showTraining && (
          <div
            className={
              isMobile ? `${styles.analyticsGrid} ${styles.mobileTabPanel}` : styles.analyticsGrid
            }
          >
            <section
              ref={trendRef}
              className={styles.openSection}
              data-layout-item=""
              aria-labelledby="progress-trend-title"
              aria-busy={statsInitialLoading || statsRefreshing}
            >
              <div className={styles.sectionHeading}>
                <div className={styles.headingWithAccent}>
                  <h2 id="progress-trend-title">{t(($) => $.trend.title)}</h2>
                  <p className={styles.sectionNote}>
                    <GlossaryText text={t(($) => $.trend.subtitle)} />
                  </p>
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

              {!exercisesLoaded && (
                <div className={styles.trendControlsSkeleton} aria-hidden="true">
                  <div className={styles.exercisePillsSkeleton}>
                    {[0, 1, 2, 3].map((slot) => (
                      <span key={slot} className={styles.exercisePillSkeleton}>
                        <Skeleton />
                      </span>
                    ))}
                  </div>
                  <span className={styles.rangeSwitchSkeleton}>
                    <Skeleton />
                  </span>
                </div>
              )}

              {exercises && exercises.length > 0 && (
                <div className={styles.trendControls}>
                  <div
                    className={styles.exercisePills}
                    data-scrollbar="hidden"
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
                  <ChartCanvasSkeleton />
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
                    <path
                      d="M6 34h52"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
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
                    exerciseId={selectedExercise?.id}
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
                                active={trendRevealed}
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
                                active={trendRevealed}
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
                        <dt>
                          <GlossaryText text={t(($) => $.trend.effectiveSets)} />
                        </dt>
                        <dd>
                          <strong className={styles.highlightFigure}>
                            <AnimatedNumber
                              value={stats.totalEffectiveSets}
                              active={trendRevealed}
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
              data-layout-item=""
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
        )}

        {showBody && (
          <section
            ref={weightRef}
            className={
              isMobile ? `${styles.weightSection} ${styles.mobileTabPanel}` : styles.weightSection
            }
            data-layout-item=""
            aria-labelledby="progress-weight-title"
            aria-busy={weightInitialLoading || weightRefreshing}
          >
            <div className={styles.sectionHeading}>
              <div className={styles.headingWithAccent}>
                <h2 id="progress-weight-title">{t(($) => $.weight.title)}</h2>
                <p className={styles.sectionNote}>
                  <GlossaryText text={t(($) => $.weight.subtitle)} />
                </p>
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

            <WeeklyMetabolismReportBanner
              report={weeklyReport}
              applying={reportApplying}
              dismissing={reportDismissing}
              onApply={(report) => void applyWeeklyCalibration(report)}
              onDismiss={(report) => void dismissWeeklyCalibration(report)}
            />

            <div className={styles.weightGrid}>
              <div className={styles.weightChartColumn} data-layout-item="">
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
                    <ChartCanvasSkeleton />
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
                                  active={weightRevealed}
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
                                  active={weightRevealed}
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
                                  active={weightRevealed}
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
                                    active={weightRevealed}
                                    delay={210}
                                    duration={580}
                                    format={formatMetricValue}
                                  />
                                  –
                                  <AnimatedNumber
                                    value={weight.highestWeightKg}
                                    decimals={1}
                                    active={weightRevealed}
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

              <div data-layout-item="">
                <AdaptiveTdeePanel
                  adaptive={adaptive}
                  loading={weightInitialLoading}
                  revealed={weightRevealed}
                  calibrating={calibrating}
                  onCalibrate={() => void calibrateTarget()}
                />
              </div>
            </div>

            <div className={styles.measurementsSlot} data-layout-item="">
              <BodyMeasurementsPanel
                summary={weight?.latestMeasurements}
                loading={weightInitialLoading}
                revealed={weightRevealed}
                onRecord={() => openWeightEditor(today, true)}
              />
            </div>
          </section>
        )}
      </div>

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
            <div className={styles.metricsSection}>
              <button
                type="button"
                className={styles.metricsToggle}
                aria-expanded={metricsExpanded}
                onClick={() => setMetricsExpanded((value) => !value)}
              >
                <span>{t(($) => $.weight.editor.metricsToggle)}</span>
                <ArrowIcon direction={metricsExpanded ? 'up' : 'down'} />
              </button>
              {metricsExpanded && (
                <div className={styles.metricsGrid}>
                  <NumberField
                    label={t(($) => $.weight.editor.bodyFatPct)}
                    unit={t(($) => $.weight.editor.pctUnit)}
                    min={3}
                    max={70}
                    step={0.1}
                    disabled={weightSaving || weightDeleting}
                    value={bodyFatPctValue}
                    onValueChange={(value) => {
                      setBodyFatPctValue(value)
                      if (weightFormError) setWeightFormError(undefined)
                    }}
                  />
                  <NumberField
                    label={t(($) => $.weight.editor.waistCm)}
                    unit={t(($) => $.weight.editor.cmUnit)}
                    min={35}
                    max={200}
                    step={0.1}
                    disabled={weightSaving || weightDeleting}
                    value={waistCmValue}
                    onValueChange={(value) => {
                      setWaistCmValue(value)
                      if (weightFormError) setWeightFormError(undefined)
                    }}
                  />
                  <NumberField
                    label={t(($) => $.weight.editor.chestCm)}
                    unit={t(($) => $.weight.editor.cmUnit)}
                    min={40}
                    max={200}
                    step={0.1}
                    disabled={weightSaving || weightDeleting}
                    value={chestCmValue}
                    onValueChange={(value) => {
                      setChestCmValue(value)
                      if (weightFormError) setWeightFormError(undefined)
                    }}
                  />
                  <NumberField
                    label={t(($) => $.weight.editor.hipCm)}
                    unit={t(($) => $.weight.editor.cmUnit)}
                    min={45}
                    max={200}
                    step={0.1}
                    disabled={weightSaving || weightDeleting}
                    value={hipCmValue}
                    onValueChange={(value) => {
                      setHipCmValue(value)
                      if (weightFormError) setWeightFormError(undefined)
                    }}
                  />
                  <NumberField
                    label={t(($) => $.weight.editor.armCm)}
                    unit={t(($) => $.weight.editor.cmUnit)}
                    min={12}
                    max={80}
                    step={0.1}
                    disabled={weightSaving || weightDeleting}
                    value={armCmValue}
                    onValueChange={(value) => {
                      setArmCmValue(value)
                      if (weightFormError) setWeightFormError(undefined)
                    }}
                  />
                  <NumberField
                    label={t(($) => $.weight.editor.thighCm)}
                    unit={t(($) => $.weight.editor.cmUnit)}
                    min={25}
                    max={120}
                    step={0.1}
                    disabled={weightSaving || weightDeleting}
                    value={thighCmValue}
                    onValueChange={(value) => {
                      setThighCmValue(value)
                      if (weightFormError) setWeightFormError(undefined)
                    }}
                  />
                </div>
              )}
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

function ChartCanvasSkeleton() {
  return (
    <div className={styles.chartCanvasSkeleton}>
      <div className={styles.chartPlotSkeleton}>
        <div className={styles.chartGuidesSkeleton} />
        <div className={styles.chartColumnsSkeleton}>
          {Array.from({ length: 8 }, (_, index) => (
            <span key={index} className={styles.chartColumnSkeleton}>
              <Skeleton shape="rectangle" />
            </span>
          ))}
        </div>
      </div>
      <div className={styles.chartTicksSkeleton}>
        {[0, 1, 2, 3].map((slot) => (
          <span key={slot} className={styles.chartTickSkeleton}>
            <Skeleton />
          </span>
        ))}
      </div>
    </div>
  )
}
