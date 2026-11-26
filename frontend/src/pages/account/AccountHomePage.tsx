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
      child.style.setProperty('--rail-delay', `${index * 45}ms`)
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
                <div className={styles.gateTrack} aria-hidden="true">
                  <span className={styles.gateNotches}>
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                  </span>
                </div>
                <div className={styles.heroBand} data-split="true" aria-hidden="true">
                  <div className={styles.heroStatement}>
                    <span className={styles.heroTitleSkeleton}>
                      <Skeleton />
                    </span>
                    <div className={styles.focusNoteSkeleton}>
                      <Skeleton />
                      <Skeleton />
                    </div>
                  </div>
                  <div className={styles.telemetryPlaque}>
                    <div className={styles.plaqueBlock}>
                      <span className={styles.plaqueLabelSkeleton}>
                        <Skeleton />
                      </span>
                      <span className={styles.plaqueFigureSkeleton}>
                        <Skeleton />
                      </span>
                      <span className={styles.plaqueTicksSkeleton}>
                        <Skeleton />
                      </span>
                    </div>
                    <div className={styles.plaqueBlock}>
                      <span className={styles.plaqueLabelSkeleton}>
                        <Skeleton />
                      </span>
                      <span className={styles.plaqueCompactSkeleton}>
                        <Skeleton />
                      </span>
                    </div>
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
                  <div className={styles.recoveryList}>
                    {[0, 1, 2, 3].map((item) => (
                      <div
                        key={item}
                        className={`${styles.recoveryRail} ${styles.recoveryRailSkeleton}`}
                      >
                        <div className={styles.railHead}>
                          <span className={styles.railMuscleSkeleton}>
                            <Skeleton />
                          </span>
                          <span className={styles.railMetaSkeleton}>
                            <Skeleton />
                          </span>
                        </div>
                        <div className={styles.railGaugeRow}>
                          <span className={styles.railGaugeSkeleton}>
                            <Skeleton />
                          </span>
                          <span className={styles.railSetsSkeleton}>
                            <Skeleton />
                          </span>
                        </div>
                      </div>
                    ))}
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
                  </p>
                  {todaySchedule?.scheduleName && (
                    <span className={styles.mastheadContext}>{todaySchedule.scheduleName}</span>
                  )}
                </div>
                <div className={styles.gateTrack} aria-hidden="true">
                  <span className={styles.gateFill} />
                  <span className={styles.gateNotches}>
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                  </span>
                </div>
                <div
                  className={styles.heroBand}
                  data-split={activeTotalSets > 0 || todaySchedule ? 'true' : undefined}
                >
                  <div className={styles.heroStatement}>
                    <h2 id="home-focus-title">{current.name}</h2>
                    <p
                      className={styles.focusNote}
                      lang={briefData?.briefText ? 'zh-CN' : undefined}
                    >
                      {briefData?.briefText || t(($) => $.home.current.resumeNote)}
                    </p>
                  </div>
                  {(activeTotalSets > 0 || todaySchedule) && (
                    <div className={styles.telemetryPlaque}>
                      {activeTotalSets > 0 && (
                        <div
                          className={styles.plaqueBlock}
                          aria-label={t(($) => $.home.brief.activeSetsProgress, {
                            completed: activeCompletedSets,
                            total: activeTotalSets,
                          })}
                        >
                          <span className={styles.plaqueLabel}>
                            {t(($) => $.home.brief.activeSetsLabel)}
                          </span>
                          <div className={styles.plaqueValueRow}>
                            <span className={styles.plaqueFigure}>{activeCompletedSets}</span>
                            <span className={styles.plaqueSlash} aria-hidden="true">
                              /
                            </span>
                            <span className={styles.plaqueDenom}>{activeTotalSets}</span>
                            <span className={styles.plaqueUnit}>
                              {t(($) => $.home.brief.setsUnit)}
                            </span>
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
                          className={styles.plaqueBlock}
                          aria-label={t(($) => $.home.brief.scheduleProgress, {
                            completed: todaySchedule.completedTrainingDays,
                            planned: todaySchedule.plannedTrainingDays,
                          })}
                        >
                          <span className={styles.plaqueLabel}>
                            {t(($) => $.home.brief.weekCadence)}
                          </span>
                          <div className={styles.plaqueCompactRow}>
                            <span className={styles.plaqueCompactFigure}>
                              {todaySchedule.completedTrainingDays}
                            </span>
                            <span className={styles.plaqueCompactSlash} aria-hidden="true">
                              /
                            </span>
                            <span className={styles.plaqueCompactDenom}>
                              {todaySchedule.plannedTrainingDays}
                            </span>
                            <span className={styles.plaqueUnit}>
                              {t(($) => $.home.brief.sessionsUnit)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : briefData ? (
              <>
                <div className={styles.stageMeta}>
                  <p className={styles.eyebrow} data-brief="true">
                    <JioIcon active={false} className={styles.eyebrowJio} />
                    <span>{t(($) => $.home.brief.eyebrow)}</span>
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
                        <span className={styles.mastheadMode}>{todaySchedule.dayLabel}</span>
                      )}
                    </div>
                  )}
                </div>
                <div className={styles.gateTrack} aria-hidden="true">
                  <span className={styles.gateFill} />
                  <span className={styles.gateNotches}>
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                  </span>
                </div>
                <div
                  className={styles.heroBand}
                  data-split={todaySchedule || daysLabel ? 'true' : undefined}
                >
                  <div className={styles.heroStatement}>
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
                  {(todaySchedule || daysLabel) && (
                    <div className={styles.telemetryPlaque}>
                      {todaySchedule && (
                        <div
                          className={styles.plaqueBlock}
                          aria-label={t(($) => $.home.brief.scheduleProgress, {
                            completed: todaySchedule.completedTrainingDays,
                            planned: todaySchedule.plannedTrainingDays,
                          })}
                        >
                          <span className={styles.plaqueLabel}>
                            {t(($) => $.home.brief.weekCadence)}
                          </span>
                          <div className={styles.plaqueValueRow}>
                            <span
                              className={styles.plaqueFigure}
                              data-active={
                                todaySchedule.completedTrainingDays > 0 ? 'true' : undefined
                              }
                            >
                              {todaySchedule.completedTrainingDays}
                            </span>
                            <span className={styles.plaqueSlash} aria-hidden="true">
                              /
                            </span>
                            <span className={styles.plaqueDenom}>
                              {todaySchedule.plannedTrainingDays}
                            </span>
                            <span className={styles.plaqueUnit}>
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
                        <div className={styles.plaqueBlock} aria-label={daysLabel}>
                          {briefData.daysSinceLastWorkout !== null &&
                          briefData.daysSinceLastWorkout > 0 ? (
                            <>
                              <span className={styles.plaqueLabel}>
                                {t(($) => $.home.brief.daysSinceLabel)}
                              </span>
                              <div className={styles.plaqueCompactRow}>
                                <span className={styles.plaqueCompactFigure}>
                                  {briefData.daysSinceLastWorkout}
                                </span>
                                <span className={styles.plaqueUnit}>
                                  {t(($) => $.home.brief.daysUnit)}
                                </span>
                              </div>
                            </>
                          ) : (
                            <span
                              className={styles.plaqueStatusBadge}
                              data-tone={
                                briefData.daysSinceLastWorkout === 0 ? 'positive' : 'primary'
                              }
                            >
                              <span className={styles.plaqueStatusBlade} aria-hidden="true" />
                              <span>{daysLabel}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {recoveryItems.length > 0 && (
                  <div className={styles.recoverySection}>
                    <div className={styles.recoveryHeader}>
                      <span className={styles.recoveryHeading}>
                        {t(($) => $.home.brief.recoveryLabel)}
                      </span>
                      <div className={styles.recoverySummary}>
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
                      className={styles.recoveryList}
                      aria-label={t(($) => $.home.brief.recoveryLabel)}
                    >
                      {recoveryItems.map((item) => {
                        const litTicks = Math.max(
                          1,
                          Math.min(10, Math.round(computeRecoveryPercent(item) / 10)),
                        )
                        const hoursText =
                          item.hoursSinceLastTrained == null
                            ? null
                            : item.hoursSinceLastTrained < 1
                              ? t(($) => $.home.brief.lessThanHour)
                              : t(($) => $.home.brief.hoursAgo, {
                                  hours: Math.round(item.hoursSinceLastTrained),
                                })
                        return (
                          <li
                            key={item.muscle}
                            className={styles.recoveryRail}
                            data-status={item.status}
                          >
                            <div className={styles.railHead}>
                              <span className={styles.railTitle}>
                                <span className={styles.recoveryBlade} aria-hidden="true" />
                                <span className={styles.railMuscle}>
                                  {isKnownMuscle(item.muscle)
                                    ? t(($) => $.home.brief.muscles[item.muscle as MuscleCode])
                                    : item.muscle}
                                </span>
                              </span>
                              <span className={styles.railMeta}>
                                <span className={styles.recoveryStatus}>
                                  {t(($) => $.home.brief.statuses[item.status])}
                                </span>
                                {hoursText && <span className={styles.railHours}>{hoursText}</span>}
                              </span>
                            </div>
                            <div className={styles.railGaugeRow}>
                              <div className={styles.recoverySegments} aria-hidden="true">
                                {Array.from({ length: 10 }, (_, tick) => (
                                  <span
                                    key={tick}
                                    className={styles.recoveryTick}
                                    data-lit={tick < litTicks ? 'true' : undefined}
                                  />
                                ))}
                              </div>
                              {item.setsLast7Days > 0 && (
                                <span className={styles.railSets}>
                                  {t(($) => $.home.brief.setsLast7Days, {
                                    count: item.setsLast7Days,
                                  })}
                                </span>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className={styles.stageMeta}>
                  <p className={styles.eyebrow}>
                    <span className={styles.eyebrowBeacon} aria-hidden="true" />
                    <span>{t(($) => $.home.ready.eyebrow)}</span>
                  </p>
                </div>
                <div className={styles.gateTrack} aria-hidden="true">
                  <span className={styles.gateFill} />
                  <span className={styles.gateNotches}>
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                    <span className={styles.gateNotch} />
                  </span>
                </div>
                <div className={styles.heroBand}>
                  <div className={styles.heroStatement}>
                    <h2 id="home-focus-title">{t(($) => $.home.ready.title)}</h2>
                    <p className={styles.focusNote}>{t(($) => $.home.ready.note)}</p>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className={styles.focusFooter}>
            {pendingFocus ? (
              <span className={styles.focusContextSkeleton} aria-hidden="true">
                <Skeleton />
              </span>
            ) : (
              !current &&
              (recommended || (todaySchedule && todaySchedule.nextTrainingPlanName)) && (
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
