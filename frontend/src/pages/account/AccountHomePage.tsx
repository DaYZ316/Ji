import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import {
  announceAiPlanRefresh,
  claimDailyBonus,
  dismissDailyCheckin,
} from '@/shared/account/aiPlan'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { Shell } from '@/shared/layout/Shell'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import {
  announceNutritionUpdated,
  applyWeeklyReport,
  currentTimeZone,
  dismissWeeklyReport,
  fetchLatestWeeklyReport,
  readCachedLatestWeeklyReport,
  saveProfile,
  type Daily,
  type WeeklyMetabolismReport,
} from '@/shared/nutrition/api'
import { CalorieRing } from '@/shared/nutrition/CalorieRing'
import { WeeklyMetabolismReportBanner } from '@/shared/nutrition/WeeklyMetabolismReportBanner'
import {
  ANATOMY_OUTLINE,
  ANATOMY_PARTS,
  ANATOMY_VIEWBOX,
  type AnatomyPart,
  type AnatomyView,
} from '@/shared/training/muscleAnatomyData'
import { useCurrentWorkout, workoutRoute } from '@/shared/training/currentWorkout'
import {
  applyProgression,
  currentScheduleTimeZone,
  dayOfWeekKey,
  dismissProgression,
  fetchLatestProgression,
  type TodaySchedule,
  type WeeklyProgressionView,
} from '@/shared/training/weeklySchedule'
import { WeeklyProgressionCard } from '@/shared/training/WeeklyProgressionCard'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import * as homeData from './homeData'
import type {
  DailyBrief,
  HomeCalendarDay,
  HomePlan,
  MuscleRecovery,
  RecommendedPlan,
  RecoveryStatus,
} from './homeData'
import {
  deriveHomeTodos,
  readSkippedHomeTodos,
  restoreSkippedHomeTodos,
  skipHomeTodo,
  type HomeTodoId,
} from './homeTodos'
import { HomeTodosSection } from './HomeTodosSection'
import styles from './AccountHomePage.module.css'

type Layout = 'desktop' | 'mobile'
type MobileLens = 'month' | 'recovery'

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

/** Cadence stemline sweep: 48ms per day capped at 1200ms so long months stay crisp. */
const BEAT_STEP_MS = 48
const BEAT_SWEEP_MAX_MS = 1200
const ACTIVE_SEGMENTS = 10
const SCRUB_THRESHOLD_PX = 8
const RECOVERY_ORDER: readonly RecoveryStatus[] = ['FATIGUED', 'RECOVERING', 'FRESH']

function isKnownMuscle(code: string): code is MuscleCode {
  return KNOWN_MUSCLES.has(code)
}

function localIsoDate(now = new Date()) {
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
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

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function shouldShowDayLabel(
  day: number,
  daysInMonth: number,
  todayDay: number,
  activeDay: number | null,
  layout: Layout,
): boolean {
  if (day === todayDay || day === activeDay) return true
  if (layout === 'mobile') {
    const milestone = day === 1 || day === 10 || day === 20 || day === daysInMonth
    if (!milestone) return false
    if (Math.abs(day - todayDay) <= 2) return false
    if (activeDay != null && Math.abs(day - activeDay) <= 2) return false
    return true
  }
  const milestone = day === 1 || day === daysInMonth || day % 5 === 0
  if (!milestone) return false
  if (activeDay != null && Math.abs(day - activeDay) <= 1) return false
  if (day !== 1 && day !== daysInMonth && Math.abs(day - todayDay) <= 1) return false
  return true
}

function UpRightIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17 17 7" />
      <path d="M9 7h8v8" />
    </svg>
  )
}

export function AccountHomePage() {
  const { t } = useTranslation('account')
  const navigate = useNavigate()
  const { user } = useCurrentUser()
  const jio = useJio()
  const workout = useCurrentWorkout()
  const brief = homeData.useHomeBrief()
  const plans = homeData.useHomePlans()
  const nutrition = homeData.useHomeNutrition()
  const nutritionProfile = homeData.useHomeNutritionProfile()
  const userProfile = homeData.useHomeUserProfile()
  const month = homeData.currentMonth()
  const calendar = homeData.useHomeCalendar(month)
  const locale = getLocale()
  const layout: Layout = useIsMobile() ? 'mobile' : 'desktop'
  const todayIso = localIsoDate()
  const todayLabel = formatDate(`${todayIso}T12:00:00`, locale, {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  const headingReveal = useReveal<HTMLElement>()
  const alertsReveal = useReveal<HTMLDivElement>()
  const deckReveal = useReveal<HTMLElement>()

  const toast = useToast()
  const { t: progressT } = useTranslation('progress')
  const { t: trainingT } = useTranslation('training')

  const skipScope = `${user?.id ?? 'anon'}:${todayIso}`
  const [skipState, setSkipState] = useState<{ scope: string; ids: HomeTodoId[] }>(() => ({
    scope: skipScope,
    ids: readSkippedHomeTodos(user?.id, todayIso),
  }))
  const skippedTodoIds =
    skipState.scope === skipScope ? skipState.ids : readSkippedHomeTodos(user?.id, todayIso)
  const [sessionCompletedIds, setSessionCompletedIds] = useState<Set<HomeTodoId>>(() => new Set())
  const [todoBusyId, setTodoBusyId] = useState<HomeTodoId | null>(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<ErrorDescription>()
  const [weeklyReport, setWeeklyReport] = useState<WeeklyMetabolismReport | null>(
    () => readCachedLatestWeeklyReport(currentTimeZone()) ?? null,
  )
  const [reportApplying, setReportApplying] = useState(false)
  const [reportDismissing, setReportDismissing] = useState(false)
  const [weeklyProgression, setWeeklyProgression] = useState<WeeklyProgressionView | null>(null)
  const [progressionApplying, setProgressionApplying] = useState(false)
  const [progressionDismissing, setProgressionDismissing] = useState(false)
  const [mobileLens, setMobileLens] = useState<MobileLens>('month')
  const [lensSwitched, setLensSwitched] = useState(false)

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

  function markSessionCompleted(id: HomeTodoId) {
    setSessionCompletedIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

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
      markSessionCompleted('weekly-progression')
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
      markSessionCompleted('weekly-metabolism')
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

  async function handleApplyNutritionGoal() {
    const profile = nutritionProfile.data
    if (!profile || todoBusyId !== null) return
    setTodoBusyId('nutrition-goal')
    setStartError(undefined)
    try {
      await saveProfile(
        {
          operationId: crypto.randomUUID(),
          occurredAt: new Date().toISOString(),
          goal: profile.goal,
          targetCaloriesKcal: profile.recommendation.caloriesKcal,
          targetProteinG: profile.recommendation.proteinG,
          targetCarbsG: profile.recommendation.carbsG,
          targetFatG: profile.recommendation.fatG,
          trainingDayBonusEnabled: true,
          version: profile.version,
        },
        currentTimeZone(),
      )
      markSessionCompleted('nutrition-goal')
      announceNutritionUpdated()
      toast.show({
        id: 'home-nutrition-goal-saved',
        tone: 'success',
        title: t(($) => $.home.todos.toasts.nutritionSaved),
      })
    } catch (reason: unknown) {
      setStartError(describeError(reason))
    } finally {
      setTodoBusyId(null)
    }
  }

  async function handleCalibrateAdaptiveTdee() {
    const profile = nutritionProfile.data
    const recommended = profile?.adaptiveTdee.recommendedTargets
    if (!profile || !recommended || todoBusyId !== null) return
    setTodoBusyId('adaptive-tdee')
    setStartError(undefined)
    try {
      await saveProfile(
        {
          operationId: crypto.randomUUID(),
          occurredAt: new Date().toISOString(),
          goal: profile.adaptiveTdee.goal,
          targetCaloriesKcal: recommended.caloriesKcal,
          targetProteinG: recommended.proteinG,
          targetCarbsG: recommended.carbsG,
          targetFatG: recommended.fatG,
          trainingDayBonusEnabled: profile.trainingDayBonusEnabled,
          version: profile.version,
        },
        currentTimeZone(),
      )
      markSessionCompleted('adaptive-tdee')
      announceNutritionUpdated()
      toast.show({
        id: 'home-tdee-calibrated',
        tone: 'success',
        title: t(($) => $.home.todos.toasts.tdeeCalibrated),
      })
    } catch (reason: unknown) {
      setStartError(describeError(reason))
    } finally {
      setTodoBusyId(null)
    }
  }

  async function handleClaimDailyBonus() {
    if (todoBusyId !== null) return
    setTodoBusyId('daily-checkin')
    setStartError(undefined)
    try {
      const result = await claimDailyBonus()
      announceAiPlanRefresh(result.plan)
      if (user?.id) {
        dismissDailyCheckin(user.id, result.plan.freeDailyResetsAt ?? 'today')
      }
      markSessionCompleted('daily-checkin')
      toast.show({
        id: 'home-daily-checkin-claimed',
        tone: 'success',
        title: result.alreadyClaimed
          ? t(($) => $.home.todos.toasts.dailyAlreadyClaimed)
          : t(($) => $.home.todos.toasts.dailyClaimed, {
              points: formatNumber(result.grantedPoints, locale),
            }),
      })
    } catch (reason: unknown) {
      setStartError(describeError(reason))
    } finally {
      setTodoBusyId(null)
    }
  }

  function handleSkipTodo(id: HomeTodoId) {
    const next = skipHomeTodo(user?.id, todayIso, id)
    setSkipState({ scope: skipScope, ids: next })
  }

  function handleRestoreSkippedTodos() {
    const next = restoreSkippedHomeTodos(user?.id, todayIso)
    setSkipState({ scope: skipScope, ids: next })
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

  async function handleStartRecommended(plan: RecommendedPlan) {
    if (starting) return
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
      const started = await homeData.startPlanWorkout(plan.id, plan.version, {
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

  function handleMobileLensChange(next: MobileLens) {
    setLensSwitched(true)
    setMobileLens(next)
  }

  function handleJumpToRecovery() {
    setLensSwitched(true)
    setMobileLens('recovery')
    requestAnimationFrame(() => {
      document.getElementById('home-rhythm-deck')?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      })
    })
  }

  const displayName = user?.nickname || user?.username
  const current = workout.loaded
    ? workout.data
    : (workout.data ?? brief.data?.activeWorkout ?? undefined)
  const briefData = brief.data
  const pendingFocus = !current && (!workout.loaded || !brief.loaded)
  const todaySchedule = briefData?.todaySchedule ?? null
  const recommended = !current ? (briefData?.recommendedPlan ?? null) : null
  const recoveryItems = useMemo(
    () =>
      briefData
        ? homeData.selectVisibleMuscleRecovery(
            briefData.muscleRecovery,
            briefData.recommendedPlan?.targetMuscles ?? [],
            briefData.muscleRecovery.length,
          )
        : [],
    [briefData],
  )
  const showRecovery = !pendingFocus && !current && recoveryItems.length > 0
  const effectiveLens: MobileLens = showRecovery ? mobileLens : 'month'

  const monthTotals = useMemo(
    () => (calendar.data ? homeData.calendarTotals(calendar.data.days) : undefined),
    [calendar.data],
  )

  const activeSets =
    current && briefData?.activeWorkout && briefData.activeWorkout.id === current.id
      ? {
          completed: briefData.activeWorkout.completedSets ?? 0,
          total: briefData.activeWorkout.totalSets ?? 0,
        }
      : { completed: 0, total: 0 }

  const daysLabel =
    briefData == null
      ? undefined
      : briefData.daysSinceLastWorkout === null
        ? t(($) => $.home.brief.firstWorkout)
        : briefData.daysSinceLastWorkout === 0
          ? t(($) => $.home.brief.trainedToday)
          : t(($) => $.home.brief.daysSince, { count: briefData.daysSinceLastWorkout })

  const formatMuscleName = (code: string) =>
    isKnownMuscle(code) ? t(($) => $.home.brief.muscles[code]) : code

  const nextSchedule =
    todaySchedule?.nextTrainingDayOfWeek && todaySchedule.nextTrainingPlanName
      ? t(($) => $.home.brief.nextSchedule, {
          day: t(($) => $.home.brief.weekdays[dayOfWeekKey(todaySchedule.nextTrainingDayOfWeek!)]),
          name: todaySchedule.nextTrainingPlanName,
        })
      : null

  const todaySection = (
    <TodayStage
      layout={layout}
      pending={pendingFocus}
      current={current ?? undefined}
      briefData={briefData}
      todaySchedule={todaySchedule}
      recommended={recommended}
      activeSets={activeSets}
      daysLabel={daysLabel}
      nextSchedule={nextSchedule}
      formatMuscleName={formatMuscleName}
      noPlans={plans.data?.length === 0}
      aiEnabled={jio.aiEnabled}
      starting={starting}
      onStart={(plan) => void handleStartRecommended(plan)}
      onJumpToRecovery={showRecovery && layout === 'mobile' ? handleJumpToRecovery : undefined}
    />
  )

  const nutritionSection = <NutritionPanel layout={layout} resource={nutrition} />

  const skippedSet = useMemo(() => new Set(skippedTodoIds), [skippedTodoIds])
  const todos = useMemo(
    () =>
      deriveHomeTodos({
        nutritionProfile: nutritionProfile.data,
        userProfile: userProfile.data,
        nutrition: nutrition.data,
        nutritionLoaded: nutrition.loaded,
        plans: plans.data,
        plansLoaded: plans.loaded,
        brief: briefData,
        briefLoaded: brief.loaded,
        weeklyReport,
        weeklyProgression,
        aiPlan: jio.plan,
        aiEnabled: jio.aiEnabled,
        skippedIds: skippedSet,
        sessionCompletedIds,
      }),
    [
      nutritionProfile.data,
      userProfile.data,
      nutrition.data,
      nutrition.loaded,
      plans.data,
      plans.loaded,
      briefData,
      brief.loaded,
      weeklyReport,
      weeklyProgression,
      jio.plan,
      jio.aiEnabled,
      skippedSet,
      sessionCompletedIds,
    ],
  )
  const todosLoading =
    !nutrition.loaded && !plans.loaded && !brief.loaded && !nutritionProfile.loaded

  const todosSection = (
    <HomeTodosSection
      layout={layout}
      loading={todosLoading}
      pending={todos.pending}
      completed={todos.completed}
      skippedCount={todos.skippedCount}
      busyId={todoBusyId}
      reportApplying={reportApplying}
      reportDismissing={reportDismissing}
      progressionApplying={progressionApplying}
      progressionDismissing={progressionDismissing}
      onApplyNutritionGoal={() => void handleApplyNutritionGoal()}
      onApplyWeeklyReport={() => {
        if (weeklyReport) void handleApplyWeeklyReport(weeklyReport)
      }}
      onDismissWeeklyReport={() => {
        if (weeklyReport) void handleDismissWeeklyReport(weeklyReport)
      }}
      onApplyWeeklyProgression={() => {
        if (weeklyProgression) void handleApplyWeeklyProgression(weeklyProgression)
      }}
      onDismissWeeklyProgression={() => {
        if (weeklyProgression) void handleDismissWeeklyProgression(weeklyProgression)
      }}
      onCalibrateAdaptiveTdee={() => void handleCalibrateAdaptiveTdee()}
      onClaimDailyBonus={() => void handleClaimDailyBonus()}
      onSkipTodo={handleSkipTodo}
      onRestoreSkipped={handleRestoreSkippedTodos}
    />
  )

  const monthSection = (
    <MonthCadence
      layout={layout}
      month={month}
      todayIso={todayIso}
      locale={locale}
      calendar={calendar}
      totals={monthTotals}
      immediate={layout === 'mobile' && lensSwitched}
    />
  )

  const recoverySection = showRecovery ? (
    <RecoveryPanel
      layout={layout}
      items={recoveryItems}
      targets={recommended?.targetMuscles ?? []}
      formatMuscleName={formatMuscleName}
      immediate={layout === 'mobile' && lensSwitched}
    />
  ) : null

  const plansSection =
    !plans.loaded || (plans.data?.length ?? 0) > 0 ? (
      <PlanLanes layout={layout} loaded={plans.loaded} plans={plans.data?.slice(0, 3) ?? []} />
    ) : null

  return (
    <Shell wide>
      <div className={styles.page} data-layout={layout}>
        <header ref={headingReveal} className={styles.heading}>
          {layout === 'desktop' ? (
            <>
              <div className={styles.headingText}>
                <p className={styles.date}>{todayLabel}</p>
                <h1>
                  {displayName
                    ? t(($) => $.home.greeting, { name: displayName })
                    : t(($) => $.home.title)}
                </h1>
              </div>
              <DesktopHeaderPulse loaded={calendar.loaded} totals={monthTotals} locale={locale} />
            </>
          ) : (
            <>
              <div className={styles.mobileTopRow}>
                <p className={styles.date}>{todayLabel}</p>
                <MobileMastheadPulse
                  schedule={todaySchedule}
                  calendarLoaded={calendar.loaded}
                  totals={monthTotals}
                  locale={locale}
                />
              </div>
              <h1>
                {displayName
                  ? t(($) => $.home.greeting, { name: displayName })
                  : t(($) => $.home.title)}
              </h1>
            </>
          )}
        </header>

        <div ref={alertsReveal} className={styles.alerts}>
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

        {layout === 'desktop' ? (
          <div className={styles.desktopDeck}>
            <div className={styles.heroSplit}>
              {todaySection}
              {nutritionSection}
            </div>
            <div className={styles.desktopBand}>{todosSection}</div>
            <div className={styles.desktopBand}>{monthSection}</div>
            {recoverySection && <div className={styles.desktopBand}>{recoverySection}</div>}
            {plansSection}
          </div>
        ) : (
          <div className={styles.mobileFlow}>
            {todaySection}
            {nutritionSection}
            {todosSection}
            {plansSection}
            <section
              ref={deckReveal}
              id="home-rhythm-deck"
              className={styles.mobileDeck}
              aria-label={t(($) => $.home.mobileTabs.label)}
            >
              {showRecovery && (
                <div className={styles.mobileLensBar}>
                  <SegmentedControl
                    variant="option"
                    label={t(($) => $.home.mobileTabs.label)}
                    value={effectiveLens}
                    onChange={(next) => handleMobileLensChange(next as MobileLens)}
                    options={[
                      { value: 'month', label: t(($) => $.home.mobileTabs.month) },
                      { value: 'recovery', label: t(($) => $.home.mobileTabs.recovery) },
                    ]}
                  />
                </div>
              )}
              <div key={effectiveLens} className={styles.mobileLensPanel}>
                {effectiveLens === 'recovery' && recoverySection ? recoverySection : monthSection}
              </div>
            </section>
          </div>
        )}
      </div>
    </Shell>
  )
}

/* ------------------------------------------------------------------ */
/* Header telemetry strips                                             */
/* ------------------------------------------------------------------ */

function DesktopHeaderPulse({
  loaded,
  totals,
  locale,
}: {
  loaded: boolean
  totals?: { days: number; records: number; sets: number }
  locale: Locale
}) {
  const { t } = useTranslation('account')
  return (
    <dl className={styles.headerPulse} aria-label={t(($) => $.home.month.trailLabel)}>
      <div className={styles.pulseCell}>
        <dt>{t(($) => $.home.month.recordDays)}</dt>
        <dd>
          {totals ? (
            <>
              <span className={styles.figure}>{formatNumber(totals.days, locale)}</span>
              <span className={styles.unit}>{t(($) => $.home.month.daysUnit)}</span>
            </>
          ) : loaded ? (
            <span className={styles.missing}>—</span>
          ) : (
            <span className={styles.pulseSkeleton} aria-hidden="true">
              <Skeleton />
            </span>
          )}
        </dd>
      </div>
      <div className={styles.pulseCell}>
        <dt>{t(($) => $.home.month.sets)}</dt>
        <dd>
          {totals ? (
            <>
              <span className={styles.figure}>{formatNumber(totals.sets, locale)}</span>
              <span className={styles.unit}>{t(($) => $.home.month.setsUnit)}</span>
            </>
          ) : loaded ? (
            <span className={styles.missing}>—</span>
          ) : (
            <span className={styles.pulseSkeleton} aria-hidden="true">
              <Skeleton />
            </span>
          )}
        </dd>
      </div>
    </dl>
  )
}

function MobileMastheadPulse({
  schedule,
  calendarLoaded,
  totals,
  locale,
}: {
  schedule: TodaySchedule | null
  calendarLoaded: boolean
  totals?: { days: number; records: number; sets: number }
  locale: Locale
}) {
  const { t } = useTranslation('account')
  if (schedule) {
    const planned = Math.max(0, schedule.plannedTrainingDays)
    return (
      <div
        className={styles.mastheadPulse}
        aria-label={t(($) => $.home.brief.scheduleProgress, {
          completed: schedule.completedTrainingDays,
          planned: schedule.plannedTrainingDays,
        })}
      >
        <span className={styles.mastheadValue} aria-hidden="true">
          <span
            className={styles.mastheadFigure}
            data-accent={schedule.completedTrainingDays > 0 ? 'true' : undefined}
          >
            {schedule.completedTrainingDays}
          </span>
          <span className={styles.denom}>/{schedule.plannedTrainingDays}</span>
          <span className={styles.unit}>{t(($) => $.home.brief.sessionsUnit)}</span>
        </span>
        {planned > 0 && (
          <Segments total={Math.min(7, planned)} lit={schedule.completedTrainingDays} compact />
        )}
      </div>
    )
  }

  return (
    <div className={styles.mastheadPulse}>
      {totals ? (
        <span className={styles.mastheadValue}>
          <span className={styles.mastheadFigure}>{formatNumber(totals.days, locale)}</span>
          <span className={styles.unit}>{t(($) => $.home.month.daysUnit)}</span>
        </span>
      ) : calendarLoaded ? (
        <span className={styles.missing}>—</span>
      ) : (
        <span className={styles.pulseSkeleton} aria-hidden="true">
          <Skeleton />
        </span>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shared stat primitives                                              */
/* ------------------------------------------------------------------ */

type StatProps = {
  label: string
  ariaLabel?: string
  wide?: boolean
  children: ReactNode
}

function Stat({ label, ariaLabel, wide, children }: StatProps) {
  return (
    <div className={styles.stat} data-wide={wide ? 'true' : undefined} aria-label={ariaLabel}>
      <span className={styles.statLabel}>{label}</span>
      {children}
    </div>
  )
}

function Segments({
  total,
  lit,
  compact = false,
}: {
  total: number
  lit: number
  compact?: boolean
}) {
  return (
    <span
      className={styles.segments}
      data-compact={compact ? 'true' : undefined}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={styles.segment} data-lit={index < lit ? 'true' : undefined} />
      ))}
    </span>
  )
}

function WeekStat({ schedule, accent }: { schedule: TodaySchedule; accent: boolean }) {
  const { t } = useTranslation('account')
  const planned = Math.max(0, schedule.plannedTrainingDays)
  return (
    <Stat
      label={t(($) => $.home.brief.weekCadence)}
      ariaLabel={t(($) => $.home.brief.scheduleProgress, {
        completed: schedule.completedTrainingDays,
        planned: schedule.plannedTrainingDays,
      })}
    >
      <span className={styles.statValue} aria-hidden="true">
        <span
          className={styles.figure}
          data-accent={accent && schedule.completedTrainingDays > 0 ? 'true' : undefined}
        >
          {schedule.completedTrainingDays}
        </span>
        <span className={styles.denom}>/ {schedule.plannedTrainingDays}</span>
        <span className={styles.unit}>{t(($) => $.home.brief.sessionsUnit)}</span>
      </span>
      {planned > 0 && (
        <Segments total={Math.min(7, planned)} lit={schedule.completedTrainingDays} />
      )}
    </Stat>
  )
}

/* ------------------------------------------------------------------ */
/* Today stage (open ground, zero card box)                            */
/* ------------------------------------------------------------------ */

function TodayStage({
  layout,
  pending,
  current,
  briefData,
  todaySchedule,
  recommended,
  activeSets,
  daysLabel,
  nextSchedule,
  formatMuscleName,
  noPlans,
  aiEnabled,
  starting,
  onStart,
  onJumpToRecovery,
}: {
  layout: Layout
  pending: boolean
  current?: { id: string; name: string; status: string }
  briefData?: DailyBrief
  todaySchedule: TodaySchedule | null
  recommended: RecommendedPlan | null
  activeSets: { completed: number; total: number }
  daysLabel?: string
  nextSchedule: string | null
  formatMuscleName: (code: string) => string
  noPlans: boolean
  aiEnabled: boolean
  starting: boolean
  onStart: (plan: RecommendedPlan) => void
  onJumpToRecovery?: () => void
}) {
  const { t } = useTranslation('account')
  const reveal = useReveal<HTMLElement>()
  const state = pending ? 'loading' : current ? 'active' : briefData ? 'brief' : 'ready'

  let eyebrow: ReactNode
  let title = ''
  let note = ''
  let noteLang: string | undefined
  let scheduleSummary: string | null = null
  const stats: ReactNode[] = []
  const targetMuscles = recommended?.targetMuscles ?? []

  if (!pending) {
    if (current) {
      eyebrow = (
        <>
          <span className={styles.liveBadge}>{t(($) => $.home.brief.liveTag)}</span>
          <span>
            {current.status === 'PAUSED'
              ? t(($) => $.home.current.paused)
              : t(($) => $.home.current.inProgress)}
          </span>
        </>
      )
      title = current.name
      note = briefData?.briefText || t(($) => $.home.current.resumeNote)
      noteLang = briefData?.briefText ? 'zh-CN' : undefined
      scheduleSummary = todaySchedule?.scheduleName ?? null
      if (activeSets.total > 0) {
        const lit = Math.min(
          ACTIVE_SEGMENTS,
          Math.max(
            activeSets.completed > 0 ? 1 : 0,
            Math.round((activeSets.completed / activeSets.total) * ACTIVE_SEGMENTS),
          ),
        )
        stats.push(
          <Stat
            key="sets"
            label={t(($) => $.home.brief.activeSetsLabel)}
            ariaLabel={t(($) => $.home.brief.activeSetsProgress, {
              completed: activeSets.completed,
              total: activeSets.total,
            })}
          >
            <span className={styles.statValue} aria-hidden="true">
              <span className={styles.figure} data-accent="true">
                {activeSets.completed}
              </span>
              <span className={styles.denom}>/ {activeSets.total}</span>
              <span className={styles.unit}>{t(($) => $.home.brief.setsUnit)}</span>
            </span>
            <Segments total={ACTIVE_SEGMENTS} lit={lit} />
          </Stat>,
        )
      }
      if (layout === 'desktop' && todaySchedule) {
        stats.push(<WeekStat key="week" schedule={todaySchedule} accent={false} />)
      }
    } else if (briefData) {
      eyebrow = (
        <>
          <JioIcon active={false} className={styles.eyebrowJio} />
          <span>{t(($) => $.home.brief.eyebrow)}</span>
        </>
      )
      title = recommended
        ? t(($) => $.home.brief.recommendedTitle, { name: recommended.name })
        : todaySchedule?.dayType === 'REST'
          ? t(($) => $.home.brief.restTitle)
          : todaySchedule?.completedToday
            ? t(($) => $.home.brief.scheduledDoneTitle)
            : t(($) => $.home.ready.title)
      note = briefData.briefText
      noteLang = 'zh-CN'
      const scheduleParts = [todaySchedule?.scheduleName, todaySchedule?.dayLabel].filter(
        (value): value is string => Boolean(value),
      )
      scheduleSummary =
        scheduleParts.length > 0
          ? (layout === 'mobile' ? scheduleParts.slice(0, 1) : scheduleParts).join(' · ')
          : null

      if (layout === 'desktop') {
        if (todaySchedule) stats.push(<WeekStat key="week" schedule={todaySchedule} accent />)
        if (daysLabel) {
          const days = briefData.daysSinceLastWorkout
          stats.push(
            days !== null && days > 0 ? (
              <Stat key="days" label={t(($) => $.home.brief.daysSinceLabel)} ariaLabel={daysLabel}>
                <span className={styles.statValue} aria-hidden="true">
                  <span className={styles.figure}>{days}</span>
                  <span className={styles.unit}>{t(($) => $.home.brief.daysUnit)}</span>
                </span>
              </Stat>
            ) : (
              <Stat key="days" label={t(($) => $.home.brief.statusLabel)}>
                <span className={styles.statText} data-tone={days === 0 ? 'positive' : undefined}>
                  {daysLabel}
                </span>
              </Stat>
            ),
          )
        }
        if (targetMuscles.length > 0) {
          const summary = targetMuscles.map(formatMuscleName).join(' · ')
          stats.push(
            <Stat key="targets" label={t(($) => $.home.brief.targetMusclesLabel)} wide>
              <span className={styles.statText} title={summary}>
                {summary}
              </span>
            </Stat>,
          )
        } else if (!recommended && nextSchedule) {
          stats.push(
            <Stat key="next" label={t(($) => $.home.brief.nextScheduleLabel)} wide>
              <span className={styles.statText}>{nextSchedule}</span>
            </Stat>,
          )
        }
      } else {
        if (daysLabel) {
          const days = briefData.daysSinceLastWorkout
          stats.push(
            days !== null && days > 0 ? (
              <Stat key="days" label={t(($) => $.home.brief.daysSinceLabel)} ariaLabel={daysLabel}>
                <span className={styles.statValue} aria-hidden="true">
                  <span className={styles.figure}>{days}</span>
                  <span className={styles.unit}>{t(($) => $.home.brief.daysUnit)}</span>
                </span>
              </Stat>
            ) : (
              <Stat key="days" label={t(($) => $.home.brief.statusLabel)}>
                <span className={styles.statText} data-tone={days === 0 ? 'positive' : undefined}>
                  {daysLabel}
                </span>
              </Stat>
            ),
          )
        }
        if (recommended) {
          stats.push(
            <Stat key="exercises" label={t(($) => $.home.plans.title)}>
              <span className={styles.statText}>
                {t(($) => $.home.brief.planExercises, { count: recommended.exerciseCount })}
              </span>
            </Stat>,
          )
        } else if (nextSchedule) {
          stats.push(
            <Stat key="next" label={t(($) => $.home.brief.nextScheduleLabel)}>
              <span className={styles.statText}>{nextSchedule}</span>
            </Stat>,
          )
        }
      }
    } else {
      eyebrow = <span>{t(($) => $.home.ready.eyebrow)}</span>
      title = t(($) => $.home.ready.title)
      note = t(($) => $.home.ready.note)
    }
  }

  const context =
    layout === 'desktop'
      ? current
        ? null
        : recommended
          ? t(($) => $.home.brief.planExercises, { count: recommended.exerciseCount })
          : nextSchedule
      : null

  const ctaSize = layout === 'desktop' ? 'lg' : 'md'
  let action: ReactNode
  if (!pending) {
    if (current) {
      action = (
        <ButtonLink
          className={styles.primaryAction}
          size={ctaSize}
          width="auto"
          to={workoutRoute(current.id)}
        >
          <ArrowButtonContent direction="right" label={t(($) => $.home.current.resume)} />
        </ButtonLink>
      )
    } else if (recommended) {
      action = (
        <>
          <LoadingButton
            type="button"
            className={styles.primaryAction}
            size={ctaSize}
            width="auto"
            busy={starting}
            busyLabel={t(($) => $.home.brief.starting)}
            disabled={starting}
            title={t(($) => $.home.brief.directStart, { name: recommended.name })}
            onClick={() => onStart(recommended)}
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
        </>
      )
    } else if (todaySchedule) {
      action = (
        <ButtonLink
          className={styles.primaryAction}
          size={ctaSize}
          width="auto"
          to="/training#schedule"
        >
          <ArrowButtonContent direction="right" label={t(($) => $.home.brief.viewSchedule)} />
        </ButtonLink>
      )
    } else if (noPlans) {
      action = (
        <>
          <ButtonLink
            className={styles.primaryAction}
            size={ctaSize}
            width="auto"
            to="/training/plans/new"
          >
            <ArrowButtonContent direction="right" label={t(($) => $.home.plans.create)} />
          </ButtonLink>
          {aiEnabled && (
            <TextButtonLink to="/training/plans/ai">
              {t(($) => $.home.brief.askJio)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
          )}
        </>
      )
    } else {
      action = (
        <ButtonLink className={styles.primaryAction} size={ctaSize} width="auto" to="/training">
          <ArrowButtonContent direction="right" label={t(($) => $.home.ready.start)} />
        </ButtonLink>
      )
    }
  }

  return (
    <section
      ref={reveal}
      className={styles.today}
      data-state={state}
      aria-labelledby="home-focus-title"
      aria-busy={pending || undefined}
    >
      {pending ? (
        <>
          <h2 id="home-focus-title" className={styles.srOnly}>
            {t(($) => $.home.current.checking)}
          </h2>
          <span className={styles.srOnly} role="status">
            {t(($) => $.home.current.checking)}
          </span>
          <div className={styles.todayBody} aria-hidden="true">
            <span className={styles.eyebrowSkeleton}>
              <Skeleton />
            </span>
            <span className={styles.heroTitleSkeleton}>
              <Skeleton />
            </span>
            <span className={styles.noteSkeleton}>
              <Skeleton />
              <Skeleton />
            </span>
            <div className={styles.stats} data-count={layout === 'desktop' ? '3' : '2'}>
              {(layout === 'desktop' ? [0, 1, 2] : [0, 1]).map((cell) => (
                <div key={cell} className={styles.stat}>
                  <span className={styles.statLabelSkeleton}>
                    <Skeleton />
                  </span>
                  <span className={styles.statFigureSkeleton}>
                    <Skeleton />
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.todayActions} data-layout={layout} aria-hidden="true">
            <span className={styles.actionSkeleton}>
              <Skeleton shape="rectangle" />
            </span>
          </div>
        </>
      ) : (
        <>
          <div className={styles.todayBody}>
            <div className={styles.todayMeta}>
              <p className={styles.eyebrow}>{eyebrow}</p>
              {scheduleSummary && <span className={styles.scheduleMeta}>{scheduleSummary}</span>}
            </div>
            <h2 id="home-focus-title" className={styles.todayTitle}>
              {title}
            </h2>
            {note && (
              <p className={styles.todayNote} lang={noteLang}>
                {note}
              </p>
            )}
            {stats.length > 0 && (
              <div className={styles.stats} data-count={stats.length}>
                {stats}
              </div>
            )}
            {layout === 'mobile' && !current && targetMuscles.length > 0 && (
              <div
                className={styles.muscleStrip}
                aria-label={t(($) => $.home.brief.targetMusclesLabel)}
              >
                {targetMuscles.map((code) =>
                  onJumpToRecovery ? (
                    <button
                      key={code}
                      type="button"
                      className={styles.muscleChip}
                      onClick={onJumpToRecovery}
                    >
                      {formatMuscleName(code)}
                    </button>
                  ) : (
                    <span key={code} className={styles.muscleChip}>
                      {formatMuscleName(code)}
                    </span>
                  ),
                )}
              </div>
            )}
          </div>
          <div className={styles.todayActions} data-layout={layout}>
            <div className={styles.actionGroup}>{action}</div>
            {context && <p className={styles.actionContext}>{context}</p>}
          </div>
        </>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Nutrition (open ground, zero card box; whole-band tap on mobile)    */
/* ------------------------------------------------------------------ */

function NutritionPanel({
  layout,
  resource,
}: {
  layout: Layout
  resource: { data?: Daily; loaded: boolean; error?: ErrorDescription }
}) {
  const { t } = useTranslation('account')
  const reveal = useReveal<HTMLElement>()
  const data = resource.data
  const weight =
    data?.weightEntry?.weightKg != null
      ? t(($) => $.home.nutrition.todayWeight, { value: data.weightEntry.weightKg.toFixed(1) })
      : data?.latestTrendWeightKg != null
        ? t(($) => $.home.nutrition.trendWeight, { value: data.latestTrendWeightKg.toFixed(1) })
        : null

  return (
    <section
      ref={reveal}
      className={styles.nutrition}
      data-layout={layout}
      aria-labelledby="home-nutrition-title"
      aria-busy={!resource.loaded}
    >
      <div className={styles.sectionHeading}>
        <h2 id="home-nutrition-title">{t(($) => $.home.nutrition.title)}</h2>
        <TextButtonLink to="/nutrition" className={styles.nutritionLink}>
          {t(($) => $.home.nutrition.action)}
          <ArrowIcon direction="up-right" />
        </TextButtonLink>
      </div>
      <div className={styles.nutritionBody}>
        {data ? (
          <CalorieRing
            variant="compact"
            consumed={data.consumed}
            target={data.effectiveTargets}
            bonus={data.bonus}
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
        ) : resource.loaded ? (
          resource.error ? null : (
            <p className={styles.empty}>{t(($) => $.home.nutrition.empty)}</p>
          )
        ) : (
          <>
            <div className={styles.nutritionSkeleton} aria-hidden="true">
              <span className={styles.nutritionRingSkeleton}>
                <Skeleton shape="circle" />
              </span>
              <span className={styles.nutritionBarsSkeleton}>
                {[0, 1, 2].map((row) => (
                  <span key={row} className={styles.nutritionBarSkeleton}>
                    <Skeleton />
                    <Skeleton />
                  </span>
                ))}
              </span>
            </div>
            <span className={styles.srOnly} role="status">
              {t(($) => $.home.nutrition.loading)}
            </span>
          </>
        )}
      </div>
      {weight && <p className={styles.nutritionWeight}>{weight}</p>}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Recovery (front/back anatomy diagram + hover/tap progress tooltip)   */
/* ------------------------------------------------------------------ */

const ANATOMY_VIEWS: readonly AnatomyView[] = ['front', 'back']
const RECOVERY_TIP_GAP = 14
const RECOVERY_TIP_EDGE = 12

type RecoveryAnchor = {
  muscle: string
  anchorEl: Element
}

function resolvePartRecovery(
  part: AnatomyPart,
  itemByMuscle: ReadonlyMap<string, MuscleRecovery>,
): MuscleRecovery | undefined {
  if (!part.muscle) return undefined
  const direct = itemByMuscle.get(part.muscle)
  if (direct) return direct
  if (part.slug === 'gluteal') return itemByMuscle.get('ABDUCTORS')
  return undefined
}

function RecoveryPanel({
  layout,
  items,
  targets,
  formatMuscleName,
  immediate = false,
}: {
  layout: Layout
  items: MuscleRecovery[]
  targets: string[]
  formatMuscleName: (code: string) => string
  immediate?: boolean
}) {
  const { t } = useTranslation('account')
  const reveal = useReveal<HTMLElement>()
  const baseId = useId().replace(/[^\w-]/g, '')
  const tooltipId = `home-recovery-tip-${baseId}`
  const tipRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<HTMLSpanElement>(null)

  const [hovered, setHovered] = useState<RecoveryAnchor | null>(null)
  const [pinned, setPinned] = useState<RecoveryAnchor | null>(null)
  const [lastMuscle, setLastMuscle] = useState<string | null>(null)

  const targetSet = useMemo(() => new Set(targets), [targets])

  const itemByMuscle = useMemo(
    () => new Map(items.map((item) => [item.muscle, item] as const)),
    [items],
  )

  const extraItems = useMemo(() => {
    const mappedMuscles = new Set<string>()
    for (const view of ANATOMY_VIEWS) {
      for (const part of ANATOMY_PARTS[view]) {
        const matched = resolvePartRecovery(part, itemByMuscle)
        if (matched) mappedMuscles.add(matched.muscle)
      }
    }
    return items.filter((item) => !mappedMuscles.has(item.muscle))
  }, [itemByMuscle, items])

  const effectiveHovered = hovered && itemByMuscle.has(hovered.muscle) ? hovered : null
  const effectivePinned = pinned && itemByMuscle.has(pinned.muscle) ? pinned : null
  const activeTarget = effectiveHovered ?? effectivePinned
  const activeMuscle = activeTarget?.muscle ?? null
  const tooltipOpen = activeTarget !== null

  const tooltipMuscle =
    activeMuscle ?? (lastMuscle && itemByMuscle.has(lastMuscle) ? lastMuscle : null)
  const tooltipItem = tooltipMuscle ? (itemByMuscle.get(tooltipMuscle) ?? null) : null
  const tooltipPercent = tooltipItem ? computeRecoveryPercent(tooltipItem) : 0

  function formatItemDetail(item: MuscleRecovery): string {
    const hours =
      item.hoursSinceLastTrained == null
        ? null
        : item.hoursSinceLastTrained < 1
          ? t(($) => $.home.brief.lessThanHour)
          : t(($) => $.home.brief.hoursAgo, { hours: Math.round(item.hoursSinceLastTrained) })
    return [
      t(($) => $.home.brief.statuses[item.status]),
      hours,
      item.setsLast7Days > 0
        ? t(($) => $.home.brief.setsLast7Days, { count: item.setsLast7Days })
        : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  function formatItemAriaLabel(item: MuscleRecovery): string {
    return [
      formatMuscleName(item.muscle),
      targetSet.has(item.muscle) ? t(($) => $.home.brief.targetBadge) : null,
      t(($) => $.home.brief.recoveryPercent, { percent: computeRecoveryPercent(item) }),
      formatItemDetail(item),
    ]
      .filter(Boolean)
      .join(' · ')
  }

  function resolveSvgAnchor(event: ReactPointerEvent<SVGGElement>): Element {
    return event.target instanceof SVGPathElement ? event.target : event.currentTarget
  }

  function togglePin(muscle: string, anchorEl: Element) {
    setLastMuscle(muscle)
    setPinned((current) => (current?.muscle === muscle ? null : { muscle, anchorEl }))
  }

  function handleTriggerKeyDown(event: KeyboardEvent<Element>, muscle: string, anchorEl: Element) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      togglePin(muscle, anchorEl)
    } else if (event.key === 'Escape') {
      setHovered(null)
      setPinned(null)
    }
  }

  useEffect(() => {
    if (!effectivePinned) return
    const handlePointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target
      if (
        target instanceof Element &&
        (target.closest('[data-recovery-trigger="true"]') || tipRef.current?.contains(target))
      ) {
        return
      }
      setPinned(null)
    }
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHovered(null)
        setPinned(null)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [effectivePinned])

  useLayoutEffect(() => {
    const fill = fillRef.current
    if (fill) {
      fill.style.setProperty('--recovery', `${tooltipPercent}%`)
    }
    if (!tooltipOpen || !activeTarget) return
    const tip = tipRef.current
    const anchor = activeTarget.anchorEl
    if (!tip || !anchor.isConnected) return

    const updatePosition = () => {
      if (!anchor.isConnected) {
        setHovered(null)
        setPinned(null)
        return
      }
      const anchorRect = anchor.getBoundingClientRect()
      if (anchorRect.width === 0 && anchorRect.height === 0) return
      const vw = window.innerWidth
      const vh = window.innerHeight
      if (
        anchorRect.bottom < 0 ||
        anchorRect.top > vh ||
        anchorRect.right < 0 ||
        anchorRect.left > vw
      ) {
        setHovered(null)
        setPinned(null)
        return
      }
      const tipW = tip.offsetWidth
      const tipH = tip.offsetHeight
      if (tipW <= 0 || tipH <= 0) return

      const anchorCenterX = anchorRect.left + anchorRect.width / 2
      const anchorCenterY = anchorRect.top + anchorRect.height / 2
      const spaceAbove = anchorRect.top - RECOVERY_TIP_EDGE
      const spaceBelow = vh - RECOVERY_TIP_EDGE - anchorRect.bottom
      const side =
        spaceAbove >= tipH + RECOVERY_TIP_GAP || spaceAbove >= spaceBelow ? 'top' : 'bottom'

      const rawTop =
        side === 'top'
          ? anchorRect.top - RECOVERY_TIP_GAP - tipH
          : anchorRect.bottom + RECOVERY_TIP_GAP
      const top = Math.max(RECOVERY_TIP_EDGE, Math.min(vh - RECOVERY_TIP_EDGE - tipH, rawTop))
      const left = Math.max(
        RECOVERY_TIP_EDGE,
        Math.min(vw - RECOVERY_TIP_EDGE - tipW, anchorCenterX - tipW / 2),
      )
      const arrowX = Math.max(20, Math.min(tipW - 20, anchorCenterX - left))
      const originX = anchorCenterX - left
      const originY = anchorCenterY - top

      tip.dataset.side = side
      tip.style.setProperty('--tip-left', `${Math.round(left)}px`)
      tip.style.setProperty('--tip-top', `${Math.round(top)}px`)
      tip.style.setProperty('--tip-arrow-x', `${Math.round(arrowX)}px`)
      tip.style.setProperty('--tip-origin-x', `${Math.round(originX)}px`)
      tip.style.setProperty('--tip-origin-y', `${Math.round(originY)}px`)
    }

    updatePosition()
    window.addEventListener('scroll', updatePosition, { capture: true, passive: true })
    window.addEventListener('resize', updatePosition)
    return () => {
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [tooltipOpen, activeTarget, tooltipPercent])

  return (
    <section
      ref={immediate ? undefined : reveal}
      className={styles.recovery}
      data-layout={layout}
      aria-labelledby="home-recovery-title"
    >
      <h2
        id="home-recovery-title"
        className={layout === 'mobile' ? styles.srOnly : styles.recoveryTitle}
      >
        {t(($) => $.home.brief.recoveryLabel)}
      </h2>

      <div className={styles.recoveryStage}>
        <div
          className={styles.recoveryBodyStage}
          role="group"
          aria-label={t(($) => $.home.brief.bodyAriaLabel)}
          data-has-active={activeMuscle !== null || undefined}
        >
          {ANATOMY_VIEWS.map((view) => {
            const viewLabel =
              view === 'front' ? t(($) => $.home.brief.frontView) : t(($) => $.home.brief.backView)
            return (
              <figure key={view} className={styles.recoveryFigure}>
                <svg
                  className={styles.recoveryBodySvg}
                  viewBox={ANATOMY_VIEWBOX[view]}
                  aria-label={`${t(($) => $.home.brief.recoveryLabel)} · ${viewLabel}`}
                >
                  <path
                    className={styles.recoveryBodyOutline}
                    d={ANATOMY_OUTLINE[view]}
                    vectorEffect="non-scaling-stroke"
                  />
                  {ANATOMY_PARTS[view].map((part) => {
                    if (!part.muscle) {
                      return (
                        <g
                          key={part.slug}
                          className={styles.recoveryBodyStructural}
                          aria-hidden="true"
                        >
                          {part.paths.map((d, index) => (
                            <path key={index} d={d} />
                          ))}
                        </g>
                      )
                    }

                    const item = resolvePartRecovery(part, itemByMuscle)
                    if (!item) {
                      return (
                        <g
                          key={part.slug}
                          className={styles.recoveryMuscle}
                          data-status="NONE"
                          aria-hidden="true"
                        >
                          {part.paths.map((d, index) => (
                            <path key={index} d={d} />
                          ))}
                        </g>
                      )
                    }

                    const isActive = activeMuscle === item.muscle
                    const isDimmed = activeMuscle !== null && !isActive
                    const isPinned = effectivePinned?.muscle === item.muscle
                    const isTarget = targetSet.has(item.muscle)

                    return (
                      <g
                        key={part.slug}
                        className={styles.recoveryMuscle}
                        role="button"
                        tabIndex={0}
                        aria-label={formatItemAriaLabel(item)}
                        aria-pressed={isPinned}
                        aria-describedby={isActive ? tooltipId : undefined}
                        data-recovery-trigger="true"
                        data-status={item.status}
                        data-interactive="true"
                        data-target={isTarget || undefined}
                        data-active={isActive || undefined}
                        data-dimmed={isDimmed || undefined}
                        onPointerEnter={(event) => {
                          if (event.pointerType !== 'mouse') return
                          setLastMuscle(item.muscle)
                          setHovered({ muscle: item.muscle, anchorEl: resolveSvgAnchor(event) })
                        }}
                        onPointerOver={(event) => {
                          if (event.pointerType !== 'mouse') return
                          const anchor = resolveSvgAnchor(event)
                          setLastMuscle(item.muscle)
                          setHovered((current) =>
                            current?.muscle === item.muscle && current.anchorEl === anchor
                              ? current
                              : { muscle: item.muscle, anchorEl: anchor },
                          )
                        }}
                        onPointerLeave={(event) => {
                          if (event.pointerType !== 'mouse') return
                          setHovered((current) =>
                            current?.muscle === item.muscle ? null : current,
                          )
                        }}
                        onFocus={(event) => {
                          if (!event.currentTarget.matches(':focus-visible')) return
                          const anchor =
                            event.currentTarget.querySelector('path') ?? event.currentTarget
                          setLastMuscle(item.muscle)
                          setHovered({ muscle: item.muscle, anchorEl: anchor })
                        }}
                        onBlur={() => {
                          setHovered((current) =>
                            current?.muscle === item.muscle ? null : current,
                          )
                        }}
                        onClick={(event) => {
                          const anchor =
                            event.target instanceof SVGPathElement
                              ? event.target
                              : (event.currentTarget.querySelector('path') ?? event.currentTarget)
                          togglePin(item.muscle, anchor)
                        }}
                        onKeyDown={(event) => {
                          const anchor =
                            event.currentTarget.querySelector('path') ?? event.currentTarget
                          handleTriggerKeyDown(event, item.muscle, anchor)
                        }}
                      >
                        {part.paths.map((d, index) => (
                          <path key={index} d={d} />
                        ))}
                      </g>
                    )
                  })}
                </svg>
                <figcaption className={styles.recoveryViewLabel}>{viewLabel}</figcaption>
              </figure>
            )
          })}
        </div>

        {extraItems.length > 0 && (
          <ul
            className={styles.recoveryExtraList}
            aria-label={t(($) => $.home.brief.recoveryLabel)}
          >
            {extraItems.map((item) => {
              const isActive = activeMuscle === item.muscle
              const isPinned = effectivePinned?.muscle === item.muscle
              const isTarget = targetSet.has(item.muscle)
              return (
                <li key={item.muscle}>
                  <button
                    type="button"
                    className={styles.recoveryExtraChip}
                    data-recovery-trigger="true"
                    data-status={item.status}
                    data-active={isActive || undefined}
                    aria-pressed={isPinned}
                    aria-describedby={isActive ? tooltipId : undefined}
                    aria-label={formatItemAriaLabel(item)}
                    onPointerEnter={(event) => {
                      if (event.pointerType !== 'mouse') return
                      setLastMuscle(item.muscle)
                      setHovered({ muscle: item.muscle, anchorEl: event.currentTarget })
                    }}
                    onPointerLeave={(event) => {
                      if (event.pointerType !== 'mouse') return
                      setHovered((current) => (current?.muscle === item.muscle ? null : current))
                    }}
                    onFocus={(event) => {
                      if (!event.currentTarget.matches(':focus-visible')) return
                      setLastMuscle(item.muscle)
                      setHovered({ muscle: item.muscle, anchorEl: event.currentTarget })
                    }}
                    onBlur={() => {
                      setHovered((current) => (current?.muscle === item.muscle ? null : current))
                    }}
                    onClick={(event) => togglePin(item.muscle, event.currentTarget)}
                    onKeyDown={(event) =>
                      handleTriggerKeyDown(event, item.muscle, event.currentTarget)
                    }
                  >
                    <span
                      className={styles.recoveryLegendSwatch}
                      data-status={item.status}
                      aria-hidden="true"
                    />
                    <span>{formatMuscleName(item.muscle)}</span>
                    {isTarget && (
                      <span className={styles.recoveryExtraTarget}>
                        {t(($) => $.home.brief.targetBadge)}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <div className={styles.recoveryFooter}>
          <ul className={styles.recoveryLegend} aria-hidden="true">
            {RECOVERY_ORDER.map((status) => (
              <li key={status} className={styles.recoveryLegendItem}>
                <span className={styles.recoveryLegendSwatch} data-status={status} />
                <span>{t(($) => $.home.brief.statuses[status])}</span>
              </li>
            ))}
            <li className={styles.recoveryLegendItem}>
              <span className={styles.recoveryLegendSwatch} data-status="NONE" />
              <span>{t(($) => $.home.brief.untrainedLabel)}</span>
            </li>
          </ul>
          <p className={styles.recoveryHint}>
            {layout === 'mobile'
              ? t(($) => $.home.brief.tapHint)
              : t(($) => $.home.brief.hoverHint)}
          </p>
        </div>
      </div>

      {typeof document !== 'undefined' &&
        tooltipItem &&
        createPortal(
          <div
            ref={tipRef}
            id={tooltipId}
            role="tooltip"
            className={styles.recoveryTooltip}
            data-status={tooltipItem.status}
            data-open={tooltipOpen ? 'true' : 'false'}
            data-side="top"
            aria-hidden={!tooltipOpen || undefined}
          >
            <div className={styles.recoveryTipHead}>
              <span className={styles.recoveryTipTitle}>
                <span>{formatMuscleName(tooltipItem.muscle)}</span>
                {targetSet.has(tooltipItem.muscle) && (
                  <span className={styles.recoveryTipBadge}>
                    {t(($) => $.home.brief.targetBadge)}
                  </span>
                )}
              </span>
              <span className={styles.recoveryTipPercent}>{tooltipPercent}%</span>
            </div>
            <div className={styles.recoveryTipTrack} aria-hidden="true">
              <span ref={fillRef} className={styles.recoveryTipFill} />
            </div>
            <p className={styles.recoveryTipDetail}>{formatItemDetail(tooltipItem)}</p>
            <svg
              className={styles.recoveryTipArrow}
              width="20"
              height="10"
              viewBox="0 0 80 80"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                transform="rotate(-90 40 40)"
                d="M80,0c0,0-5.631,14.445-25.715,27.213C29.946,42.688,12.79,33.997,3.752,30.417c-3.956-1.567-4.265,1.021-2.966,3.814C16.45,67.934,80,79.614,80,79.614l0,0V0z"
              />
            </svg>
          </div>,
          document.body,
        )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Month cadence — Touch-scrubbable Cadence Stemline & Horizon Sweep   */
/* ------------------------------------------------------------------ */

function MonthCadence({
  layout,
  month,
  todayIso,
  locale,
  calendar,
  totals,
  immediate = false,
}: {
  layout: Layout
  month: string
  todayIso: string
  locale: Locale
  calendar: { data?: { days: HomeCalendarDay[] }; loaded: boolean }
  totals?: { days: number; records: number; sets: number }
  immediate?: boolean
}) {
  const { t } = useTranslation('account')
  const sectionRef = useRef<HTMLElement | null>(null)
  const trailRef = useRef<HTMLDivElement>(null)
  const scrubRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    scrubbing: boolean
  } | null>(null)
  const suppressClickRef = useRef(false)

  const { ref: revealRef, revealed: observedReveal } = useRevealState<HTMLElement>({
    reveal: !immediate,
  })
  const revealed = immediate || observedReveal
  const setSectionRef = useCallback(
    (node: HTMLElement | null) => {
      sectionRef.current = node
      return immediate ? undefined : revealRef(node)
    },
    [immediate, revealRef],
  )

  const [hoveredDay, setHoveredDay] = useState<number | null>(null)
  const [lockedDay, setLockedDay] = useState<number | null>(null)

  const daysInMonth = homeData.monthLength(month)
  const todayDay = todayIso.startsWith(month) ? Number(todayIso.slice(8, 10)) : daysInMonth
  const monthLabel = formatDate(homeData.monthStart(month), locale, { month: 'long' })

  const dayMap = useMemo(() => {
    const map = new Map<string, HomeCalendarDay>()
    for (const day of calendar.data?.days ?? []) map.set(day.date, day)
    return map
  }, [calendar.data])
  const maxSets = useMemo(
    () => Math.max(1, ...(calendar.data?.days ?? []).map((day) => day.completedSets)),
    [calendar.data],
  )
  const sweepStep = Math.min(BEAT_STEP_MS, BEAT_SWEEP_MAX_MS / Math.max(1, todayDay))
  const activeDay = hoveredDay ?? lockedDay

  useEffect(() => {
    if (lockedDay === null) return
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && sectionRef.current?.contains(event.target)) return
      setLockedDay(null)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [lockedDay])

  useLayoutEffect(() => {
    const trail = trailRef.current
    if (!trail) return
    trail.style.setProperty('--sweep-end', `${((todayDay - 0.5) / daysInMonth) * 100}%`)
    trail.style.setProperty('--sweep-duration', `${Math.round(sweepStep * todayDay)}ms`)
    if (activeDay != null) {
      trail.style.setProperty('--scrub-x', `${((activeDay - 0.5) / daysInMonth) * 100}%`)
    } else {
      trail.style.removeProperty('--scrub-x')
    }
    for (const node of trail.querySelectorAll<HTMLElement>('[data-day]')) {
      const day = Number(node.dataset.day)
      const record = dayMap.get(`${month}-${String(day).padStart(2, '0')}`)
      const ratio = record ? Math.min(1, record.completedSets / maxSets) : 0
      const stemHeight = record ? Math.round(16 + ratio * 32) : 0
      node.style.setProperty('--beat-height', `${stemHeight}px`)
      node.style.setProperty(
        '--beat-delay',
        `${Math.round((Math.min(day, todayDay) - 0.5) * sweepStep)}ms`,
      )
    }
  }, [dayMap, maxSets, month, daysInMonth, todayDay, activeDay, sweepStep, calendar.data, layout])

  function dayFromClientX(clientX: number): number {
    const trail = trailRef.current
    if (!trail) return todayDay
    const rect = trail.getBoundingClientRect()
    if (rect.width <= 0) return todayDay
    const ratio = Math.min(0.9999, Math.max(0, (clientX - rect.left) / rect.width))
    return Math.min(daysInMonth, Math.max(1, Math.floor(ratio * daysInMonth) + 1))
  }

  function handleTrailPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' || !calendar.data) return
    suppressClickRef.current = false
    scrubRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrubbing: false,
    }
  }

  function handleTrailPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const state = scrubRef.current
    if (!state || state.pointerId !== event.pointerId || event.pointerType === 'mouse') return
    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (!state.scrubbing) {
      if (Math.abs(dx) <= SCRUB_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy)) return
      state.scrubbing = true
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Ignore if pointer capture is unavailable on synthetic events.
      }
    }
    setLockedDay(dayFromClientX(event.clientX))
  }

  function finishTrailScrub(event: ReactPointerEvent<HTMLDivElement>) {
    const state = scrubRef.current
    if (!state || state.pointerId !== event.pointerId) return
    if (state.scrubbing) {
      suppressClickRef.current = true
      setTimeout(() => {
        suppressClickRef.current = false
      }, 0)
    }
    scrubRef.current = null
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId)
      } catch {
        // Ignore release errors on cancelled pointers.
      }
    }
  }

  function moveTo(day: number) {
    const target = Math.min(daysInMonth, Math.max(1, day))
    setLockedDay(target)
    trailRef.current?.querySelector<HTMLElement>(`[data-day="${target}"]`)?.focus()
  }

  function handleKeyDown(day: number, event: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: day - 1,
      ArrowRight: day + 1,
      Home: 1,
      End: daysInMonth,
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setLockedDay(null)
      setHoveredDay(null)
      return
    }
    const target = moves[event.key]
    if (target === undefined) return
    event.preventDefault()
    moveTo(target)
  }

  const activeIso = activeDay != null ? `${month}-${String(activeDay).padStart(2, '0')}` : undefined
  const activeRecord = activeIso ? dayMap.get(activeIso) : undefined
  const activeDate = activeIso
    ? formatDate(`${activeIso}T12:00:00`, locale, { month: 'numeric', day: 'numeric' })
    : ''
  const readout =
    activeDay != null
      ? activeRecord
        ? t(($) => $.home.month.daySummary, {
            date: activeDate,
            records: activeRecord.recordCount,
            sets: activeRecord.completedSets,
          })
        : t(($) => $.home.month.dayRest, { date: activeDate })
      : totals && totals.records > 0
        ? t(($) => $.home.month.peakSets, { count: maxSets })
        : t(($) => $.home.month.empty)

  const stats = (
    <dl className={styles.monthStats}>
      <MonthStat
        label={t(($) => $.home.month.recordDays)}
        value={totals?.days}
        unit={t(($) => $.home.month.daysUnit)}
        loading={!calendar.loaded}
        locale={locale}
        active={revealed}
        delay={0}
      />
      <MonthStat
        label={t(($) => $.home.month.records)}
        value={totals?.records}
        unit={t(($) => $.home.month.recordsUnit)}
        loading={!calendar.loaded}
        locale={locale}
        active={revealed}
        delay={120}
      />
      <MonthStat
        label={t(($) => $.home.month.sets)}
        value={totals?.sets}
        unit={t(($) => $.home.month.setsUnit)}
        loading={!calendar.loaded}
        locale={locale}
        active={revealed}
        delay={240}
      />
    </dl>
  )

  return (
    <section
      ref={setSectionRef}
      className={styles.month}
      data-layout={layout}
      data-revealed={revealed ? 'true' : undefined}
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

      <div className={styles.monthSubbar}>
        {calendar.data ? (
          <div className={styles.readoutGroup}>
            <p
              className={styles.readout}
              data-recorded={activeRecord ? 'true' : undefined}
              aria-live="polite"
            >
              {readout}
            </p>
            {layout === 'mobile' && activeDay == null && (
              <p className={styles.scrubHint}>{t(($) => $.home.month.scrubHint)}</p>
            )}
          </div>
        ) : calendar.loaded ? (
          <span />
        ) : (
          <span className={styles.readoutSkeleton} aria-hidden="true">
            <Skeleton />
          </span>
        )}
        {stats}
      </div>

      <div className={styles.beatStage}>
        {calendar.data ? (
          <div
            ref={trailRef}
            className={styles.trail}
            role="group"
            aria-label={t(($) => $.home.month.trailLabel)}
            onPointerDown={handleTrailPointerDown}
            onPointerMove={handleTrailPointerMove}
            onPointerUp={finishTrailScrub}
            onPointerCancel={finishTrailScrub}
            onPointerLeave={() => setHoveredDay(null)}
          >
            <span className={styles.sweep} aria-hidden="true" />
            {activeDay != null && <span className={styles.scrubGuide} aria-hidden="true" />}
            {Array.from({ length: daysInMonth }, (_, index) => {
              const day = index + 1
              const iso = `${month}-${String(day).padStart(2, '0')}`
              const record = dayMap.get(iso)
              const showLabel = shouldShowDayLabel(day, daysInMonth, todayDay, activeDay, layout)
              const fullDate = formatDate(`${iso}T12:00:00`, locale, {
                month: 'short',
                day: 'numeric',
              })
              return (
                <button
                  key={iso}
                  type="button"
                  className={styles.beat}
                  data-day={day}
                  data-label={showLabel ? 'true' : undefined}
                  data-recorded={record ? 'true' : undefined}
                  data-today={iso === todayIso ? 'true' : undefined}
                  data-future={day > todayDay ? 'true' : undefined}
                  data-active={activeDay === day ? 'true' : undefined}
                  tabIndex={(activeDay ?? todayDay) === day ? 0 : -1}
                  aria-label={
                    record
                      ? t(($) => $.home.month.dayAriaRecorded, {
                          date: fullDate,
                          records: record.recordCount,
                          sets: record.completedSets,
                        })
                      : t(($) => $.home.month.dayAriaRest, { date: fullDate })
                  }
                  aria-pressed={lockedDay === day}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') setHoveredDay(day)
                  }}
                  onFocus={() => setHoveredDay(day)}
                  onBlur={() => setHoveredDay((value) => (value === day ? null : value))}
                  onClick={() => {
                    if (suppressClickRef.current) {
                      suppressClickRef.current = false
                      return
                    }
                    setLockedDay((value) => (value === day ? null : day))
                  }}
                  onKeyDown={(event) => handleKeyDown(day, event)}
                >
                  <span className={styles.beatStemWrap} aria-hidden="true">
                    <span className={styles.beatStem} />
                  </span>
                  <span className={styles.beatAnchor} aria-hidden="true" />
                  <span className={styles.beatDay} aria-hidden="true">
                    {day}
                  </span>
                </button>
              )
            })}
          </div>
        ) : calendar.loaded ? null : (
          <>
            <div className={styles.trail} aria-hidden="true">
              {Array.from({ length: daysInMonth }, (_, index) => (
                <span key={index} className={styles.beatSkeleton}>
                  <Skeleton shape="rectangle" />
                </span>
              ))}
            </div>
            <span className={styles.srOnly} role="status">
              {t(($) => $.home.month.loading)}
            </span>
          </>
        )}
      </div>
    </section>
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
    <div className={styles.monthStat}>
      <dt>{label}</dt>
      <dd>
        {value === undefined ? (
          loading ? (
            <span className={styles.statFigureSkeleton} aria-hidden="true">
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

/* ------------------------------------------------------------------ */
/* Plans — Open-ground Starting-Lane Expanding Runway (no card box)    */
/* ------------------------------------------------------------------ */

function PlanLanes({
  layout,
  loaded,
  plans,
}: {
  layout: Layout
  loaded: boolean
  plans: HomePlan[]
}) {
  const { t } = useTranslation('account')
  const reveal = useReveal<HTMLElement>()
  return (
    <section
      ref={reveal}
      className={styles.plans}
      data-layout={layout}
      aria-labelledby="home-plans-title"
      aria-busy={!loaded}
    >
      <div className={styles.sectionHeading}>
        <h2 id="home-plans-title">{t(($) => $.home.plans.title)}</h2>
        <TextButtonLink to="/training">
          {t(($) => $.home.plans.all)}
          <ArrowIcon direction="up-right" />
        </TextButtonLink>
      </div>
      {loaded ? (
        <div className={styles.planRunway}>
          {layout === 'desktop' && <div className={styles.planRuler} aria-hidden="true" />}
          <ol className={styles.planGrid} data-count={plans.length}>
            {plans.map((plan, index) => {
              const segTotal = Math.max(1, Math.min(8, plan.exerciseCount))
              return (
                <li key={plan.id} className={styles.planItem}>
                  <Link
                    className={styles.planLane}
                    to={`/training/plans/${encodeURIComponent(plan.id)}/read`}
                  >
                    <span className={styles.planIndex} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    {layout === 'desktop' && (
                      <span className={styles.planMeta}>
                        {t(($) => $.home.plans.exercises, { count: plan.exerciseCount })}
                      </span>
                    )}
                    <span className={styles.planArrow} aria-hidden="true">
                      <UpRightIcon />
                    </span>

                    <span className={styles.planMain}>
                      <span className={styles.planName}>{plan.name}</span>
                      {layout === 'mobile' && (
                        <span className={styles.planMeta}>
                          {t(($) => $.home.plans.exercises, { count: plan.exerciseCount })}
                        </span>
                      )}
                      <span className={styles.planSegments} aria-hidden="true">
                        {Array.from({ length: segTotal }, (_, segIdx) => (
                          <span key={segIdx} className={styles.planSegment} />
                        ))}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>
      ) : (
        <>
          <div className={styles.planRunway} aria-hidden="true">
            {layout === 'desktop' && <div className={styles.planRuler} />}
            <div className={styles.planGrid}>
              {[0, 1, 2].map((cell) => (
                <div key={cell} className={styles.planItem}>
                  <div className={styles.planSkeleton}>
                    <span className={styles.planIndexSkeleton}>
                      <Skeleton />
                    </span>
                    <span className={styles.planMetaSkeleton}>
                      <Skeleton />
                    </span>
                    <div className={styles.planMain}>
                      <span className={styles.planNameSkeleton}>
                        <Skeleton />
                      </span>
                      <span className={styles.planSegmentsSkeleton}>
                        <Skeleton />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <span className={styles.srOnly} role="status">
            {t(($) => $.home.plans.loading)}
          </span>
        </>
      )}
    </section>
  )
}
