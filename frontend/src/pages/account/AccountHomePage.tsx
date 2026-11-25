import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { useJio } from '@/shared/jio/context'
import { Shell } from '@/shared/layout/Shell'
import {
  applyWeeklyReport,
  currentTimeZone,
  dismissWeeklyReport,
  fetchLatestWeeklyReport,
  type Daily,
  type WeeklyMetabolismReport,
} from '@/shared/nutrition/api'
import { announceNutritionUpdated } from '@/shared/nutrition/api'
import { WeeklyMetabolismReportBanner } from '@/shared/nutrition/WeeklyMetabolismReportBanner'
import { useToast } from '@/shared/ui/toast/toastContext'
import { CalorieRing } from '@/shared/nutrition/CalorieRing'
import { useCurrentWorkout, workoutRoute } from '@/shared/training/currentWorkout'
import {
  applyProgression,
  currentScheduleTimeZone,
  dismissProgression,
  fetchLatestProgression,
  type WeeklyProgressionView,
} from '@/shared/training/weeklySchedule'
import { WeeklyProgressionCard } from '@/shared/training/WeeklyProgressionCard'
import { Avatar } from '@/shared/ui/Avatar'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import * as homeData from './homeData'
import type { DailyBrief, MuscleRecovery, RecommendedPlan } from './homeData'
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
  const headingReveal = useReveal<HTMLElement>()
  const dashboardReveal = useReveal<HTMLDivElement>()
  const plansReveal = useReveal<HTMLElement>()
  const nutritionReveal = useReveal<HTMLElement>()
  const toast = useToast()
  const { t: progressT } = useTranslation('progress')
  const { t: trainingT } = useTranslation('training')
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<ErrorDescription>()
  const [weeklyReport, setWeeklyReport] = useState<WeeklyMetabolismReport | null>(null)
  const [reportApplying, setReportApplying] = useState(false)
  const [reportDismissing, setReportDismissing] = useState(false)
  const [weeklyProgression, setWeeklyProgression] = useState<WeeklyProgressionView | null>(null)
  const [progressionApplying, setProgressionApplying] = useState(false)
  const [progressionDismissing, setProgressionDismissing] = useState(false)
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
  const recoveryItems: MuscleRecovery[] =
    briefData &&
    typeof (homeData as Partial<typeof homeData>).selectVisibleMuscleRecovery === 'function'
      ? homeData.selectVisibleMuscleRecovery(
          briefData.muscleRecovery,
          briefData.recommendedPlan?.targetMuscles ?? [],
        )
      : []

  const totals = calendar.data ? homeData.calendarTotals(calendar.data.days) : undefined
  const recordedDays = calendar.data
    ? new Set(calendar.data.days.map((day) => day.date))
    : undefined
  const pendingFocus = !workout.loaded && !brief.loaded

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

  const daysLabel =
    briefData == null
      ? undefined
      : briefData.daysSinceLastWorkout === null
        ? t(($) => $.home.brief.firstWorkout)
        : briefData.daysSinceLastWorkout === 0
          ? t(($) => $.home.brief.trainedToday)
          : t(($) => $.home.brief.daysSince, { count: briefData.daysSinceLastWorkout })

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
      <div ref={dashboardReveal} className={styles.dashboard}>
        <section
          className={styles.focus}
          data-state={current ? 'active' : briefData ? 'brief' : 'ready'}
          aria-labelledby="home-focus-title"
          aria-busy={pendingFocus}
        >
          <div className={styles.focusCopy}>
            {pendingFocus ? (
              <h2 id="home-focus-title">{t(($) => $.home.current.checking)}</h2>
            ) : current ? (
              <>
                <p className={styles.eyebrow}>
                  {current.status === 'PAUSED'
                    ? t(($) => $.home.current.paused)
                    : t(($) => $.home.current.inProgress)}
                </p>
                <h2 id="home-focus-title">{current.name}</h2>
                <p className={styles.focusNote} lang={briefData?.briefText ? 'zh-CN' : undefined}>
                  {briefData?.briefText || t(($) => $.home.current.resumeNote)}
                </p>
              </>
            ) : briefData ? (
              <>
                <div className={styles.briefMeta}>
                  <p className={styles.eyebrow} data-brief="true">
                    {t(($) => $.home.brief.eyebrow)}
                  </p>
                  {daysLabel && <span className={styles.daysBadge}>{daysLabel}</span>}
                  {todaySchedule && (
                    <span className={styles.daysBadge}>
                      {t(($) => $.home.brief.scheduleProgress, {
                        completed: todaySchedule.completedTrainingDays,
                        planned: todaySchedule.plannedTrainingDays,
                      })}
                    </span>
                  )}
                </div>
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
                {recoveryItems.length > 0 && (
                  <ul
                    className={styles.recoveryList}
                    aria-label={t(($) => $.home.brief.recoveryLabel)}
                  >
                    {recoveryItems.map((item) => (
                      <li
                        key={item.muscle}
                        className={styles.recoveryBadge}
                        data-status={item.status}
                      >
                        <span className={styles.recoveryDot} aria-hidden="true" />
                        <span>
                          {isKnownMuscle(item.muscle)
                            ? t(($) => $.home.brief.muscles[item.muscle as MuscleCode])
                            : item.muscle}
                        </span>
                        <span className={styles.recoveryStatus}>
                          {t(($) => $.home.brief.statuses[item.status])}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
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
            {pendingFocus ? (
              <span className={styles.focusSkeleton} aria-hidden="true">
                <Skeleton shape="rectangle" />
              </span>
            ) : current ? (
              <ButtonLink className={styles.focusButton} width="auto" to={workoutRoute(current.id)}>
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
                <ArrowButtonContent direction="right" label={t(($) => $.home.brief.viewSchedule)} />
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
              {Array.from({ length: homeData.monthLength(month) }, (_, index) => {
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
          <div className={styles.nutritionSkeleton} aria-hidden="true">
            <Skeleton />
            <Skeleton />
          </div>
        )}
      </section>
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
            <ButtonLink className={styles.emptyAction} width="auto" to="/training/plans/new">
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
