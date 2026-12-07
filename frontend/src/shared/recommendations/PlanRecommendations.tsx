import {
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  announceAiPlanRefresh,
  claimDailyBonus,
  dismissDailyCheckin,
} from '@/shared/account/aiPlan'
import { describeError } from '@/shared/api/client'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { useJio } from '@/shared/jio/context'
import {
  announceNutritionUpdated,
  applyWeeklyReport,
  dismissWeeklyReport,
  saveProfile,
} from '@/shared/nutrition/api'
import { applyProgression, dismissProgression } from '@/shared/training/weeklySchedule'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButton, TextButtonLink } from '@/shared/ui/TextButton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import {
  derivePlanRecommendations,
  readSkippedRecommendations,
  restoreSkippedRecommendations,
  skipRecommendation,
  type MissingProfileField,
  type PlanRecommendationId,
  type PlanRecommendationItem,
} from './deriveRecommendations'
import { usePlanRecommendationsData } from './recommendationsData'
import styles from './PlanRecommendations.module.css'

function signedDelta(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : String(rounded)
}

function HeadingPlanIcon() {
  return (
    <svg
      className={styles.headingIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4.5" y="4.5" width="13.5" height="15.5" rx="3" />
      <path d="M8.5 10h5.5M8.5 14h4" />
      <path
        className={styles.headingIconAccent}
        d="M19 4.5 19.9 6.6 22 7.5 19.9 8.4 19 10.5 18.1 8.4 16 7.5 18.1 6.6Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  )
}

function AllSettledIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="10.5" />
      <path className={styles.settledCheck} d="m11.5 16.3 3 3 6.2-6.5" />
    </svg>
  )
}

function DoneCheckIcon() {
  return (
    <svg className={styles.doneIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="6.75" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="m6.1 9.2 1.9 1.9 4-4.2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={styles.chevron}
      data-open={open ? 'true' : undefined}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m4.5 6.25 3.5 3.5 3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function isWithinOverlay(
  rootNode: HTMLDivElement | null,
  panelNode: HTMLElement | null,
  target: EventTarget | null,
) {
  if (!(target instanceof Node)) return false
  if (rootNode?.contains(target) || panelNode?.contains(target)) return true
  if (target instanceof Element) {
    return Boolean(target.closest('[data-scrollbar-overlay], [data-radix-popper-content-wrapper]'))
  }
  return false
}

export function PlanRecommendations() {
  const { user } = useCurrentUser()
  const { t } = useTranslation('common')
  const jio = useJio()
  const toast = useToast()
  const locale = getLocale()
  const completedListId = useId()

  const [open, setOpen] = useState(false)
  if (jio.open && open) setOpen(false)

  const [completedOpen, setCompletedOpen] = useState(false)
  const [busyId, setBusyId] = useState<PlanRecommendationId | null>(null)
  const [reportApplying, setReportApplying] = useState(false)
  const [reportDismissing, setReportDismissing] = useState(false)
  const [progressionApplying, setProgressionApplying] = useState(false)
  const [progressionDismissing, setProgressionDismissing] = useState(false)
  const [sessionCompletedIds, setSessionCompletedIds] = useState<Set<PlanRecommendationId>>(
    () => new Set(),
  )
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)

  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const focusFirstOnOpenRef = useRef(false)

  const setRootNode = useCallback((node: HTMLDivElement | null) => {
    root.current = node
    setPortalHost(node?.closest('header') ?? null)
  }, [])

  const enabled = Boolean(user && user.onboardingStep === 'COMPLETED')
  const data = usePlanRecommendationsData(enabled, open)

  const skipScope = `${user?.id ?? 'anon'}:${data.today}`
  const [skipState, setSkipState] = useState<{ scope: string; ids: PlanRecommendationId[] }>(
    () => ({
      scope: skipScope,
      ids: readSkippedRecommendations(user?.id, data.today),
    }),
  )
  const skippedIds =
    skipState.scope === skipScope ? skipState.ids : readSkippedRecommendations(user?.id, data.today)

  const skippedSet = useMemo(() => new Set(skippedIds), [skippedIds])

  const recommendations = useMemo(
    () =>
      enabled
        ? derivePlanRecommendations({
            nutritionProfile: data.nutritionProfile,
            userProfile: data.userProfile,
            nutrition: data.dailyNutrition,
            nutritionLoaded: data.dailyLoaded,
            plans: data.plans,
            plansLoaded: data.plansLoaded,
            brief: data.brief,
            briefLoaded: data.briefLoaded,
            weeklyReport: data.weeklyReport,
            weeklyProgression: data.weeklyProgression,
            aiPlan: jio.plan,
            aiEnabled: jio.aiEnabled,
            skippedIds: skippedSet,
            sessionCompletedIds,
          })
        : { pending: [], completed: [], skippedCount: 0 },
    [
      enabled,
      data.nutritionProfile,
      data.userProfile,
      data.dailyNutrition,
      data.dailyLoaded,
      data.plans,
      data.plansLoaded,
      data.brief,
      data.briefLoaded,
      data.weeklyReport,
      data.weeklyProgression,
      jio.plan,
      jio.aiEnabled,
      skippedSet,
      sessionCompletedIds,
    ],
  )

  const openPanel = useCallback((focusFirst = false) => {
    focusFirstOnOpenRef.current = focusFirst
    setOpen(true)
  }, [])

  const closePanel = useCallback(() => {
    focusFirstOnOpenRef.current = false
    setOpen(false)
  }, [])

  // Anchor the dropdown origin directly to the trigger button center.
  useLayoutEffect(() => {
    if (!open || !portalHost) return
    const rootNode = root.current
    const button = trigger.current
    const tray = panel.current
    if (!button || !tray) return

    const syncOrigin = () => {
      const width = tray.offsetWidth
      if (!width) return
      const buttonRect = button.getBoundingClientRect()
      const offsetParent = tray.offsetParent
      const trayLeft =
        offsetParent instanceof HTMLElement
          ? offsetParent.getBoundingClientRect().left + offsetParent.clientLeft + tray.offsetLeft
          : tray.offsetLeft
      const originX = Math.max(
        24,
        Math.min(buttonRect.left + buttonRect.width / 2 - trayLeft, width - 24),
      )
      tray.style.setProperty('--plan-origin-x', `${originX}px`)
    }

    syncOrigin()
    const observer = new ResizeObserver(syncOrigin)
    observer.observe(button)
    observer.observe(tray)
    const onRootTransitionEnd = (event: TransitionEvent) => {
      if (event.target === rootNode && event.propertyName === 'translate') syncOrigin()
    }
    rootNode?.addEventListener('transitionend', onRootTransitionEnd)
    window.addEventListener('resize', syncOrigin)
    return () => {
      observer.disconnect()
      rootNode?.removeEventListener('transitionend', onRootTransitionEnd)
      window.removeEventListener('resize', syncOrigin)
    }
  }, [open, portalHost])

  useEffect(() => {
    if (!open || !focusFirstOnOpenRef.current || data.loading) return
    const first = panel.current?.querySelector<HTMLElement>('[data-rec-focus]')
    if (first) {
      focusFirstOnOpenRef.current = false
      first.focus({ preventScroll: true })
    }
  }, [open, data.loading, recommendations.pending.length])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!isWithinOverlay(root.current, panel.current, event.target)) closePanel()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      closePanel()
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, closePanel])

  const handleRootBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!open) return
    if (!isWithinOverlay(event.currentTarget, panel.current, event.relatedTarget)) closePanel()
  }

  const handlePanelKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-rec-focus]')]
    if (!items.length) return
    event.preventDefault()
    const index = items.findIndex((item) => item === document.activeElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : index === -1
            ? event.key === 'ArrowDown'
              ? 0
              : items.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus({ preventScroll: false })
  }

  function markSessionCompleted(id: PlanRecommendationId) {
    setSessionCompletedIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  async function handleApplyNutritionGoal() {
    const profile = data.nutritionProfile
    if (!profile || busyId !== null) return
    setBusyId('nutrition-goal')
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
        data.timeZone,
      )
      markSessionCompleted('nutrition-goal')
      announceNutritionUpdated()
      toast.show({
        id: 'plan-rec-nutrition-saved',
        tone: 'success',
        title: t(($) => $.recommendations.toasts.nutritionSaved),
      })
    } catch (reason: unknown) {
      toast.showError({ id: 'plan-recommendations', error: describeError(reason) })
    } finally {
      setBusyId(null)
    }
  }

  async function handleApplyWeeklyReport() {
    const report = data.weeklyReport
    if (!report || reportApplying || reportDismissing) return
    setReportApplying(true)
    try {
      const updated = await applyWeeklyReport(report.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: report.version,
      })
      data.setWeeklyReport(updated)
      markSessionCompleted('weekly-metabolism')
      announceNutritionUpdated()
      toast.show({
        id: 'plan-rec-weekly-report',
        tone: 'success',
        title: t(($) => $.recommendations.toasts.weeklyReportApplied),
      })
    } catch (reason: unknown) {
      toast.showError({ id: 'plan-recommendations', error: describeError(reason) })
    } finally {
      setReportApplying(false)
    }
  }

  async function handleDismissWeeklyReport() {
    const report = data.weeklyReport
    if (!report || reportApplying || reportDismissing) return
    setReportDismissing(true)
    try {
      const updated = await dismissWeeklyReport(report.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: report.version,
      })
      data.setWeeklyReport(updated)
    } catch (reason: unknown) {
      toast.showError({ id: 'plan-recommendations', error: describeError(reason) })
    } finally {
      setReportDismissing(false)
    }
  }

  async function handleApplyWeeklyProgression() {
    const progression = data.weeklyProgression
    if (!progression || progressionApplying || progressionDismissing) return
    setProgressionApplying(true)
    try {
      const updated = await applyProgression(progression.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: progression.version,
      })
      data.setWeeklyProgression(updated)
      markSessionCompleted('weekly-progression')
      window.dispatchEvent(new Event('ji:plans-updated'))
      toast.show({
        id: 'plan-rec-weekly-progression',
        tone: 'success',
        title: t(($) => $.recommendations.toasts.weeklyProgressionApplied),
      })
    } catch (reason: unknown) {
      toast.showError({ id: 'plan-recommendations', error: describeError(reason) })
    } finally {
      setProgressionApplying(false)
    }
  }

  async function handleDismissWeeklyProgression() {
    const progression = data.weeklyProgression
    if (!progression || progressionApplying || progressionDismissing) return
    setProgressionDismissing(true)
    try {
      const updated = await dismissProgression(progression.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: progression.version,
      })
      data.setWeeklyProgression(updated)
    } catch (reason: unknown) {
      toast.showError({ id: 'plan-recommendations', error: describeError(reason) })
    } finally {
      setProgressionDismissing(false)
    }
  }

  async function handleCalibrateAdaptiveTdee() {
    const profile = data.nutritionProfile
    const recommended = profile?.adaptiveTdee.recommendedTargets
    if (!profile || !recommended || busyId !== null) return
    setBusyId('adaptive-tdee')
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
        data.timeZone,
      )
      markSessionCompleted('adaptive-tdee')
      announceNutritionUpdated()
      toast.show({
        id: 'plan-rec-tdee-calibrated',
        tone: 'success',
        title: t(($) => $.recommendations.toasts.tdeeCalibrated),
      })
    } catch (reason: unknown) {
      toast.showError({ id: 'plan-recommendations', error: describeError(reason) })
    } finally {
      setBusyId(null)
    }
  }

  async function handleClaimDailyBonus() {
    if (busyId !== null) return
    setBusyId('daily-checkin')
    try {
      const result = await claimDailyBonus()
      announceAiPlanRefresh(result.plan)
      if (user?.id) {
        dismissDailyCheckin(user.id, result.plan.freeDailyResetsAt ?? 'today')
      }
      markSessionCompleted('daily-checkin')
      toast.show({
        id: 'plan-rec-daily-claimed',
        tone: 'success',
        title: result.alreadyClaimed
          ? t(($) => $.recommendations.toasts.dailyAlreadyClaimed)
          : t(($) => $.recommendations.toasts.dailyClaimed, {
              points: formatNumber(result.grantedPoints, locale),
            }),
      })
    } catch (reason: unknown) {
      toast.showError({ id: 'plan-recommendations', error: describeError(reason) })
    } finally {
      setBusyId(null)
    }
  }

  function handleSkip(id: PlanRecommendationId) {
    const next = skipRecommendation(user?.id, data.today, id)
    setSkipState({ scope: skipScope, ids: next })
  }

  function handleRestoreSkipped() {
    const next = restoreSkippedRecommendations(user?.id, data.today)
    setSkipState({ scope: skipScope, ids: next })
  }

  if (!user) return null

  const { pending, completed, skippedCount } = recommendations
  const pendingCount = pending.length
  const totalVisible = pending.length + completed.length
  const badgeText = pendingCount > 99 ? '99+' : pendingCount > 0 ? String(pendingCount) : ''
  const triggerAriaLabel =
    pendingCount > 0
      ? t(($) => $.recommendations.triggerAriaCount, { count: pendingCount })
      : t(($) => $.recommendations.triggerAria)

  function formatMissingFields(fields: readonly MissingProfileField[]): string {
    const separator = locale === 'zh-CN' ? '、' : ', '
    return fields
      .map((field) => {
        switch (field) {
          case 'gender':
            return t(($) => $.recommendations.missingFields.gender)
          case 'heightCm':
            return t(($) => $.recommendations.missingFields.heightCm)
          case 'weightKg':
            return t(($) => $.recommendations.missingFields.weightKg)
          case 'trainingGoal':
            return t(($) => $.recommendations.missingFields.trainingGoal)
        }
      })
      .join(separator)
  }

  function categoryLabel(category: PlanRecommendationItem['category']): string {
    switch (category) {
      case 'goal':
        return t(($) => $.recommendations.categories.goal)
      case 'calibration':
        return t(($) => $.recommendations.categories.calibration)
      case 'training':
        return t(($) => $.recommendations.categories.training)
      case 'profile':
        return t(($) => $.recommendations.categories.profile)
      case 'points':
        return t(($) => $.recommendations.categories.points)
      case 'daily':
        return t(($) => $.recommendations.categories.daily)
    }
  }

  function copyForItem(item: PlanRecommendationItem): { title: string; note: string } {
    switch (item.id) {
      case 'nutrition-goal':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.nutritionGoal.doneTitle),
              note: t(($) => $.recommendations.items.nutritionGoal.doneNote, {
                calories: item.calories,
                protein: item.protein,
                carbs: item.carbs,
                fat: item.fat,
              }),
            }
          : {
              title: t(($) => $.recommendations.items.nutritionGoal.title),
              note: t(($) => $.recommendations.items.nutritionGoal.note, {
                calories: item.calories,
                protein: item.protein,
                carbs: item.carbs,
                fat: item.fat,
              }),
            }
      case 'weekly-metabolism':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.weeklyMetabolism.doneTitle),
              note: t(($) => $.recommendations.items.weeklyMetabolism.doneNote, {
                calories: item.calories,
              }),
            }
          : {
              title: t(($) => $.recommendations.items.weeklyMetabolism.title),
              note: t(($) => $.recommendations.items.weeklyMetabolism.note, {
                tdee: item.currentTdee,
                calories: item.calories,
                delta: signedDelta(item.delta),
              }),
            }
      case 'weekly-progression':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.weeklyProgression.doneTitle),
              note: t(($) => $.recommendations.items.weeklyProgression.doneNote, {
                count: item.count,
              }),
            }
          : {
              title: t(($) => $.recommendations.items.weeklyProgression.title, {
                count: item.count,
              }),
              note: t(($) => $.recommendations.items.weeklyProgression.note),
            }
      case 'adaptive-tdee':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.adaptiveTdee.doneTitle),
              note: t(($) => $.recommendations.items.adaptiveTdee.doneNote, {
                calories: item.calories,
              }),
            }
          : {
              title: t(($) => $.recommendations.items.adaptiveTdee.title),
              note: t(($) => $.recommendations.items.adaptiveTdee.note, {
                tdee: item.estimatedTdee,
                calories: item.calories,
                delta: signedDelta(item.delta),
              }),
            }
      case 'body-profile':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.bodyProfile.doneTitle),
              note: t(($) => $.recommendations.items.bodyProfile.doneNote),
            }
          : {
              title: t(($) => $.recommendations.items.bodyProfile.title),
              note: t(($) => $.recommendations.items.bodyProfile.note, {
                fields: formatMissingFields(item.missingFields),
              }),
            }
      case 'first-plan':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.firstPlan.doneTitle),
              note: t(($) => $.recommendations.items.firstPlan.doneNote),
            }
          : {
              title: t(($) => $.recommendations.items.firstPlan.title),
              note: t(($) => $.recommendations.items.firstPlan.note),
            }
      case 'weekly-schedule':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.weeklySchedule.doneTitle),
              note: t(($) => $.recommendations.items.weeklySchedule.doneNote),
            }
          : {
              title: t(($) => $.recommendations.items.weeklySchedule.title),
              note: t(($) => $.recommendations.items.weeklySchedule.note),
            }
      case 'daily-checkin':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.dailyCheckin.doneTitle, {
                points: item.points,
              }),
              note: t(($) => $.recommendations.items.dailyCheckin.doneNote, {
                days: item.ttlDays,
              }),
            }
          : {
              title: t(($) => $.recommendations.items.dailyCheckin.title, {
                points: item.points,
              }),
              note: t(($) => $.recommendations.items.dailyCheckin.note, {
                days: item.ttlDays,
              }),
            }
      case 'daily-meal':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.dailyMeal.doneTitle, {
                count: item.mealCount,
              }),
              note: t(($) => $.recommendations.items.dailyMeal.doneNote, {
                calories: item.calories,
              }),
            }
          : {
              title: t(($) => $.recommendations.items.dailyMeal.title),
              note: t(($) => $.recommendations.items.dailyMeal.note),
            }
      case 'daily-weight':
        return item.done
          ? {
              title: t(($) => $.recommendations.items.dailyWeight.doneTitle, {
                weight: item.weightKg != null ? item.weightKg.toFixed(1) : '—',
              }),
              note: t(($) => $.recommendations.items.dailyWeight.doneNote),
            }
          : {
              title: t(($) => $.recommendations.items.dailyWeight.title),
              note: t(($) => $.recommendations.items.dailyWeight.note),
            }
    }
  }

  function renderTopAction(item: PlanRecommendationItem): ReactNode {
    const itemBusy = busyId === item.id
    if (item.id === 'weekly-metabolism') {
      return (
        <TextButton
          type="button"
          tone="muted"
          size="sm"
          className={styles.skipAction}
          disabled={reportApplying || reportDismissing}
          onClick={() => void handleDismissWeeklyReport()}
        >
          {reportDismissing
            ? t(($) => $.recommendations.dismissing)
            : t(($) => $.recommendations.dismiss)}
        </TextButton>
      )
    }
    if (item.id === 'weekly-progression') {
      return (
        <TextButton
          type="button"
          tone="muted"
          size="sm"
          className={styles.skipAction}
          disabled={progressionApplying || progressionDismissing}
          onClick={() => void handleDismissWeeklyProgression()}
        >
          {progressionDismissing
            ? t(($) => $.recommendations.dismissing)
            : t(($) => $.recommendations.dismiss)}
        </TextButton>
      )
    }
    if (item.skippable) {
      return (
        <TextButton
          type="button"
          tone="muted"
          size="sm"
          className={styles.skipAction}
          disabled={itemBusy}
          onClick={() => handleSkip(item.id)}
        >
          {t(($) => $.recommendations.skipToday)}
        </TextButton>
      )
    }
    return null
  }

  function renderItemActions(item: PlanRecommendationItem, isFirst: boolean): ReactNode {
    const itemBusy = busyId === item.id
    const reportLocked = reportApplying || reportDismissing
    const progressionLocked = progressionApplying || progressionDismissing
    const focusProp = isFirst ? { 'data-rec-focus': '' } : {}

    switch (item.id) {
      case 'nutrition-goal':
        return (
          <>
            <LoadingButton
              {...focusProp}
              type="button"
              size="sm"
              width="auto"
              className={styles.primaryAction}
              busy={itemBusy}
              busyLabel={t(($) => $.recommendations.items.nutritionGoal.busy)}
              disabled={itemBusy}
              onClick={() => void handleApplyNutritionGoal()}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.recommendations.items.nutritionGoal.primary)}
              />
            </LoadingButton>
            <TextButtonLink
              to="/nutrition?targets=edit"
              size="sm"
              className={styles.secondaryAction}
              onClick={closePanel}
            >
              {t(($) => $.recommendations.items.nutritionGoal.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
          </>
        )
      case 'weekly-metabolism':
        return (
          <>
            <LoadingButton
              {...focusProp}
              type="button"
              size="sm"
              width="auto"
              className={styles.primaryAction}
              busy={reportApplying}
              busyLabel={t(($) => $.recommendations.items.weeklyMetabolism.busy)}
              disabled={reportLocked}
              onClick={() => void handleApplyWeeklyReport()}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.recommendations.items.weeklyMetabolism.primary)}
              />
            </LoadingButton>
            <TextButtonLink
              to="/progress#body"
              size="sm"
              className={styles.secondaryAction}
              onClick={closePanel}
            >
              {t(($) => $.recommendations.items.weeklyMetabolism.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
          </>
        )
      case 'weekly-progression':
        return (
          <>
            <LoadingButton
              {...focusProp}
              type="button"
              size="sm"
              width="auto"
              className={styles.primaryAction}
              busy={progressionApplying}
              busyLabel={t(($) => $.recommendations.items.weeklyProgression.busy)}
              disabled={progressionLocked}
              onClick={() => void handleApplyWeeklyProgression()}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.recommendations.items.weeklyProgression.primary)}
              />
            </LoadingButton>
            <TextButtonLink
              to="/training#schedule"
              size="sm"
              className={styles.secondaryAction}
              onClick={closePanel}
            >
              {t(($) => $.recommendations.items.weeklyProgression.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
          </>
        )
      case 'adaptive-tdee':
        return (
          <>
            <LoadingButton
              {...focusProp}
              type="button"
              size="sm"
              width="auto"
              className={styles.primaryAction}
              busy={itemBusy}
              busyLabel={t(($) => $.recommendations.items.adaptiveTdee.busy)}
              disabled={itemBusy}
              onClick={() => void handleCalibrateAdaptiveTdee()}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.recommendations.items.adaptiveTdee.primary)}
              />
            </LoadingButton>
            <TextButtonLink
              to="/progress#body"
              size="sm"
              className={styles.secondaryAction}
              onClick={closePanel}
            >
              {t(($) => $.recommendations.items.adaptiveTdee.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
          </>
        )
      case 'body-profile':
        return (
          <ButtonLink
            {...focusProp}
            variant="secondary"
            size="sm"
            width="auto"
            motion="rise"
            className={styles.secondaryCta}
            to="/profile"
            onClick={closePanel}
          >
            {t(($) => $.recommendations.items.bodyProfile.primary)}
            <ArrowIcon direction="up-right" />
          </ButtonLink>
        )
      case 'first-plan':
        return (
          <>
            <ButtonLink
              {...focusProp}
              variant="secondary"
              size="sm"
              width="auto"
              motion="rise"
              className={styles.secondaryCta}
              to="/training/plans/new"
              onClick={closePanel}
            >
              {t(($) => $.recommendations.items.firstPlan.primary)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
            {item.aiEnabled && (
              <TextButtonLink
                to="/training/plans/ai"
                size="sm"
                className={styles.secondaryAction}
                onClick={closePanel}
              >
                {t(($) => $.recommendations.items.firstPlan.secondary)}
                <ArrowIcon direction="up-right" />
              </TextButtonLink>
            )}
          </>
        )
      case 'weekly-schedule':
        return (
          <ButtonLink
            {...focusProp}
            variant="secondary"
            size="sm"
            width="auto"
            motion="rise"
            className={styles.secondaryCta}
            to="/training#schedule"
            onClick={closePanel}
          >
            {t(($) => $.recommendations.items.weeklySchedule.primary)}
            <ArrowIcon direction="up-right" />
          </ButtonLink>
        )
      case 'daily-checkin':
        return (
          <LoadingButton
            {...focusProp}
            type="button"
            size="sm"
            width="auto"
            className={styles.primaryAction}
            busy={itemBusy}
            busyLabel={t(($) => $.recommendations.items.dailyCheckin.busy)}
            disabled={itemBusy}
            onClick={() => void handleClaimDailyBonus()}
          >
            <ArrowButtonContent
              direction="right"
              label={t(($) => $.recommendations.items.dailyCheckin.primary, {
                points: item.points,
              })}
            />
          </LoadingButton>
        )
      case 'daily-meal':
        return (
          <ButtonLink
            {...focusProp}
            variant="secondary"
            size="sm"
            width="auto"
            motion="rise"
            className={styles.secondaryCta}
            to="/nutrition"
            onClick={closePanel}
          >
            {t(($) => $.recommendations.items.dailyMeal.primary)}
            <ArrowIcon direction="up-right" />
          </ButtonLink>
        )
      case 'daily-weight':
        return (
          <ButtonLink
            {...focusProp}
            variant="secondary"
            size="sm"
            width="auto"
            motion="rise"
            className={styles.secondaryCta}
            to="/progress#body"
            onClick={closePanel}
          >
            {t(($) => $.recommendations.items.dailyWeight.primary)}
            <ArrowIcon direction="up-right" />
          </ButtonLink>
        )
    }
  }

  function completedLink(item: PlanRecommendationItem): string | null {
    switch (item.id) {
      case 'daily-meal':
        return '/nutrition'
      case 'daily-weight':
        return '/progress#body'
      default:
        return null
    }
  }

  const showSkeleton = data.loading && totalVisible === 0 && skippedCount === 0

  const panelNode = (
    <section
      ref={panel}
      className={styles.panel}
      id="plan-recommendations"
      aria-label={t(($) => $.recommendations.title)}
      hidden={!open}
      inert={!open || jio.open}
      onKeyDown={handlePanelKeyDown}
    >
      <header className={styles.heading}>
        <div className={styles.headingMain}>
          <HeadingPlanIcon />
          <h2>{t(($) => $.recommendations.title)}</h2>
        </div>
        <div className={styles.headingActions}>
          {pendingCount > 0 ? (
            <span className={styles.pendingPill}>
              <span className={styles.pillFigure}>{pendingCount}</span>
              <span className={styles.pillLabel}>{t(($) => $.recommendations.pendingShort)}</span>
            </span>
          ) : (
            (totalVisible > 0 || skippedCount > 0) && (
              <span className={styles.settledPill}>
                {t(($) => $.recommendations.allSettledBadge)}
              </span>
            )
          )}
          <Button
            variant="ghost"
            shape="circle"
            size="sm"
            className={styles.closeButton}
            aria-label={t(($) => $.recommendations.close)}
            onClick={() => {
              closePanel()
              trigger.current?.focus({ preventScroll: true })
            }}
          >
            <CloseIcon />
          </Button>
        </div>
      </header>

      {(totalVisible > 0 || skippedCount > 0) && (
        <div className={styles.subbar}>
          {totalVisible > 0 ? (
            <div
              className={styles.progressGroup}
              aria-label={t(($) => $.recommendations.progressAria, {
                completed: completed.length,
                total: totalVisible,
              })}
            >
              <span className={styles.progressLabel}>
                {t(($) => $.recommendations.progressLabel)}
              </span>
              <span className={styles.progressCount} aria-hidden="true">
                <span
                  className={styles.progressFigure}
                  data-accent={completed.length > 0 ? 'true' : undefined}
                >
                  {completed.length}
                </span>
                <span className={styles.progressDenom}>/{totalVisible}</span>
              </span>
              <span className={styles.segments} aria-hidden="true">
                {Array.from({ length: totalVisible }, (_, index) => (
                  <span
                    key={index}
                    className={styles.segment}
                    data-lit={index < completed.length ? 'true' : undefined}
                  />
                ))}
              </span>
            </div>
          ) : (
            <span />
          )}

          <div className={styles.subbarActions}>
            {skippedCount > 0 && (
              <TextButton type="button" tone="muted" size="sm" onClick={handleRestoreSkipped}>
                {t(($) => $.recommendations.restoreSkipped, { count: skippedCount })}
              </TextButton>
            )}
            {completed.length > 0 && (
              <TextButton
                type="button"
                tone="muted"
                size="sm"
                aria-expanded={completedOpen}
                aria-controls={completedListId}
                onClick={() => setCompletedOpen((value) => !value)}
              >
                <span>
                  {completedOpen
                    ? t(($) => $.recommendations.hideCompleted)
                    : t(($) => $.recommendations.showCompleted, { count: completed.length })}
                </span>
                <ChevronIcon open={completedOpen} />
              </TextButton>
            )}
          </div>
        </div>
      )}

      <div ref={body} className={styles.body} data-scrollbar="custom">
        {showSkeleton ? (
          <div
            className={styles.skeletonList}
            role="status"
            aria-label={t(($) => $.recommendations.loading)}
          >
            {[0, 1, 2].map((slot) => (
              <div key={slot} className={styles.skeletonRow} aria-hidden="true">
                <span className={styles.skeletonTag}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonTitle}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonNote}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonAction}>
                  <Skeleton shape="rectangle" />
                </span>
              </div>
            ))}
          </div>
        ) : (
          <>
            {pendingCount > 0 ? (
              <ul className={styles.list}>
                {pending.map((item, index) => {
                  const copy = copyForItem(item)
                  const topAction = renderTopAction(item)
                  return (
                    <li key={item.id} className={styles.item}>
                      <div className={styles.itemTop}>
                        <span className={styles.category}>{categoryLabel(item.category)}</span>
                        {topAction}
                      </div>
                      <p className={styles.itemTitle}>{copy.title}</p>
                      <p className={styles.itemNote}>{copy.note}</p>
                      <div className={styles.itemActions}>
                        {renderItemActions(item, index === 0)}
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className={styles.empty}>
                <AllSettledIcon />
                <p className={styles.emptyTitle}>{t(($) => $.recommendations.allDoneTitle)}</p>
                <p className={styles.emptyNote}>{t(($) => $.recommendations.allDoneNote)}</p>
                {skippedCount > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    width="auto"
                    motion="rise"
                    onClick={handleRestoreSkipped}
                  >
                    {t(($) => $.recommendations.restoreSkipped, { count: skippedCount })}
                  </Button>
                )}
              </div>
            )}

            {completed.length > 0 && (
              <div
                id={completedListId}
                className={styles.completedCollapse}
                data-open={completedOpen ? 'true' : undefined}
                aria-hidden={!completedOpen || undefined}
                inert={!completedOpen || undefined}
              >
                <div className={styles.completedInner}>
                  <p className={styles.completedHeader}>
                    {t(($) => $.recommendations.completedHeading)}
                  </p>
                  <ul className={styles.completedList}>
                    {completed.map((item) => {
                      const copy = copyForItem(item)
                      const href = completedLink(item)
                      return (
                        <li key={item.id} className={styles.completedItem}>
                          <span className={styles.doneMark} aria-hidden="true">
                            <DoneCheckIcon />
                          </span>
                          <div className={styles.completedCopy}>
                            <span className={styles.completedTitle}>{copy.title}</span>
                            <span className={styles.completedNote}>{copy.note}</span>
                          </div>
                          {href && (
                            <TextButtonLink to={href} size="sm" onClick={closePanel}>
                              {t(($) => $.recommendations.viewAction)}
                              <ArrowIcon direction="up-right" />
                            </TextButtonLink>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )

  return (
    <div
      className={styles.root}
      ref={setRootNode}
      inert={jio.open}
      aria-hidden={jio.open || undefined}
      onBlur={handleRootBlur}
    >
      <Tooltip content={open ? '' : triggerAriaLabel} side="bottom">
        <Button
          ref={trigger}
          variant="secondary"
          shape="circle"
          className={styles.trigger}
          aria-label={triggerAriaLabel}
          aria-expanded={open}
          aria-controls={portalHost ? 'plan-recommendations' : undefined}
          data-pending={pendingCount > 0 || undefined}
          onClick={() => {
            if (open) closePanel()
            else openPanel(false)
          }}
          onKeyDown={(event) => {
            if (!open && event.key === 'ArrowDown') {
              event.preventDefault()
              openPanel(true)
            }
          }}
        >
          <svg
            className={styles.icon}
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="6" y="7" width="17" height="19" rx="4" />
            <path d="M11 14h7M11 19h5" />
            <path
              className={styles.spark}
              d="M23.5 5 24.6 8 27.5 9 24.6 10 23.5 13 22.4 10 19.5 9 22.4 8Z"
              fill="currentColor"
              stroke="none"
            />
          </svg>
          <span className={styles.badge} aria-hidden="true">
            {badgeText}
          </span>
        </Button>
      </Tooltip>
      {portalHost && createPortal(panelNode, portalHost)}
    </div>
  )
}
