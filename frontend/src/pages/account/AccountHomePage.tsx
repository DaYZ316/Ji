import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { Shell } from '@/shared/layout/Shell'
import {
  announceNutritionUpdated,
  applyWeeklyReport,
  currentTimeZone,
  dismissWeeklyReport,
  fetchLatestWeeklyReport,
  type Daily,
  type WeeklyMetabolismReport,
} from '@/shared/nutrition/api'
import { CalorieRing } from '@/shared/nutrition/CalorieRing'
import { WeeklyMetabolismReportBanner } from '@/shared/nutrition/WeeklyMetabolismReportBanner'
import { useCurrentWorkout, workoutRoute } from '@/shared/training/currentWorkout'
import {
  applyProgression,
  currentScheduleTimeZone,
  dayOfWeekKey,
  dismissProgression,
  fetchLatestProgression,
  type WeeklyProgressionView,
} from '@/shared/training/weeklySchedule'
import { WeeklyProgressionCard } from '@/shared/training/WeeklyProgressionCard'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Avatar } from '@/shared/ui/Avatar'
import { ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import * as homeData from './homeData'
import type { DailyBrief, HomeCalendarDay, MuscleRecovery, RecommendedPlan } from './homeData'
import styles from './AccountHomePage.module.css'

type MuscleCode =
  | 'CHEST'
  | 'BACK'
  | 'SHOULDERS'
  | 'BICEPS'
  | 'TRICEPS'
  | 'FOREARMS'
  | 'GLUTES'
  | 'QUADRICEPS'
  | 'HAMSTRINGS'
  | 'CALVES'
  | 'CORE'
  | 'ADDUCTORS'
  | 'ABDUCTORS'
  | 'FULL_BODY'
  | 'NECK'

const KNOWN_MUSCLES = new Set<string>([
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
])

const fallbackBriefHook = (): { data?: DailyBrief; loaded: boolean } => ({ loaded: true })
const useBriefResource =
  typeof (homeData as Partial<typeof homeData>).useHomeBrief === 'function'
    ? homeData.useHomeBrief
    : fallbackBriefHook

const fallbackNutritionHook = (): {
  data?: Daily
  loaded: boolean
  error?: ErrorDescription
} => ({ loaded: true })
const useNutritionResource =
  typeof (homeData as Partial<typeof homeData>).useHomeNutrition === 'function'
    ? homeData.useHomeNutrition
    : fallbackNutritionHook

const DIAL_RADIUS = 10.5
const DIAL_CIRCUMFERENCE = Number((2 * Math.PI * DIAL_RADIUS).toFixed(2))

function isKnownMuscle(code: string): code is MuscleCode {
  return KNOWN_MUSCLES.has(code)
}

function getTodayLocalInfo(now = new Date()) {
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return {
    isoDate: `${year}-${month}-${day}`,
    noonIso: `${year}-${month}-${day}T12:00:00`,
  }
}

function computeRecoveryPercent(item: MuscleRecovery): number {
  const hours = item.hoursSinceLastTrained
  if (item.status === 'FRESH') {
    if (hours == null) return 100
    return Math.min(100, Math.max(88, Math.round(88 + Math.min(hours, 96) / 8)))
  }
  if (item.status === 'RECOVERING') {
    if (hours == null) return 58
    return Math.min(76, Math.max(42, Math.round(42 + (hours / 48) * 34)))
  }
  if (hours == null) return 22
  return Math.min(32, Math.max(16, Math.round(16 + (hours / 24) * 16)))
}

export function AccountHomePage() {
  const { t } = useTranslation('account')
  const navigate = useNavigate()
  const { user } = useCurrentUser()
  const jio = useJio()
  const workout = useCurrentWorkout()
  const brief = useBriefResource()
  const plans = homeData.useHomePlans()
  const nutrition = useNutritionResource()
  const month = homeData.currentMonth()
  const calendar = homeData.useHomeCalendar(month)
  const locale = getLocale()
  const monthLabel = formatDate(homeData.monthStart(month), locale, { month: 'long' })
  const todayInfo = getTodayLocalInfo()
  const todayLabel = formatDate(todayInfo.noonIso, locale, {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  })

  const headingReveal = useReveal<HTMLElement>()
  const plansReveal = useReveal<HTMLElement>()
  const nutritionReveal = useReveal<HTMLElement>()

  const stageElRef = useRef<HTMLElement | null>(null)
  const { ref: stageRevealRef, revealed: stageRevealed } = useRevealState<HTMLElement>({
    reveal: true,
  })
  const setStageRef = useCallback(
    (node: HTMLElement | null) => {
      stageElRef.current = node
      return stageRevealRef(node)
    },
    [stageRevealRef],
  )

  const monthElRef = useRef<HTMLElement | null>(null)
  const { ref: monthRevealRef, revealed: monthRevealed } = useRevealState<HTMLElement>({
    reveal: true,
  })
  const setMonthRef = useCallback(
    (node: HTMLElement | null) => {
      monthElRef.current = node
      return monthRevealRef(node)
    },
    [monthRevealRef],
  )

  const recoveryListRef = useRef<HTMLUListElement>(null)
  const horizonStageRef = useRef<HTMLDivElement>(null)
  const trailRef = useRef<HTMLDivElement>(null)

  const toast = useToast()
  const { t: progressT } = useTranslation('progress')
  const { t: trainingT } = useTranslation('training')

  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<ErrorDescription>()
  const [ctaArmed, setCtaArmed] = useState(false)
  const [hoveredMuscle, setHoveredMuscle] = useState<string | null>(null)
  const [lockedMuscle, setLockedMuscle] = useState<string | null>(null)
  const [weeklyReport, setWeeklyReport] = useState<WeeklyMetabolismReport | null>(null)
  const [reportApplying, setReportApplying] = useState(false)
  const [reportDismissing, setReportDismissing] = useState(false)
  const [weeklyProgression, setWeeklyProgression] = useState<WeeklyProgressionView | null>(null)
  const [progressionApplying, setProgressionApplying] = useState(false)
  const [progressionDismissing, setProgressionDismissing] = useState(false)
  const [hoveredDay, setHoveredDay] = useState<number | null>(null)
  const [lockedDay, setLockedDay] = useState<number | null>(null)

  const startController = useRef<AbortController | null>(null)
  const startAttempts = useRef(new Map<string, { operationId: string; occurredAt: string }>())

  useErrorNotification('home:current-workout', workout.error)
  useErrorNotification('home:start-workout', startError, 'save')
  useEffect(() => () => startController.current?.abort(), [])

  useEffect(() => {
    const controller = new AbortController()
    fetchLatestWeeklyReport(currentTimeZone(), controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setWeeklyReport(value)
      })
      .catch(() => undefined)
    fetchLatestProgression(currentScheduleTimeZone(), controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setWeeklyProgression(value)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  async function handleApplyWeeklyProgression(progression: WeeklyProgressionView) {
    if (progressionApplying || progressionDismissing) return
    setProgressionApplying(true)
    try {
      const updated = await applyProgression(progression.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: progression.version,
      })
      setWeeklyProgression(updated)
      window.dispatchEvent(new Event('ji:plans-updated'))
      toast.show({
        id: 'home-weekly-progression-applied',
        tone: 'success',
        title: trainingT(($) => $.weekly.progression.applied),
      })
    } catch (reason: unknown) {
      setStartError(describeError(reason))
    } finally {
      setProgressionApplying(false)
    }
  }

  async function handleDismissWeeklyProgression(progression: WeeklyProgressionView) {
    if (progressionApplying || progressionDismissing) return
    setProgressionDismissing(true)
    try {
      const updated = await dismissProgression(progression.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: progression.version,
      })
      setWeeklyProgression(updated)
    } catch (reason: unknown) {
      setStartError(describeError(reason))
    } finally {
      setProgressionDismissing(false)
    }
  }

  async function handleApplyWeeklyReport(report: WeeklyMetabolismReport) {
    if (reportApplying || reportDismissing) return
    setReportApplying(true)
    try {
      const updated = await applyWeeklyReport(report.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: report.version,
      })
      setWeeklyReport(updated)
      announceNutritionUpdated()
      toast.show({
        id: 'home-weekly-report-applied',
        tone: 'success',
        title: progressT(($) => $.weight.weeklyReport.applied),
      })
    } catch (reason: unknown) {
      setStartError(describeError(reason))
    } finally {
      setReportApplying(false)
    }
  }

  async function handleDismissWeeklyReport(report: WeeklyMetabolismReport) {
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
      setStartError(describeError(reason))
    } finally {
      setReportDismissing(false)
    }
  }

  const displayName = user?.nickname || user?.username
  const current = workout.loaded
    ? workout.data
    : (workout.data ?? brief.data?.activeWorkout ?? undefined)
  const briefData = brief.data
  const todaySchedule = briefData?.todaySchedule ?? null
  const recommended = !current ? (briefData?.recommendedPlan ?? null) : null
  const noPlans = plans.data?.length === 0
  const recoveryItems: MuscleRecovery[] = useMemo(
    () =>
      briefData &&
      typeof (homeData as Partial<typeof homeData>).selectVisibleMuscleRecovery === 'function'
        ? homeData.selectVisibleMuscleRecovery(
            briefData.muscleRecovery,
            briefData.recommendedPlan?.targetMuscles ?? [],
          )
        : [],
    [briefData],
  )
  const targetMuscleSet = useMemo(() => new Set(recommended?.targetMuscles ?? []), [recommended])
  const activeMuscleCode = hoveredMuscle ?? lockedMuscle
  const inspectedMuscle = recoveryItems.find((item) => item.muscle === activeMuscleCode) ?? null
  const visibleTargetCount = recoveryItems.filter((item) => targetMuscleSet.has(item.muscle)).length
  const recoveryCols =
    recoveryItems.length <= 2
      ? 2
      : recoveryItems.length === 3 || recoveryItems.length === 5 || recoveryItems.length === 6
        ? 3
        : 4

  const activeTotalSets =
    current && briefData?.activeWorkout && briefData.activeWorkout.id === current.id
      ? (briefData.activeWorkout.totalSets ?? 0)
      : 0
  const activeCompletedSets =
    current && briefData?.activeWorkout && briefData.activeWorkout.id === current.id
      ? (briefData.activeWorkout.completedSets ?? 0)
      : 0
  const activeSetRatio =
    activeTotalSets > 0 ? Math.min(1, Math.max(0, activeCompletedSets / activeTotalSets)) : 0

  const activeLitTicks =
    activeTotalSets > 0
      ? Math.min(10, Math.max(activeCompletedSets > 0 ? 1 : 0, Math.round(activeSetRatio * 10)))
      : 0

  const recoveryCounts = useMemo(() => {
    let fatigued = 0
    let recovering = 0
    let fresh = 0
    for (const item of recoveryItems) {
      if (item.status === 'FATIGUED') fatigued += 1
      else if (item.status === 'RECOVERING') recovering += 1
      else fresh += 1
    }
    return { fatigued, recovering, fresh }
  }, [recoveryItems])

  const gateBasePercent = useMemo(() => {
    if (current) {
      return activeTotalSets > 0 ? Math.max(12, Math.round(activeSetRatio * 100)) : 45
    }
    if (todaySchedule?.completedToday) return 100
    if (todaySchedule?.dayType === 'REST') return 18
    if (recommended || !noPlans) return 28
    return 16
  }, [activeSetRatio, activeTotalSets, current, noPlans, recommended, todaySchedule])

  useLayoutEffect(() => {
    const node = stageElRef.current
    if (!node) return
    node.style.setProperty('--gate-base', (gateBasePercent / 100).toFixed(2))
  }, [gateBasePercent])

  useLayoutEffect(() => {
    const list = recoveryListRef.current
    if (!list) return
    const items = Array.from(list.children)
    items.forEach((child, index) => {
      const data = recoveryItems[index]
      if (!data || !(child instanceof HTMLElement)) return
      child.style.setProperty('--dial-delay', `${index * 45}ms`)
    })
  }, [recoveryItems])

  const daysInMonth = homeData.monthLength(month)
  const dayMap = useMemo(() => {
    const map = new Map<string, HomeCalendarDay>()
    if (!calendar.data) return map
    for (const day of calendar.data.days) {
      map.set(day.date, day)
    }
    return map
  }, [calendar.data])

  const maxSets = useMemo(() => {
    if (!calendar.data || calendar.data.days.length === 0) return 1
    return Math.max(1, ...calendar.data.days.map((day) => day.completedSets))
  }, [calendar.data])

  const activeDay = hoveredDay ?? lockedDay

  useEffect(() => {
    if (lockedDay === null) return
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && monthElRef.current?.contains(target)) return
      setLockedDay(null)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [lockedDay])

  useLayoutEffect(() => {
    const stage = horizonStageRef.current
    if (!stage) return
    if (activeDay == null || daysInMonth <= 0) return
    const xPercent = ((activeDay - 0.5) / daysInMonth) * 100
    stage.style.setProperty('--vernier-x', `${xPercent.toFixed(4)}%`)
  }, [activeDay, daysInMonth])

  useLayoutEffect(() => {
    const trail = trailRef.current
    if (!trail || !calendar.data) return
    const buttons = Array.from(trail.children)
    buttons.forEach((button, index) => {
      if (!(button instanceof HTMLElement)) return
      const dayStr = `${month}-${String(index + 1).padStart(2, '0')}`
      const dayData = dayMap.get(dayStr)
      const isRecorded = Boolean(dayData)
      const ratio = isRecorded
        ? dayData && dayData.completedSets > 0
          ? 0.34 + (dayData.completedSets / maxSets) * 0.66
          : 0.38
        : 0.16
      button.style.setProperty('--bar-ratio', ratio.toFixed(4))
      button.style.setProperty('--bar-delay', `${Math.min(index, 20) * 12}ms`)
    })
  }, [calendar.data, dayMap, maxSets, month])

  const totals = calendar.data ? homeData.calendarTotals(calendar.data.days) : undefined
  const pendingFocus = !current && (!workout.loaded || !brief.loaded)

  async function handleStartRecommended(plan: RecommendedPlan) {
    if (starting) return
    const starter = (homeData as Partial<typeof homeData>).startPlanWorkout
    if (typeof starter !== 'function') return
    const key = `${plan.id}:${plan.version}`
    const attempt = startAttempts.current.get(key) ?? {
      operationId: crypto.randomUUID(),
      occurredAt: new Date().toISOString(),
    }
    startAttempts.current.set(key, attempt)
    const controller = new AbortController()
    startController.current = controller
    setStarting(true)
    setStartError(undefined)
    try {
      const started = await starter(plan.id, plan.version, {
        operationId: attempt.operationId,
        occurredAt: attempt.occurredAt,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      startAttempts.current.delete(key)
      workout.update(started)
      void navigate(workoutRoute(started.id))
    } catch (error: unknown) {
      if (!controller.signal.aborted) {
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          error.status !== 408 &&
          error.status !== 429
        ) {
          startAttempts.current.delete(key)
        }
        setStartError(describeError(error))
        workout.refresh()
      }
    } finally {
      if (startController.current === controller) startController.current = null
      if (!controller.signal.aborted) setStarting(false)
    }
  }

  function handleTrailKeyDown(dayNum: number, event: KeyboardEvent<HTMLButtonElement>) {
    let targetDay: number | null = null
    if (event.key === 'ArrowLeft') {
      targetDay = Math.max(1, dayNum - 1)
    } else if (event.key === 'ArrowRight') {
      targetDay = Math.min(daysInMonth, dayNum + 1)
    } else if (event.key === 'Home') {
      targetDay = 1
    } else if (event.key === 'End') {
      targetDay = daysInMonth
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setLockedDay(null)
      setHoveredDay(null)
      return
    }
    if (targetDay == null || targetDay === dayNum) return
    event.preventDefault()
    setLockedDay(targetDay)
    const sibling = trailRef.current?.children[targetDay - 1]
    if (sibling instanceof HTMLElement) sibling.focus()
  }

  const daysLabel =
    briefData == null
      ? undefined
      : briefData.daysSinceLastWorkout === null
        ? t(($) => $.home.brief.firstWorkout)
        : briefData.daysSinceLastWorkout === 0
          ? t(($) => $.home.brief.trainedToday)
          : t(($) => $.home.brief.daysSince, { count: briefData.daysSinceLastWorkout })

  const activeDayStr =
    activeDay != null ? `${month}-${String(activeDay).padStart(2, '0')}` : undefined
  const activeDayData = activeDayStr ? dayMap.get(activeDayStr) : undefined
  const activeDayShortDate = activeDayStr
    ? formatDate(`${activeDayStr}T12:00:00`, locale, { month: 'numeric', day: 'numeric' })
    : ''

  const nextTrainingDayOfWeek = todaySchedule?.nextTrainingDayOfWeek
  const nextScheduleDayLabel =
    nextTrainingDayOfWeek != null
      ? t(($) => $.home.brief.weekdays[dayOfWeekKey(nextTrainingDayOfWeek)])
      : ''

  const issueNumber = `NO.${todayInfo.isoDate.slice(5).replace('-', '')}`
  const formatMuscleName = (code: string) =>
    isKnownMuscle(code) ? t(($) => $.home.brief.muscles[code]) : code
  const targetMusclesList = recommended?.targetMuscles ?? []
  const targetMusclesSummary =
    targetMusclesList.length > 0 ? targetMusclesList.map(formatMuscleName).join(' · ') : ''
  const hasNextScheduleSpec =
    !recommended &&
    Boolean(todaySchedule?.nextTrainingDayOfWeek && todaySchedule.nextTrainingPlanName)
  const hasThirdBriefSpec = targetMusclesList.length > 0 || hasNextScheduleSpec
  const briefSpecCount = (todaySchedule ? 1 : 0) + (daysLabel ? 1 : 0) + (hasThirdBriefSpec ? 1 : 0)
  const activeSpecCount = (activeTotalSets > 0 ? 1 : 0) + (todaySchedule ? 1 : 0)
  const hasFooterContext =
    !pendingFocus &&
    !current &&
    Boolean(
      recommended || (todaySchedule?.nextTrainingDayOfWeek && todaySchedule.nextTrainingPlanName),
    )

  return (
    <Shell wide>
      <header ref={headingReveal} className={styles.heading}>
        <div className={styles.headingText}>
          <h1>{t(($) => $.home.title)}</h1>
          <div className={styles.headingMeta}>
            <span>{todayLabel}</span>
            {!brief.loaded && !todaySchedule && !daysLabel && (
              <>
                <span className={styles.metaDivider} aria-hidden="true" />
                <span className={styles.metaSkeleton} aria-hidden="true">
                  <Skeleton />
                </span>
              </>
            )}
            {todaySchedule && (
              <>
                <span className={styles.metaDivider} aria-hidden="true" />
                <span>
                  {t(($) => $.home.brief.scheduleProgress, {
                    completed: todaySchedule.completedTrainingDays,
                    planned: todaySchedule.plannedTrainingDays,
                  })}
                </span>
              </>
            )}
            {daysLabel && (
              <>
                <span className={styles.metaDivider} aria-hidden="true" />
                <span>{daysLabel}</span>
              </>
            )}
          </div>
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

      <div className={styles.alerts}>
        <WeeklyMetabolismReportBanner
          compact
          report={weeklyReport}
          applying={reportApplying}
          dismissing={reportDismissing}
          onApply={(report) => void handleApplyWeeklyReport(report)}
          onDismiss={(report) => void handleDismissWeeklyReport(report)}
        />
        <WeeklyProgressionCard
          compact
          progression={weeklyProgression}
          applying={progressionApplying}
          dismissing={progressionDismissing}
          onApply={(progression) => void handleApplyWeeklyProgression(progression)}
          onDismiss={(progression) => void handleDismissWeeklyProgression(progression)}
        />
      </div>

      <div className={styles.cockpit}>
        <section
          ref={setStageRef}
          className={styles.startingBlock}
          data-state={pendingFocus ? 'loading' : current ? 'active' : briefData ? 'brief' : 'ready'}
          data-intent={recommended || current ? 'action' : 'rest'}
          data-revealed={stageRevealed ? 'true' : undefined}
          data-armed={ctaArmed ? 'true' : undefined}
          aria-labelledby="home-focus-title"
          aria-busy={pendingFocus}
        >
          <div className={styles.focusCopy}>
            {pendingFocus ? (
              <>
                <h2 id="home-focus-title" className={styles.srOnly}>
                  {t(($) => $.home.current.checking)}
                </h2>
                <span className={styles.srOnly} role="status">
                  {t(($) => $.home.current.checking)}
                </span>
                <div className={styles.stageMeta} aria-hidden="true">
                  <span className={styles.eyebrowSkeleton}>
                    <Skeleton />
                  </span>
                  <span className={styles.mastheadTagSkeleton}>
                    <Skeleton />
                  </span>
                </div>
                <div className={styles.dispatchRule} aria-hidden="true">
                  <div className={styles.gateTrack} />
                  <div className={styles.dispatchHairline} />
                </div>
                <div className={styles.dispatchLead} aria-hidden="true">
                  <span className={styles.heroTitleSkeleton}>
                    <Skeleton />
                  </span>
                  <div className={styles.focusNoteSkeleton}>
                    <Skeleton />
                    <Skeleton />
                  </div>
                </div>
                <div className={styles.telemetryStrip} data-count="3" aria-hidden="true">
                  <div className={styles.specCell}>
                    <span className={styles.specLabelSkeleton}>
                      <Skeleton />
                    </span>
                    <span className={styles.specFigureSkeleton}>
                      <Skeleton />
                    </span>
                    <span className={styles.specTicksSkeleton}>
                      <Skeleton />
                    </span>
                  </div>
                  <div className={styles.specCell}>
                    <span className={styles.specLabelSkeleton}>
                      <Skeleton />
                    </span>
                    <span className={styles.specCompactSkeleton}>
                      <Skeleton />
                    </span>
                  </div>
                  <div className={`${styles.specCell} ${styles.specCellWide}`}>
                    <span className={styles.specLabelSkeleton}>
                      <Skeleton />
                    </span>
                    <span className={styles.specCompactSkeleton}>
                      <Skeleton />
                    </span>
                  </div>
                </div>
                <div className={styles.recoverySection} aria-hidden="true">
                  <div className={styles.recoveryHeader}>
                    <span className={styles.recoveryHeadingSkeleton}>
                      <Skeleton />
                    </span>
                    <div className={styles.recoverySummarySkeleton}>
                      <Skeleton />
                      <Skeleton />
                    </div>
                  </div>
                  <div className={styles.recoveryMatrix} data-cols="4">
                    {[0, 1, 2, 3].map((item) => (
                      <div key={item} className={`${styles.dialCell} ${styles.dialCellSkeleton}`}>
                        <span className={styles.dialCircleSkeleton}>
                          <Skeleton shape="circle" />
                        </span>
                        <div className={styles.dialLinesSkeleton}>
                          <Skeleton />
                          <Skeleton />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={styles.recoveryReadout}>
                    <span className={styles.readoutSkeleton}>
                      <Skeleton />
                    </span>
                  </div>
                </div>
              </>
            ) : current ? (
              <>
                <div className={styles.stageMeta}>
                  <p className={styles.eyebrow}>
                    <span className={styles.eyebrowBeacon} aria-hidden="true" />
                    <span>
                      {current.status === 'PAUSED'
                        ? t(($) => $.home.current.paused)
                        : t(($) => $.home.current.inProgress)}
                    </span>
                    <span className={styles.eyebrowDivider} aria-hidden="true" />
                    <span className={styles.dispatchLiveBadge}>
                      {t(($) => $.home.brief.liveTag)}
                    </span>
                    <span className={styles.dispatchIssue}>{issueNumber}</span>
                  </p>
                  {todaySchedule?.scheduleName && (
                    <span className={styles.mastheadContext}>{todaySchedule.scheduleName}</span>
                  )}
                </div>
                <div className={styles.dispatchRule} aria-hidden="true">
                  <div className={styles.gateTrack}>
                    <span className={styles.gateFill} />
                  </div>
                  <div className={styles.dispatchHairline} />
                </div>
                <div className={styles.dispatchLead}>
                  <h2 id="home-focus-title">{current.name}</h2>
                  <p className={styles.focusNote} lang={briefData?.briefText ? 'zh-CN' : undefined}>
                    {briefData?.briefText || t(($) => $.home.current.resumeNote)}
                  </p>
                </div>
                {activeSpecCount > 0 && (
                  <div className={styles.telemetryStrip} data-count={activeSpecCount}>
                    {activeTotalSets > 0 && (
                      <div
                        className={styles.specCell}
                        aria-label={t(($) => $.home.brief.activeSetsProgress, {
                          completed: activeCompletedSets,
                          total: activeTotalSets,
                        })}
                      >
                        <span className={styles.specLabel}>
                          {t(($) => $.home.brief.activeSetsLabel)}
                        </span>
                        <div className={styles.specValueRow}>
                          <span className={styles.specFigure} data-active="true">
                            {activeCompletedSets}
                          </span>
                          <span className={styles.specSlash} aria-hidden="true">
                            /
                          </span>
                          <span className={styles.specDenom}>{activeTotalSets}</span>
                          <span className={styles.specUnit}>{t(($) => $.home.brief.setsUnit)}</span>
                        </div>
                        <div className={styles.activeSegments} aria-hidden="true">
                          {Array.from({ length: 10 }, (_, tick) => (
                            <span
                              key={tick}
                              className={styles.activeTick}
                              data-lit={tick < activeLitTicks ? 'true' : undefined}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                    {todaySchedule && (
                      <div
                        className={styles.specCell}
                        aria-label={t(($) => $.home.brief.scheduleProgress, {
                          completed: todaySchedule.completedTrainingDays,
                          planned: todaySchedule.plannedTrainingDays,
                        })}
                      >
                        <span className={styles.specLabel}>
                          {t(($) => $.home.brief.weekCadence)}
                        </span>
                        <div className={styles.specValueRow}>
                          <span className={styles.specCompactFigure}>
                            {todaySchedule.completedTrainingDays}
                          </span>
                          <span className={styles.specSlash} aria-hidden="true">
                            /
                          </span>
                          <span className={styles.specDenom}>
                            {todaySchedule.plannedTrainingDays}
                          </span>
                          <span className={styles.specUnit}>
                            {t(($) => $.home.brief.sessionsUnit)}
                          </span>
                        </div>
                        {todaySchedule.plannedTrainingDays > 0 && (
                          <div className={styles.cadenceTicks} aria-hidden="true">
                            {Array.from(
                              {
                                length: Math.min(7, Math.max(1, todaySchedule.plannedTrainingDays)),
                              },
                              (_, idx) => (
                                <span
                                  key={idx}
                                  className={styles.cadenceTick}
                                  data-done={
                                    idx < todaySchedule.completedTrainingDays ? 'true' : undefined
                                  }
                                />
                              ),
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : briefData ? (
              <>
                <div className={styles.stageMeta}>
                  <p className={styles.eyebrow} data-brief="true">
                    <JioIcon active={false} className={styles.eyebrowJio} />
                    <span>{t(($) => $.home.brief.eyebrow)}</span>
                    <span className={styles.eyebrowDivider} aria-hidden="true" />
                    <span className={styles.dispatchIssue}>{issueNumber}</span>
                  </p>
                  {todaySchedule && (todaySchedule.scheduleName || todaySchedule.dayLabel) && (
                    <div className={styles.mastheadTags}>
                      {todaySchedule.scheduleName && (
                        <span className={styles.mastheadContext}>{todaySchedule.scheduleName}</span>
                      )}
                      {todaySchedule.scheduleName && todaySchedule.dayLabel && (
                        <span className={styles.mastheadDivider} aria-hidden="true" />
                      )}
                      {todaySchedule.dayLabel && (
                        <span
                          className={styles.mastheadMode}
                          data-rest={todaySchedule.dayType === 'REST' ? 'true' : undefined}
                        >
                          <span className={styles.mastheadModeDot} aria-hidden="true" />
                          <span>{todaySchedule.dayLabel}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className={styles.dispatchRule} aria-hidden="true">
                  <div className={styles.gateTrack}>
                    <span className={styles.gateFill} />
                  </div>
                  <div className={styles.dispatchHairline} />
                </div>
                <div className={styles.dispatchLead}>
                  <h2 id="home-focus-title">
                    {recommended
                      ? t(($) => $.home.brief.recommendedTitle, { name: recommended.name })
                      : todaySchedule?.dayType === 'REST'
                        ? t(($) => $.home.brief.restTitle)
                        : todaySchedule?.completedToday
                          ? t(($) => $.home.brief.scheduledDoneTitle)
                          : t(($) => $.home.ready.title)}
                  </h2>
                  <p className={styles.focusNote} lang="zh-CN">
                    {briefData.briefText}
                  </p>
                </div>
                {briefSpecCount > 0 && (
                  <div className={styles.telemetryStrip} data-count={briefSpecCount}>
                    {todaySchedule && (
                      <div
                        className={styles.specCell}
                        aria-label={t(($) => $.home.brief.scheduleProgress, {
                          completed: todaySchedule.completedTrainingDays,
                          planned: todaySchedule.plannedTrainingDays,
                        })}
                      >
                        <span className={styles.specLabel}>
                          {t(($) => $.home.brief.weekCadence)}
                        </span>
                        <div className={styles.specValueRow}>
                          <span
                            className={styles.specFigure}
                            data-active={
                              todaySchedule.completedTrainingDays > 0 ? 'true' : undefined
                            }
                          >
                            {todaySchedule.completedTrainingDays}
                          </span>
                          <span className={styles.specSlash} aria-hidden="true">
                            /
                          </span>
                          <span className={styles.specDenom}>
                            {todaySchedule.plannedTrainingDays}
                          </span>
                          <span className={styles.specUnit}>
                            {t(($) => $.home.brief.sessionsUnit)}
                          </span>
                        </div>
                        {todaySchedule.plannedTrainingDays > 0 && (
                          <div className={styles.cadenceTicks} aria-hidden="true">
                            {Array.from(
                              {
                                length: Math.min(7, Math.max(1, todaySchedule.plannedTrainingDays)),
                              },
                              (_, idx) => (
                                <span
                                  key={idx}
                                  className={styles.cadenceTick}
                                  data-done={
                                    idx < todaySchedule.completedTrainingDays ? 'true' : undefined
                                  }
                                />
                              ),
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {daysLabel && (
                      <div className={styles.specCell} aria-label={daysLabel}>
                        {briefData.daysSinceLastWorkout !== null &&
                        briefData.daysSinceLastWorkout > 0 ? (
                          <>
                            <span className={styles.specLabel}>
                              {t(($) => $.home.brief.daysSinceLabel)}
                            </span>
                            <div className={styles.specValueRow}>
                              <span className={styles.specFigure}>
                                {briefData.daysSinceLastWorkout}
                              </span>
                              <span className={styles.specUnit}>
                                {t(($) => $.home.brief.daysUnit)}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <span className={styles.specLabel}>
                              {t(($) => $.home.brief.statusLabel)}
                            </span>
                            <span
                              className={styles.specStatusBadge}
                              data-tone={
                                briefData.daysSinceLastWorkout === 0 ? 'positive' : 'primary'
                              }
                            >
                              <span className={styles.specStatusBlade} aria-hidden="true" />
                              <span>{daysLabel}</span>
                            </span>
                          </>
                        )}
                      </div>
                    )}
                    {targetMusclesList.length > 0 ? (
                      <div className={`${styles.specCell} ${styles.specCellWide}`}>
                        <span className={styles.specLabel}>
                          {t(($) => $.home.brief.targetMusclesLabel)}
                        </span>
                        <div className={styles.specValueRow}>
                          <span className={styles.specCompactFigure}>
                            {targetMusclesList.length}
                          </span>
                          <span className={styles.specUnit}>
                            {t(($) => $.home.brief.musclesUnit)}
                          </span>
                        </div>
                        <p className={styles.specSummary} title={targetMusclesSummary}>
                          {targetMusclesSummary}
                        </p>
                      </div>
                    ) : (
                      hasNextScheduleSpec &&
                      todaySchedule?.nextTrainingPlanName && (
                        <div className={`${styles.specCell} ${styles.specCellWide}`}>
                          <span className={styles.specLabel}>
                            {t(($) => $.home.brief.nextScheduleLabel)}
                          </span>
                          <p className={styles.specSummary}>
                            {t(($) => $.home.brief.nextSchedule, {
                              day: nextScheduleDayLabel,
                              name: todaySchedule.nextTrainingPlanName,
                            })}
                          </p>
                        </div>
                      )
                    )}
                  </div>
                )}
                {recoveryItems.length > 0 && (
                  <div className={styles.recoverySection}>
                    <div className={styles.recoveryHeader}>
                      <span className={styles.recoveryHeading}>
                        {t(($) => $.home.brief.recoveryLabel)}
                      </span>
                      <div className={styles.recoverySummary}>
                        {visibleTargetCount > 0 && (
                          <span className={styles.targetLegend}>
                            <span className={styles.targetLegendDot} aria-hidden="true" />
                            <span>{t(($) => $.home.brief.targetBadge)}</span>
                          </span>
                        )}
                        {recoveryCounts.fatigued > 0 && (
                          <span className={styles.summaryPill} data-status="FATIGUED">
                            <span className={styles.summaryBlade} aria-hidden="true" />
                            <span>
                              {recoveryCounts.fatigued} {t(($) => $.home.brief.statuses.FATIGUED)}
                            </span>
                          </span>
                        )}
                        {recoveryCounts.recovering > 0 && (
                          <span className={styles.summaryPill} data-status="RECOVERING">
                            <span className={styles.summaryBlade} aria-hidden="true" />
                            <span>
                              {recoveryCounts.recovering}{' '}
                              {t(($) => $.home.brief.statuses.RECOVERING)}
                            </span>
                          </span>
                        )}
                        {recoveryCounts.fresh > 0 && (
                          <span className={styles.summaryPill} data-status="FRESH">
                            <span className={styles.summaryBlade} aria-hidden="true" />
                            <span>
                              {recoveryCounts.fresh} {t(($) => $.home.brief.statuses.FRESH)}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                    <ul
                      ref={recoveryListRef}
                      className={styles.recoveryMatrix}
                      data-cols={recoveryCols}
                      aria-label={t(($) => $.home.brief.recoveryLabel)}
                    >
                      {recoveryItems.map((item) => {
                        const percent = computeRecoveryPercent(item)
                        const offset = Number((DIAL_CIRCUMFERENCE * (1 - percent / 100)).toFixed(2))
                        const isTarget = targetMuscleSet.has(item.muscle)
                        const isInspected = inspectedMuscle?.muscle === item.muscle
                        const hoursText =
                          item.hoursSinceLastTrained == null
                            ? null
                            : item.hoursSinceLastTrained < 1
                              ? t(($) => $.home.brief.lessThanHour)
                              : t(($) => $.home.brief.hoursAgo, {
                                  hours: Math.round(item.hoursSinceLastTrained),
                                })
                        const subText =
                          item.status !== 'FRESH'
                            ? [t(($) => $.home.brief.statuses[item.status]), hoursText]
                                .filter(Boolean)
                                .join(' · ')
                            : hoursText && item.setsLast7Days > 0
                              ? `${hoursText} · ${t(($) => $.home.brief.setsShort, { count: item.setsLast7Days })}`
                              : hoursText || t(($) => $.home.brief.statuses[item.status])
                        return (
                          <li
                            key={item.muscle}
                            className={styles.dialCell}
                            data-status={item.status}
                            data-target={isTarget ? 'true' : undefined}
                            data-active={isInspected ? 'true' : undefined}
                          >
                            <button
                              type="button"
                              className={styles.dialButton}
                              aria-pressed={lockedMuscle === item.muscle}
                              onPointerEnter={() => setHoveredMuscle(item.muscle)}
                              onPointerLeave={() =>
                                setHoveredMuscle((prev) => (prev === item.muscle ? null : prev))
                              }
                              onFocus={() => setHoveredMuscle(item.muscle)}
                              onBlur={() =>
                                setHoveredMuscle((prev) => (prev === item.muscle ? null : prev))
                              }
                              onClick={() =>
                                setLockedMuscle((prev) =>
                                  prev === item.muscle ? null : item.muscle,
                                )
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Escape') {
                                  setLockedMuscle(null)
                                  setHoveredMuscle(null)
                                }
                              }}
                            >
                              <svg
                                className={styles.dialGauge}
                                viewBox="0 0 28 28"
                                aria-hidden="true"
                              >
                                <circle
                                  className={styles.dialTrack}
                                  cx="14"
                                  cy="14"
                                  r={DIAL_RADIUS}
                                />
                                <circle
                                  className={styles.dialArc}
                                  cx="14"
                                  cy="14"
                                  r={DIAL_RADIUS}
                                  strokeDasharray={DIAL_CIRCUMFERENCE}
                                  strokeDashoffset={offset}
                                />
                                {isTarget && (
                                  <circle
                                    className={styles.dialTargetPip}
                                    cx="14"
                                    cy="14"
                                    r="2.4"
                                  />
                                )}
                              </svg>
                              <span className={styles.dialBody}>
                                <span className={styles.dialMuscle}>
                                  {formatMuscleName(item.muscle)}
                                </span>
                                <span className={styles.dialSub}>{subText}</span>
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                    <div
                      className={styles.recoveryReadout}
                      data-status={inspectedMuscle?.status}
                      aria-live="polite"
                    >
                      {inspectedMuscle ? (
                        <>
                          <span className={styles.readoutBlade} aria-hidden="true" />
                          <span className={styles.readoutMuscle}>
                            {formatMuscleName(inspectedMuscle.muscle)}
                          </span>
                          {targetMuscleSet.has(inspectedMuscle.muscle) && (
                            <span className={styles.readoutTargetPill}>
                              {t(($) => $.home.brief.targetBadge)}
                            </span>
                          )}
                          <span className={styles.readoutStatus}>
                            {t(($) => $.home.brief.statuses[inspectedMuscle.status])}
                          </span>
                          {inspectedMuscle.hoursSinceLastTrained != null && (
                            <>
                              <span className={styles.readoutSep} aria-hidden="true">
                                ·
                              </span>
                              <span className={styles.readoutMeta}>
                                {inspectedMuscle.hoursSinceLastTrained < 1
                                  ? t(($) => $.home.brief.lessThanHour)
                                  : t(($) => $.home.brief.hoursAgo, {
                                      hours: Math.round(inspectedMuscle.hoursSinceLastTrained),
                                    })}
                              </span>
                            </>
                          )}
                          {inspectedMuscle.setsLast7Days > 0 && (
                            <>
                              <span className={styles.readoutSep} aria-hidden="true">
                                ·
                              </span>
                              <span className={styles.readoutMeta}>
                                {t(($) => $.home.brief.setsLast7Days, {
                                  count: inspectedMuscle.setsLast7Days,
                                })}
                              </span>
                            </>
                          )}
                        </>
                      ) : (
                        <span className={styles.readoutHint}>
                          {t(($) => $.home.brief.recoveryHint)}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className={styles.stageMeta}>
                  <p className={styles.eyebrow}>
                    <span className={styles.eyebrowBeacon} aria-hidden="true" />
                    <span>{t(($) => $.home.ready.eyebrow)}</span>
                    <span className={styles.eyebrowDivider} aria-hidden="true" />
                    <span className={styles.dispatchIssue}>{issueNumber}</span>
                  </p>
                </div>
                <div className={styles.dispatchRule} aria-hidden="true">
                  <div className={styles.gateTrack}>
                    <span className={styles.gateFill} />
                  </div>
                  <div className={styles.dispatchHairline} />
                </div>
                <div className={styles.dispatchLead}>
                  <h2 id="home-focus-title">{t(($) => $.home.ready.title)}</h2>
                  <p className={styles.focusNote}>{t(($) => $.home.ready.note)}</p>
                </div>
              </>
            )}
          </div>

          <div className={styles.tearSeam} aria-hidden="true">
            <span className={styles.tearNotch} />
            <span className={styles.tearLine} />
            <span className={styles.tearNotch} />
          </div>

          <div className={styles.focusFooter}>
            {pendingFocus ? (
              <span className={styles.focusContextSkeleton} aria-hidden="true">
                <Skeleton />
              </span>
            ) : (
              hasFooterContext && (
                <div className={styles.stubMeta}>
                  <svg className={styles.stubBarcode} viewBox="0 0 32 18" aria-hidden="true">
                    <rect className={styles.stubBar} x="0" y="2" width="2" height="14" rx="0.5" />
                    <rect className={styles.stubBar} x="4" y="4" width="1.5" height="12" rx="0.5" />
                    <rect
                      className={`${styles.stubBar} ${styles.stubBarAccent}`}
                      x="7.5"
                      y="1"
                      width="3"
                      height="15"
                      rx="0.5"
                    />
                    <rect
                      className={styles.stubBar}
                      x="12.5"
                      y="3"
                      width="1.5"
                      height="13"
                      rx="0.5"
                    />
                    <rect
                      className={styles.stubBar}
                      x="16"
                      y="2"
                      width="2.5"
                      height="14"
                      rx="0.5"
                    />
                    <rect
                      className={styles.stubBar}
                      x="20.5"
                      y="4"
                      width="1.5"
                      height="12"
                      rx="0.5"
                    />
                    <rect
                      className={`${styles.stubBar} ${styles.stubBarAccent}`}
                      x="24"
                      y="1"
                      width="2.5"
                      height="15"
                      rx="0.5"
                    />
                    <rect
                      className={styles.stubBar}
                      x="28.5"
                      y="3"
                      width="2"
                      height="13"
                      rx="0.5"
                    />
                  </svg>
                  <p className={styles.focusContext}>
                    <span className={styles.contextBlade} aria-hidden="true" />
                    <span>
                      {recommended
                        ? t(($) => $.home.brief.planExercises, { count: recommended.exerciseCount })
                        : todaySchedule?.nextTrainingDayOfWeek && todaySchedule.nextTrainingPlanName
                          ? t(($) => $.home.brief.nextSchedule, {
                              day: nextScheduleDayLabel,
                              name: todaySchedule.nextTrainingPlanName,
                            })
                          : null}
                    </span>
                  </p>
                </div>
              )
            )}
            <div
              className={styles.focusAction}
              onPointerEnter={() => setCtaArmed(true)}
              onPointerLeave={() => setCtaArmed(false)}
              onFocus={() => setCtaArmed(true)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setCtaArmed(false)
                }
              }}
            >
              {pendingFocus ? (
                <span className={styles.focusSkeleton} aria-hidden="true">
                  <Skeleton shape="rectangle" />
                </span>
              ) : current ? (
                <ButtonLink
                  className={styles.focusButton}
                  width="auto"
                  to={workoutRoute(current.id)}
                >
                  <ArrowButtonContent direction="right" label={t(($) => $.home.current.resume)} />
                </ButtonLink>
              ) : recommended ? (
                <div className={styles.focusActionsGroup}>
                  <LoadingButton
                    type="button"
                    className={styles.focusButton}
                    width="auto"
                    busy={starting}
                    busyLabel={t(($) => $.home.brief.starting)}
                    disabled={starting}
                    onClick={() => void handleStartRecommended(recommended)}
                  >
                    <ArrowButtonContent
                      direction="right"
                      label={t(($) => $.home.brief.directStart, { name: recommended.name })}
                    />
                  </LoadingButton>
                  {todaySchedule && (
                    <TextButtonLink to="/training#schedule">
                      {t(($) => $.home.brief.viewSchedule)}
                      <ArrowIcon direction="up-right" />
                    </TextButtonLink>
                  )}
                </div>
              ) : todaySchedule ? (
                <ButtonLink className={styles.focusButton} width="auto" to="/training#schedule">
                  <ArrowButtonContent
                    direction="right"
                    label={t(($) => $.home.brief.viewSchedule)}
                  />
                </ButtonLink>
              ) : noPlans ? (
                <div className={styles.focusActionsGroup}>
                  <ButtonLink className={styles.focusButton} width="auto" to="/training/plans/new">
                    <ArrowButtonContent direction="right" label={t(($) => $.home.plans.create)} />
                  </ButtonLink>
                  {jio.aiEnabled && (
                    <TextButtonLink to="/training/plans/ai">
                      {t(($) => $.home.brief.askJio)}
                      <ArrowIcon direction="up-right" />
                    </TextButtonLink>
                  )}
                </div>
              ) : (
                <ButtonLink className={styles.focusButton} width="auto" to="/training">
                  <ArrowButtonContent direction="right" label={t(($) => $.home.ready.start)} />
                </ButtonLink>
              )}
            </div>
          </div>
        </section>

        <div className={styles.sideTelemetry}>
          <section
            ref={nutritionReveal}
            className={styles.nutrition}
            aria-labelledby="home-nutrition-title"
            aria-busy={!nutrition.loaded}
          >
            <div className={styles.sectionHeading}>
              <h2 id="home-nutrition-title">{t(($) => $.home.nutrition.title)}</h2>
              <TextButtonLink to="/nutrition">
                {t(($) => $.home.nutrition.action)}
                <ArrowIcon direction="up-right" />
              </TextButtonLink>
            </div>
            {nutrition.data ? (
              <>
                <CalorieRing
                  variant="compact"
                  consumed={nutrition.data.consumed}
                  target={nutrition.data.effectiveTargets}
                  bonus={nutrition.data.bonus}
                  labels={{
                    kcal: t(($) => $.home.nutrition.kcal),
                    remaining: t(($) => $.home.nutrition.remaining),
                    over: t(($) => $.home.nutrition.over),
                    protein: t(($) => $.home.nutrition.protein),
                    carbs: t(($) => $.home.nutrition.carbs),
                    fat: t(($) => $.home.nutrition.fat),
                    bonus: t(($) => $.home.nutrition.bonus),
                  }}
                />
                {(nutrition.data.weightEntry?.weightKg != null ||
                  nutrition.data.latestTrendWeightKg !== null) && (
                  <p className={styles.nutritionWeight}>
                    {nutrition.data.weightEntry?.weightKg != null
                      ? t(($) => $.home.nutrition.todayWeight, {
                          value: nutrition.data.weightEntry.weightKg.toFixed(1),
                        })
                      : t(($) => $.home.nutrition.trendWeight, {
                          value: nutrition.data.latestTrendWeightKg?.toFixed(1) ?? '',
                        })}
                  </p>
                )}
              </>
            ) : nutrition.loaded ? (
              nutrition.error ? null : (
                <p className={styles.nutritionEmpty}>{t(($) => $.home.nutrition.empty)}</p>
              )
            ) : (
              <>
                <div className={styles.nutritionSkeleton} aria-hidden="true">
                  <div className={styles.nutritionRingSkeleton}>
                    <Skeleton shape="circle" />
                  </div>
                  <div className={styles.nutritionMacrosSkeleton}>
                    {[0, 1, 2].map((row) => (
                      <div key={row} className={styles.nutritionMacroRow}>
                        <div className={styles.nutritionMacroHead}>
                          <Skeleton />
                          <Skeleton />
                        </div>
                        <span className={styles.nutritionMacroTrack}>
                          <Skeleton />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div
                  className={`${styles.nutritionWeight} ${styles.nutritionWeightSkeleton}`}
                  aria-hidden="true"
                >
                  <Skeleton />
                </div>
                <span className={styles.srOnly} role="status">
                  {t(($) => $.home.nutrition.loading)}
                </span>
              </>
            )}
          </section>

          <section
            ref={setMonthRef}
            className={styles.month}
            data-revealed={monthRevealed ? 'true' : undefined}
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
              <>
                <div
                  className={styles.horizonReadout}
                  data-recorded={
                    activeDay != null ? (activeDayData ? 'true' : undefined) : undefined
                  }
                >
                  {activeDay != null ? (
                    activeDayData ? (
                      <span>
                        {t(($) => $.home.month.daySummary, {
                          date: activeDayShortDate,
                          records: activeDayData.recordCount,
                          sets: activeDayData.completedSets,
                        })}
                      </span>
                    ) : (
                      <span>{t(($) => $.home.month.dayRest, { date: activeDayShortDate })}</span>
                    )
                  ) : totals && totals.records > 0 ? (
                    <span>{t(($) => $.home.month.peakSets, { count: maxSets })}</span>
                  ) : (
                    <span>{t(($) => $.home.month.empty)}</span>
                  )}
                </div>

                <div
                  ref={horizonStageRef}
                  className={styles.horizonStage}
                  data-active={activeDay != null ? 'true' : undefined}
                  onPointerLeave={() => setHoveredDay(null)}
                >
                  <div className={styles.vernierTrack} aria-hidden="true">
                    <span className={styles.vernierPointer} />
                  </div>
                  <div
                    ref={trailRef}
                    className={styles.trail}
                    role="group"
                    aria-label={t(($) => $.home.month.trailLabel)}
                  >
                    {Array.from({ length: daysInMonth }, (_, index) => {
                      const dayNum = index + 1
                      const dayStr = `${month}-${String(dayNum).padStart(2, '0')}`
                      const dayData = dayMap.get(dayStr)
                      const isRecorded = Boolean(dayData)
                      const isToday = dayStr === todayInfo.isoDate
                      const isActive = activeDay === dayNum
                      const fullDate = formatDate(`${dayStr}T12:00:00`, locale, {
                        month: 'short',
                        day: 'numeric',
                      })
                      const ariaLabel = dayData
                        ? t(($) => $.home.month.dayAriaRecorded, {
                            date: fullDate,
                            records: dayData.recordCount,
                            sets: dayData.completedSets,
                          })
                        : t(($) => $.home.month.dayAriaRest, { date: fullDate })
                      return (
                        <button
                          key={dayStr}
                          type="button"
                          className={styles.trailBar}
                          data-recorded={isRecorded ? '' : undefined}
                          data-today={isToday ? 'true' : undefined}
                          data-active={isActive ? 'true' : undefined}
                          aria-label={ariaLabel}
                          aria-pressed={lockedDay === dayNum}
                          onPointerEnter={() => setHoveredDay(dayNum)}
                          onFocus={() => setHoveredDay(dayNum)}
                          onBlur={() => setHoveredDay((prev) => (prev === dayNum ? null : prev))}
                          onClick={() => setLockedDay((prev) => (prev === dayNum ? null : dayNum))}
                          onKeyDown={(event) => handleTrailKeyDown(dayNum, event)}
                        >
                          <span className={styles.trailBarVisual} aria-hidden="true" />
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            ) : calendar.loaded ? null : (
              <>
                <div className={styles.horizonReadout} aria-hidden="true">
                  <span className={styles.horizonReadoutSkeleton}>
                    <Skeleton />
                  </span>
                </div>
                <div className={styles.horizonStage} aria-hidden="true">
                  <div className={styles.vernierTrack} />
                  <div className={styles.trail}>
                    {Array.from({ length: 18 }, (_, index) => (
                      <span key={index} className={styles.trailSkeletonBar}>
                        <Skeleton shape="rectangle" />
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}

            <dl className={styles.stats}>
              <MonthStat
                label={t(($) => $.home.month.recordDays)}
                value={totals?.days}
                unit={t(($) => $.home.month.daysUnit)}
                loading={!calendar.loaded}
                locale={locale}
                active={monthRevealed}
                delay={0}
              />
              <MonthStat
                label={t(($) => $.home.month.records)}
                value={totals?.records}
                unit={t(($) => $.home.month.recordsUnit)}
                loading={!calendar.loaded}
                locale={locale}
                active={monthRevealed}
                delay={70}
              />
              <MonthStat
                label={t(($) => $.home.month.sets)}
                value={totals?.sets}
                unit={t(($) => $.home.month.setsUnit)}
                loading={!calendar.loaded}
                locale={locale}
                active={monthRevealed}
                delay={140}
              />
            </dl>
            {!calendar.loaded && (
              <span className={styles.srOnly} role="status">
                {t(($) => $.home.month.loading)}
              </span>
            )}
          </section>
        </div>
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
          <ol className={styles.planGrid}>
            {plans.data.slice(0, 3).map((plan, index) => (
              <li key={plan.id} className={styles.planCell}>
                <Link
                  className={styles.planLink}
                  to={`/training/plans/${encodeURIComponent(plan.id)}/read`}
                >
                  <span className={styles.planCellHead}>
                    <span className={styles.planIndex} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className={styles.planArrow} aria-hidden="true">
                      <ArrowIcon direction="up-right" />
                    </span>
                  </span>
                  <span className={styles.planName}>{plan.name}</span>
                  <span className={styles.planMeta}>
                    {t(($) => $.home.plans.exercises, { count: plan.exerciseCount })}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
        {plans.data?.length === 0 && (
          <div className={styles.empty}>
            <div className={styles.emptyCopy}>
              <h3>{t(($) => $.home.plans.emptyTitle)}</h3>
              <p>{t(($) => $.home.plans.emptyNote)}</p>
            </div>
            <ButtonLink className={styles.emptyAction} width="auto" to="/training/plans/new">
              <ArrowButtonContent direction="right" label={t(($) => $.home.plans.create)} />
            </ButtonLink>
          </div>
        )}
        {!plans.loaded && (
          <div className={styles.planGrid} aria-hidden="true">
            {[0, 1, 2].map((cell) => (
              <div key={cell} className={styles.planCell}>
                <div className={styles.planSkeleton}>
                  <span className={styles.planIndexSkeleton}>
                    <Skeleton />
                  </span>
                  <span className={styles.planNameSkeleton}>
                    <Skeleton />
                  </span>
                  <span className={styles.planMetaSkeleton}>
                    <Skeleton />
                  </span>
                </div>
              </div>
            ))}
          </div>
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
  active,
  delay,
}: {
  label: string
  value?: number
  unit: string
  loading: boolean
  locale: Locale
  active: boolean
  delay: number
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
            <span className={styles.figure}>
              <AnimatedNumber
                value={value}
                active={active}
                delay={delay}
                format={(val) => formatNumber(val, locale)}
              />
            </span>
            <span className={styles.unit}>{unit}</span>
          </>
        )}
      </dd>
    </div>
  )
}
