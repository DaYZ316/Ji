import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { getLocale } from '@/shared/i18n/i18n'
import type { ChatEvent } from '@/shared/jio/chatApi'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { EditActionMenu } from '@/shared/jio/aiEdit/EditActionMenu'
import { registerActiveNoticeHandler } from '@/shared/jio/unread'
import { useJioStreamStatus } from '@/shared/jio/useJioEvents'
import { Shell } from '@/shared/layout/Shell'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import type {
  Daily,
  Meal,
  MealCalendarDay,
  MealType,
  NutritionProfile,
  PendingMealLogItem,
  Targets,
  Template,
} from '@/shared/nutrition/api'
import {
  announceNutritionUpdated,
  announceWeightUpdated,
  createMeal,
  createTemplate,
  currentTimeZone,
  deleteMeal,
  deleteTemplate,
  deleteWeightEntry,
  fetchCalendar,
  fetchDaily,
  fetchPendingMealLogs,
  fetchProfile,
  fetchTemplates,
  localDateString,
  logTemplate,
  readCachedDaily,
  readCachedProfile,
  readCachedTemplates,
  refineMeal,
  saveProfile,
  saveWeightEntry,
  shiftDate,
  submitAiMealLog,
  updateMeal,
} from '@/shared/nutrition/api'
import { CalorieRing } from '@/shared/nutrition/CalorieRing'
import { MacroSplitBar } from '@/shared/nutrition/MacroSplitBar'
import { sumItems, toMealItemInputs } from '@/shared/nutrition/oilMath'
import { AddIcon } from '@/shared/ui/AddIcon'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DatePicker } from '@/shared/ui/DatePicker'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { CircleDeleteButton } from '@/shared/ui/CircleDeleteButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { Skeleton } from '@/shared/ui/Skeleton'
import { Switch } from '@/shared/ui/Switch'
import { TextButton } from '@/shared/ui/TextButton'
import { usePresence } from '@/shared/ui/reveal/usePresence'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'
import { useLayoutMotion } from '@/shared/ui/useLayoutMotion'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import {
  buildWeekStrip,
  formatWeekdayShort,
  inferDefaultMealType,
  monthsInDates,
} from './dateStrip'
import {
  applyRefinedMeal,
  emptyDraft,
  draftInput,
  mealDraft,
  templateDraft,
  toRefineInput,
  type MealDraft,
} from './draft'
import { MealComposer } from './MealComposer'
import { MealConfirmCard } from './MealConfirmCard'
import { MealFavoriteButton } from './MealFavoriteButton'
import { IngredientNutritionRow, MealMacroDeck } from './MealNutritionReadout'
import styles from './NutritionPage.module.css'

type ProfileForm = {
  goal: NutritionProfile['goal']
  calories: string
  protein: string
  carbs: string
  fat: string
  bonus: boolean
  version: number
}

const GOALS: NutritionProfile['goal'][] = ['CUT', 'MAINTAIN', 'BULK']
const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'POST_WORKOUT']

function validDateParam(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(year, month - 1, day, 12)
  return parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
    ? value
    : null
}

function timeLabel(value: string) {
  return new Intl.DateTimeFormat(getLocale(), { hour: '2-digit', minute: '2-digit' }).format(
    new Date(value),
  )
}

function macroShares(proteinG: number, carbsG: number, fatG: number) {
  const p = Math.max(0, proteinG) * 4
  const c = Math.max(0, carbsG) * 4
  const f = Math.max(0, fatG) * 9
  const total = p + c + f
  if (total <= 0) return null
  const proteinPct = Math.round((p / total) * 100)
  const carbsPct = Math.min(100 - proteinPct, Math.round((c / total) * 100))
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct)
  return { proteinPct, carbsPct, fatPct, estimatedKcal: Math.round(total) }
}

function buildProfileForm(profile: NutritionProfile): ProfileForm {
  return {
    goal: profile.goal,
    calories: String(profile.targetCaloriesKcal),
    protein: String(profile.targetProteinG),
    carbs: String(profile.targetCarbsG),
    fat: String(profile.targetFatG),
    bonus: profile.trainingDayBonusEnabled,
    version: profile.version,
  }
}

export function NutritionPage() {
  const { t } = useTranslation('nutrition')
  const locale = getLocale()
  const jio = useJio()
  const isMobile = useIsMobile()
  const toast = useToast()
  const timeZone = currentTimeZone()
  const [searchParams, setSearchParams] = useSearchParams()
  const today = localDateString()
  const date = validDateParam(searchParams.get('date')) ?? today
  const [dateDirection, setDateDirection] = useState<'prev' | 'next' | null>(null)
  const [dailyState, setDaily] = useState<Daily | undefined>(() => readCachedDaily(date, timeZone))
  const [profile, setProfile] = useState<NutritionProfile | undefined>(() =>
    readCachedProfile(timeZone),
  )
  const [templates, setTemplates] = useState<Template[] | undefined>(() => readCachedTemplates())
  const [calendarDays, setCalendarDays] = useState<Record<string, MealCalendarDay>>({})
  const [dailyRev, setDailyRev] = useState(0)
  const [calendarRev, setCalendarRev] = useState(0)
  const [profileRev, setProfileRev] = useState(0)
  const [templatesRev, setTemplatesRev] = useState(0)
  const daily =
    dailyState?.date === date ? dailyState : (readCachedDaily(date, timeZone) ?? dailyState)
  const [dailyError, setDailyError] = useState<ErrorDescription>()
  const [profileLoadError, setProfileLoadError] = useState<ErrorDescription>()
  const [templatesError, setTemplatesError] = useState<ErrorDescription>()
  const [actionError, setActionError] = useState<ErrorDescription>()
  const [draft, setDraft] = useState<MealDraft>()
  const [hoveredTemplate, setHoveredTemplate] = useState<Template | null>(null)
  const [composerKey, setComposerKey] = useState(0)
  const [submittingAiMeal, setSubmittingAiMeal] = useState(false)
  const [pendingMealLogs, setPendingMealLogs] = useState<PendingMealLogItem[]>([])
  const [refining, setRefining] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [savingTemplateMealId, setSavingTemplateMealId] = useState<string | null>(null)
  const [savedTemplateMealIds, setSavedTemplateMealIds] = useState<string[]>([])
  const [loggingTemplateId, setLoggingTemplateId] = useState<string | null>(null)
  const [mealExpandOverride, setMealExpandOverride] = useState<{
    scope: string
    id: string | null
  } | null>(null)
  const [templateExpandOverride, setTemplateExpandOverride] = useState<{
    scope: string
    id: string | null
  } | null>(null)
  const [templateMealFilter, setTemplateMealFilter] = useState<MealType | 'ALL'>('ALL')
  const [deleteTarget, setDeleteTarget] = useState<Meal>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [templateDelete, setTemplateDelete] = useState<Template>()
  const [templateDeleteOpen, setTemplateDeleteOpen] = useState(false)
  const [quickTemplateConfirm, setQuickTemplateConfirm] = useState<{
    template: Template
    mealType: MealType
  } | null>(null)
  const initialTargetsEdit = searchParams.get('targets') === 'edit'
  const [profileOpen, setProfileOpen] = useState(() => Boolean(initialTargetsEdit && profile))
  const [profileForm, setProfileForm] = useState<ProfileForm | undefined>(() =>
    initialTargetsEdit && profile ? buildProfileForm(profile) : undefined,
  )
  const pendingTargetsEditRef = useRef(Boolean(initialTargetsEdit && !profile))
  const [profileSaving, setProfileSaving] = useState(false)
  const [applyingDefault, setApplyingDefault] = useState(false)
  const [profileError, setProfileError] = useState<string>()
  const [weightEditorOpen, setWeightEditorOpen] = useState(false)
  const [weightDeleteOpen, setWeightDeleteOpen] = useState(false)
  const [weightValue, setWeightValue] = useState('')
  const [weightSaving, setWeightSaving] = useState(false)
  const [weightDeleting, setWeightDeleting] = useState(false)
  const [weightFormError, setWeightFormError] = useState<string>()
  const [mobileTab, setMobileTab] = useState<'timeline' | 'favorites'>('timeline')
  const [heroDetailsOpen, setHeroDetailsOpen] = useState(false)
  const [captureSheetOpen, setCaptureSheetOpen] = useState(false)
  const [sheetEntryMode, setSheetEntryMode] = useState<'composer' | 'draft'>('composer')
  const weightAttempt = useRef<{ operationId: string; occurredAt: string } | null>(null)
  const profileDialog = useRef<HTMLDialogElement>(null)
  const captureDialog = useRef<HTMLDialogElement>(null)
  const captureCloseTimer = useRef<number | undefined>(undefined)
  const refineController = useRef<AbortController | null>(null)
  const toastRef = useRef(toast)
  const jioRef = useRef(jio)
  const streamStatus = useJioStreamStatus()
  const pendingMealLogsRef = useRef(pendingMealLogs)
  const captureSection = useRef<HTMLDivElement>(null)
  const profileTitleId = useId()
  const profileDescId = useId()
  const captureTitleId = useId()
  const bonusSwitchId = useId()
  const bonusDescId = useId()
  const headingReveal = useReveal<HTMLElement>()
  const stripReveal = useReveal<HTMLElement>()
  const { ref: heroRef, revealed: heroRevealed } = useRevealState<HTMLElement>({ reveal: true })
  const confirmReveal = useReveal<HTMLDivElement>()
  const { ref: timelineRef, revealed: timelineRevealed } = useRevealState<HTMLElement>({
    reveal: true,
  })
  const { ref: favoritesRef, revealed: favoritesRevealed } = useRevealState<HTMLElement>({
    reveal: true,
  })
  const layoutMotionRef = useLayoutMotion<HTMLDivElement>()

  const weekDays = buildWeekStrip(date, today)
  const weekMonthsKey = monthsInDates(weekDays.map((day) => day.date)).join('|')
  const todayJumpPresence = usePresence(date !== today, 220)
  const onboardingPresence = usePresence(Boolean(profile && profile.version === 0), 260)
  const weightEditorPresence = usePresence(weightEditorOpen, 220)
  const pendingBannerPresence = usePresence(pendingMealLogs.length > 0, 240)
  const [lastPendingCount, setLastPendingCount] = useState(1)
  if (pendingMealLogs.length > 0 && pendingMealLogs.length !== lastPendingCount) {
    setLastPendingCount(pendingMealLogs.length)
  }
  const pendingBannerCount = pendingMealLogs.length > 0 ? pendingMealLogs.length : lastPendingCount

  function setDate(next: string | ((current: string) => string)) {
    const resolved = typeof next === 'function' ? next(date) : next
    const clamped = resolved > today ? today : resolved
    if (clamped !== date) {
      setDateDirection(clamped < date ? 'prev' : 'next')
      // The new day has its own entry; close the quick editor instead of saving stale values.
      setWeightEditorOpen(false)
      setWeightDeleteOpen(false)
      setWeightFormError(undefined)
      weightAttempt.current = null
    }
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev)
      if (clamped === localDateString()) updated.delete('date')
      else updated.set('date', clamped)
      return updated
    })
  }

  useErrorNotification('nutrition:daily', dailyError)
  useErrorNotification('nutrition:profile', profileLoadError)
  useErrorNotification('nutrition:templates', templatesError)
  useErrorNotification('nutrition:action', actionError, 'save')

  useEffect(() => {
    const controller = new AbortController()
    fetchDaily(date, timeZone, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setDaily(value)
        setDailyError(undefined)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setDailyError(describeError(error))
      })
    return () => controller.abort()
  }, [date, timeZone, dailyRev])

  useEffect(() => {
    const months = weekMonthsKey ? weekMonthsKey.split('|') : []
    if (months.length === 0) return
    const controller = new AbortController()
    Promise.all(months.map((month) => fetchCalendar(month, controller.signal)))
      .then((calendars) => {
        if (controller.signal.aborted) return
        setCalendarDays((previous) => {
          const next = { ...previous }
          for (const month of months) {
            for (const key of Object.keys(next)) {
              if (key.startsWith(`${month}-`)) delete next[key]
            }
          }
          for (const calendar of calendars) {
            for (const day of calendar.days) {
              next[day.date] = day
            }
          }
          return next
        })
      })
      .catch(() => {
        // Calendar dots are supplemental; primary errors are surfaced by daily/profile fetches.
      })
    return () => controller.abort()
  }, [weekMonthsKey, calendarRev])

  useEffect(() => {
    const controller = new AbortController()
    fetchProfile(controller.signal, timeZone)
      .then((value) => {
        if (controller.signal.aborted) return
        setProfile(value)
        setProfileLoadError(undefined)
        if (pendingTargetsEditRef.current) {
          pendingTargetsEditRef.current = false
          setProfileForm(buildProfileForm(value))
          setProfileError(undefined)
          setProfileOpen(true)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setProfileLoadError(describeError(error))
      })
    return () => controller.abort()
  }, [profileRev, timeZone])

  useEffect(() => {
    if (searchParams.get('targets') !== 'edit' || !profile) return
    const frame = requestAnimationFrame(() => {
      if (!profileOpen) {
        setProfileForm(buildProfileForm(profile))
        setProfileError(undefined)
        setProfileOpen(true)
      }
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev)
          updated.delete('targets')
          return updated
        },
        { replace: true },
      )
    })
    return () => cancelAnimationFrame(frame)
  }, [profile, profileOpen, searchParams, setSearchParams])

  useEffect(() => {
    const controller = new AbortController()
    fetchTemplates(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setTemplates(value)
        setTemplatesError(undefined)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setTemplatesError(describeError(error))
      })
    return () => controller.abort()
  }, [templatesRev])

  useEffect(() => {
    const onNutrition = () => {
      setDailyRev((value) => value + 1)
      setCalendarRev((value) => value + 1)
      setProfileRev((value) => value + 1)
      setTemplatesRev((value) => value + 1)
    }
    const onWorkout = () => setDailyRev((value) => value + 1)
    const onWeight = () => {
      setDailyRev((value) => value + 1)
      setProfileRev((value) => value + 1)
    }
    window.addEventListener('ji:nutrition-updated', onNutrition)
    window.addEventListener('ji:workout-updated', onWorkout)
    window.addEventListener('ji:weight-updated', onWeight)
    window.addEventListener('ji:agent-data-updated', onNutrition)
    return () => {
      window.removeEventListener('ji:nutrition-updated', onNutrition)
      window.removeEventListener('ji:workout-updated', onWorkout)
      window.removeEventListener('ji:weight-updated', onWeight)
      window.removeEventListener('ji:agent-data-updated', onNutrition)
    }
  }, [])

  const sheetActive = isMobile && captureSheetOpen

  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  useEffect(() => {
    jioRef.current = jio
  }, [jio])

  useEffect(() => {
    pendingMealLogsRef.current = pendingMealLogs
  }, [pendingMealLogs])

  useEffect(() => {
    const controller = new AbortController()
    void fetchPendingMealLogs(date, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setPendingMealLogs(res.items)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [date])

  useEffect(() => {
    const unregister = registerActiveNoticeHandler(
      (event) =>
        event.kind === 'NOTIFICATION' &&
        !event.data.read &&
        event.data.kind === 'MEAL_LOG' &&
        event.data.mealDate === date,
    )
    const onStream = (rawEvent: Event) => {
      const event = (rawEvent as CustomEvent<ChatEvent>).detail
      if (!event || event.kind !== 'NOTIFICATION' || event.data.kind !== 'MEAL_LOG') return
      if (event.operationId) {
        setPendingMealLogs((current) => current.filter((item) => item.jobId !== event.operationId))
      }
      jioRef.current.refreshPlan?.()
      if (event.data.outcome === 'COMPLETED') {
        toastRef.current.show({
          id: 'nutrition-saved',
          tone: 'success',
          title: t(($) => $.composer.directSaved, {
            title: event.data.mealTitle ?? '',
            calories: Math.round(event.data.caloriesKcal ?? 0),
          }),
        })
      } else if (event.data.outcome === 'FAILED') {
        if (event.data.failureCode === 'AI_QUOTA_EXCEEDED') {
          jioRef.current.openUpgradeDialog?.('quota_exceeded')
        } else {
          toastRef.current.show({
            id: 'nutrition-ai-failed',
            tone: 'warning',
            title: t(($) => $.composer.backgroundFailed),
          })
        }
      }
    }
    window.addEventListener('ji:jio-stream', onStream)
    return () => {
      unregister()
      window.removeEventListener('ji:jio-stream', onStream)
    }
  }, [date, t])

  useEffect(() => {
    if (pendingMealLogs.length === 0) return
    let cancelled = false
    const reconcilePendingMealLogs = () => {
      if (cancelled || document.visibilityState === 'hidden' || !navigator.onLine) return
      void fetchPendingMealLogs(date)
        .then((res) => {
          if (cancelled) return
          const previousCount = pendingMealLogsRef.current.length
          if (res.items.length !== previousCount) {
            setPendingMealLogs(res.items)
          }
          if (res.items.length < previousCount) {
            announceNutritionUpdated()
            jioRef.current.refreshPlan?.()
          }
        })
        .catch(() => undefined)
    }
    window.addEventListener('ji:jio-stream-reconnected', reconcilePendingMealLogs)
    const timerId =
      streamStatus === 'degraded' ? window.setInterval(reconcilePendingMealLogs, 10000) : undefined
    return () => {
      cancelled = true
      window.removeEventListener('ji:jio-stream-reconnected', reconcilePendingMealLogs)
      if (timerId !== undefined) window.clearInterval(timerId)
    }
  }, [date, pendingMealLogs.length, streamStatus])

  useEffect(
    () => () => {
      refineController.current?.abort()
      if (captureCloseTimer.current !== undefined) {
        window.clearTimeout(captureCloseTimer.current)
      }
    },
    [],
  )

  useEffect(() => {
    const dialog = profileDialog.current
    if (!dialog || !profileOpen) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [profileOpen])

  useEffect(() => {
    const dialog = captureDialog.current
    if (!dialog || !sheetActive) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [sheetActive])

  function refresh() {
    announceNutritionUpdated()
  }

  function clearCaptureCloseTimer() {
    if (captureCloseTimer.current !== undefined) {
      window.clearTimeout(captureCloseTimer.current)
      captureCloseTimer.current = undefined
    }
  }

  function closeCaptureSheet(clearDraftAfter = true) {
    if (submittingAiMeal || saving || refining) return
    clearCaptureCloseTimer()
    setCaptureSheetOpen(false)
    if (clearDraftAfter) {
      captureCloseTimer.current = window.setTimeout(() => {
        captureCloseTimer.current = undefined
        refineController.current?.abort()
        refineController.current = null
        setRefining(false)
        setDraft(undefined)
      }, 260)
    }
  }

  function openComposerSheet() {
    clearCaptureCloseTimer()
    setDraft(undefined)
    setHoveredTemplate(null)
    setSheetEntryMode('composer')
    setCaptureSheetOpen(true)
  }

  function focusCapture(next: MealDraft, entry: 'composer' | 'draft' = 'draft') {
    clearCaptureCloseTimer()
    setDraft(next)
    setHoveredTemplate(null)
    if (isMobile) {
      if (!captureSheetOpen) setSheetEntryMode(entry)
      setCaptureSheetOpen(true)
      return
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    requestAnimationFrame(() => {
      captureSection.current?.scrollIntoView({
        behavior: reduced ? 'instant' : 'smooth',
        block: 'nearest',
      })
    })
  }

  function updateDraft(next: MealDraft) {
    setDraft({ ...next, operationId: undefined, occurredAt: undefined })
  }

  function cancelRefine() {
    refineController.current?.abort()
    refineController.current = null
    setRefining(false)
  }

  function closeDraft() {
    if (isMobile && sheetEntryMode === 'draft') {
      closeCaptureSheet(true)
      return
    }
    cancelRefine()
    setDraft(undefined)
  }

  async function parse(text: string, imageDataUrl?: string, mealTypeHint?: MealType) {
    if (submittingAiMeal) return
    const fastAiEnabled = jio.fastAiEnabled ?? jio.aiEnabled
    if (!fastAiEnabled) {
      toast.show({
        id: 'nutrition-ai-unavailable',
        tone: 'warning',
        title: t(($) => $.composer.aiUnavailable),
      })
      return
    }
    if (imageDataUrl && jio.visionEnabled !== true) {
      jio.refreshPlan?.()
      toast.show({
        id: 'nutrition-ai-vision-unavailable',
        tone: 'warning',
        title: t(($) => $.composer.aiUnavailable),
      })
      return
    }
    setSubmittingAiMeal(true)
    try {
      const accepted = await submitAiMealLog({ text, imageDataUrl, mealTypeHint, date, timeZone })
      setPendingMealLogs((current) =>
        current.some((item) => item.jobId === accepted.jobId)
          ? current
          : [
              ...current,
              { jobId: accepted.jobId, date: accepted.date, submittedAt: accepted.submittedAt },
            ],
      )
      setComposerKey((value) => value + 1)
      setActionError(undefined)
      if (isMobile) {
        clearCaptureCloseTimer()
        setCaptureSheetOpen(false)
        setMobileTab('timeline')
      }
      toast.show({
        id: 'nutrition-ai-queued',
        tone: 'info',
        title: t(($) => $.composer.queuedToast),
      })
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === 'AI_QUOTA_EXCEEDED') {
        jio.refreshPlan?.()
        jio.openUpgradeDialog?.('quota_exceeded')
        return
      }
      if (error instanceof ApiError && error.code === 'AI_VISION_UNSUPPORTED') {
        jio.refreshPlan?.()
      }
      setActionError(describeError(error))
    } finally {
      setSubmittingAiMeal(false)
    }
  }

  async function refineDraft(instruction?: string): Promise<boolean> {
    if (!draft || saving) return false
    const fastAiEnabled = jio.fastAiEnabled ?? jio.aiEnabled
    if (!fastAiEnabled) {
      toast.show({
        id: 'nutrition-ai-unavailable',
        tone: 'warning',
        title: t(($) => $.composer.aiUnavailable),
      })
      return false
    }
    refineController.current?.abort()
    const controller = new AbortController()
    refineController.current = controller
    setRefining(true)
    try {
      const refined = await refineMeal(
        toRefineInput(draft, instruction, timeZone),
        controller.signal,
      )
      if (controller.signal.aborted) return false
      jio.refreshPlan?.()
      setDraft((current) => (current ? applyRefinedMeal(current, refined, instruction) : current))
      setActionError(undefined)
      return true
    } catch (error: unknown) {
      if (controller.signal.aborted) return false
      if (error instanceof ApiError && error.code === 'AI_QUOTA_EXCEEDED') {
        jio.refreshPlan?.()
        jio.openUpgradeDialog?.('quota_exceeded')
        return false
      }
      setActionError(describeError(error))
      return false
    } finally {
      if (refineController.current === controller) {
        refineController.current = null
        setRefining(false)
      }
    }
  }

  async function commitDraft() {
    if (!draft) return
    setSaving(true)
    const attempt = {
      ...draft,
      operationId: draft.operationId ?? crypto.randomUUID(),
      occurredAt: draft.occurredAt ?? new Date().toISOString(),
    }
    setDraft(attempt)
    try {
      const input = draftInput(attempt)
      if (draft.id) await updateMeal(draft.id, input)
      else await createMeal({ ...input, version: 0 })
      if (isMobile) {
        clearCaptureCloseTimer()
        setCaptureSheetOpen(false)
        setMobileTab('timeline')
        captureCloseTimer.current = window.setTimeout(() => {
          captureCloseTimer.current = undefined
          setDraft(undefined)
        }, 260)
      } else {
        setDraft(undefined)
      }
      setActionError(undefined)
      toast.show({ id: 'nutrition-saved', tone: 'success', title: t(($) => $.timeline.saved) })
      refresh()
    } catch (error: unknown) {
      if (
        error instanceof ApiError &&
        !error.outcomeUnknown &&
        error.status >= 400 &&
        error.status < 500
      ) {
        setDraft((current) =>
          current ? { ...current, operationId: undefined, occurredAt: undefined } : current,
        )
      }
      setActionError(describeError(error))
    } finally {
      setSaving(false)
    }
  }

  async function removeMeal() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteMeal(deleteTarget.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: deleteTarget.version,
      })
      toast.show({
        id: 'nutrition-deleted',
        tone: 'success',
        title: t(($) => $.timeline.deleted, { name: deleteTarget.title }),
      })
      setDeleteOpen(false)
      setDeleteTarget(undefined)
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setDeleting(false)
    }
  }

  async function saveMealAsFavorite(meal: Meal) {
    if (savingTemplateMealId !== null || meal.items.length === 0) return
    setSavingTemplateMealId(meal.id)
    try {
      await createTemplate({
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        name: meal.title.trim().slice(0, 100),
        defaultMealType: meal.mealType,
        oilLevel: meal.oilLevel,
        items: toMealItemInputs(meal.items),
        version: 0,
      })
      setSavedTemplateMealIds((current) =>
        current.includes(meal.id) ? current : [...current, meal.id],
      )
      setActionError(undefined)
      toast.show({
        id: 'nutrition-template-saved',
        tone: 'success',
        title: t(($) => $.timeline.savedAsTemplate, { name: meal.title }),
      })
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setSavingTemplateMealId(null)
    }
  }

  async function logFavorite(template: Template, mealTypeOverride?: MealType) {
    if (loggingTemplateId) return
    setLoggingTemplateId(template.id)
    setHoveredTemplate(null)
    try {
      await logTemplate(template.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        mealDate: date,
        mealType: mealTypeOverride ?? template.defaultMealType,
        eatenAt: new Date().toISOString(),
        saveAsTemplate: false,
      })
      toast.show({
        id: 'nutrition-template-logged',
        tone: 'success',
        title: t(($) => $.templates.logged, { name: template.name }),
      })
      if (isMobile && captureSheetOpen) {
        clearCaptureCloseTimer()
        setCaptureSheetOpen(false)
        setMobileTab('timeline')
      }
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setLoggingTemplateId(null)
    }
  }

  async function applyRecommendedProfile() {
    if (!profile || applyingDefault) return
    setApplyingDefault(true)
    try {
      const saved = await saveProfile({
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        goal: profile.goal,
        targetCaloriesKcal: profile.recommendation.caloriesKcal,
        targetProteinG: profile.recommendation.proteinG,
        targetCarbsG: profile.recommendation.carbsG,
        targetFatG: profile.recommendation.fatG,
        trainingDayBonusEnabled: true,
        version: profile.version,
      })
      setProfile(saved)
      toast.show({
        id: 'nutrition-profile-saved',
        tone: 'success',
        title: t(($) => $.profile.saved),
      })
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setApplyingDefault(false)
    }
  }

  async function removeFavorite() {
    if (!templateDelete) return
    setDeleting(true)
    try {
      await deleteTemplate(templateDelete.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: templateDelete.version,
      })
      toast.show({
        id: 'nutrition-template-deleted',
        tone: 'success',
        title: t(($) => $.templates.deleted, { name: templateDelete.name }),
      })
      setTemplateDeleteOpen(false)
      setTemplateDelete(undefined)
      setTemplateExpandOverride((current) => (current?.id === templateDelete.id ? null : current))
      setHoveredTemplate((current) => (current?.id === templateDelete.id ? null : current))
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setDeleting(false)
    }
  }

  function openProfile() {
    if (!profile) return
    setProfileForm(buildProfileForm(profile))
    setProfileError(undefined)
    setProfileOpen(true)
  }

  function useRecommendation() {
    if (!profile || !profileForm) return
    setProfileForm({
      ...profileForm,
      calories: String(profile.recommendation.caloriesKcal),
      protein: String(profile.recommendation.proteinG),
      carbs: String(profile.recommendation.carbsG),
      fat: String(profile.recommendation.fatG),
    })
  }

  function useAdaptiveRecommendation() {
    const adaptive = profile?.adaptiveTdee
    if (!profileForm || !adaptive || adaptive.status !== 'READY') return
    const recommended =
      adaptive.recommendedByGoal?.[profileForm.goal] ??
      (profileForm.goal === adaptive.goal ? adaptive.recommendedTargets : null)
    if (!recommended) return
    // Respect the direction selected in the form; only fill in the recommended numbers.
    setProfileForm({
      ...profileForm,
      calories: String(recommended.caloriesKcal),
      protein: String(recommended.proteinG),
      carbs: String(recommended.carbsG),
      fat: String(recommended.fatG),
    })
  }

  function toggleWeightCapsule() {
    if (weightEditorOpen) {
      setWeightEditorOpen(false)
      return
    }
    const fallback =
      daily?.weightEntry?.weightKg ?? daily?.latestTrendWeightKg ?? daily?.profileWeightKg
    setWeightValue(fallback != null ? String(fallback) : '')
    setWeightFormError(undefined)
    weightAttempt.current = null
    setWeightEditorOpen(true)
  }

  async function commitDailyWeight() {
    const value = Number(weightValue)
    if (!Number.isFinite(value) || value < 20 || value > 500) {
      setWeightFormError(t(($) => $.weight.invalid))
      return
    }
    setWeightSaving(true)
    const attempt = weightAttempt.current ?? {
      operationId: crypto.randomUUID(),
      occurredAt: new Date().toISOString(),
    }
    weightAttempt.current = attempt
    try {
      await saveWeightEntry(
        date,
        {
          ...attempt,
          weightKg: Math.round(value * 10) / 10,
          bodyFatPct: daily?.weightEntry?.bodyFatPct ?? null,
          chestCm: daily?.weightEntry?.chestCm ?? null,
          waistCm: daily?.weightEntry?.waistCm ?? null,
          hipCm: daily?.weightEntry?.hipCm ?? null,
          armCm: daily?.weightEntry?.armCm ?? null,
          thighCm: daily?.weightEntry?.thighCm ?? null,
          notes: daily?.weightEntry?.notes ?? null,
          version: daily?.weightEntry?.version ?? 0,
        },
        timeZone,
      )
      weightAttempt.current = null
      setWeightFormError(undefined)
      setWeightEditorOpen(false)
      toast.show({ id: 'nutrition-weight-saved', tone: 'success', title: t(($) => $.weight.saved) })
      announceWeightUpdated()
    } catch (error: unknown) {
      if (
        error instanceof ApiError &&
        !error.outcomeUnknown &&
        error.status >= 400 &&
        error.status < 500
      ) {
        weightAttempt.current = null
      }
      setActionError(describeError(error))
    } finally {
      setWeightSaving(false)
    }
  }

  async function removeDailyWeight() {
    const entry = daily?.weightEntry
    if (!entry || weightDeleting) return
    setWeightDeleting(true)
    try {
      await deleteWeightEntry(date, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: entry.version,
      })
      setWeightDeleteOpen(false)
      setWeightEditorOpen(false)
      toast.show({
        id: 'nutrition-weight-deleted',
        tone: 'success',
        title: t(($) => $.weight.deleted, { date }),
      })
      announceWeightUpdated()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setWeightDeleting(false)
    }
  }

  async function commitProfile() {
    if (!profileForm) return
    const calories = Number(profileForm.calories)
    const protein = Number(profileForm.protein)
    const carbs = Number(profileForm.carbs)
    const fat = Number(profileForm.fat)
    if (
      !Number.isFinite(calories) ||
      calories < 800 ||
      calories > 10000 ||
      !Number.isFinite(protein) ||
      protein < 0 ||
      protein > 1000 ||
      !Number.isFinite(carbs) ||
      carbs < 0 ||
      carbs > 2000 ||
      !Number.isFinite(fat) ||
      fat < 0 ||
      fat > 1000
    ) {
      setProfileError(t(($) => $.profile.invalid))
      return
    }
    setProfileSaving(true)
    try {
      const saved = await saveProfile({
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        goal: profileForm.goal,
        targetCaloriesKcal: Math.round(calories),
        targetProteinG: protein,
        targetCarbsG: carbs,
        targetFatG: fat,
        trainingDayBonusEnabled: profileForm.bonus,
        version: profileForm.version,
      })
      setProfile(saved)
      setProfileOpen(false)
      toast.show({
        id: 'nutrition-profile-saved',
        tone: 'success',
        title: t(($) => $.profile.saved),
      })
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setProfileSaving(false)
    }
  }

  const targets = daily?.effectiveTargets
  const consumed = daily?.consumed
  const meals = daily?.meals ?? []
  const isRefreshingDate = daily !== undefined && daily.date !== date && !dailyError

  const ringPreview: Targets | null = (() => {
    if (draft) {
      const draftTotals = sumItems(draft.items)
      if (draft.id) {
        const original = meals.find((meal) => meal.id === draft.id)
        if (original) {
          return {
            caloriesKcal: draftTotals.caloriesKcal - original.totals.caloriesKcal,
            proteinG: draftTotals.proteinG - original.totals.proteinG,
            carbsG: draftTotals.carbsG - original.totals.carbsG,
            fatG: draftTotals.fatG - original.totals.fatG,
          }
        }
      }
      return draftTotals
    }
    if (hoveredTemplate) return hoveredTemplate.totals
    return null
  })()

  const activeGoalLabel =
    profile && profile.version > 0 ? t(($) => $.profile.goals[profile.goal]) : undefined
  const recommendedShares = profile
    ? macroShares(
        profile.recommendation.proteinG,
        profile.recommendation.carbsG,
        profile.recommendation.fatG,
      )
    : null
  const adaptiveProfile = profile?.adaptiveTdee?.status === 'READY' ? profile.adaptiveTdee : null
  const templateList = templates ?? []
  const availableTemplateMealTypes = MEAL_TYPES.filter((mealType) =>
    templateList.some((template) => template.defaultMealType === mealType),
  )
  const showTemplateFilter = templateList.length >= 4 && availableTemplateMealTypes.length >= 2
  const activeTemplateFilter =
    showTemplateFilter &&
    templateMealFilter !== 'ALL' &&
    availableTemplateMealTypes.includes(templateMealFilter)
      ? templateMealFilter
      : 'ALL'
  const visibleTemplates =
    activeTemplateFilter === 'ALL'
      ? templateList
      : templateList.filter((template) => template.defaultMealType === activeTemplateFilter)

  const singleExpandableMeal = meals.length === 1 && meals[0].items.length > 0 ? meals[0] : null
  const mealExpandScope = singleExpandableMeal
    ? `single:${daily?.date ?? date}:${singleExpandableMeal.id}`
    : `multi:${daily?.date ?? date}`
  const expandedMealId =
    mealExpandOverride?.scope === mealExpandScope
      ? mealExpandOverride.id
      : (singleExpandableMeal?.id ?? null)

  const singleExpandableTemplate =
    visibleTemplates.length === 1 && visibleTemplates[0].items.length > 0
      ? visibleTemplates[0]
      : null
  const templateExpandScope = singleExpandableTemplate
    ? `single:${activeTemplateFilter}:${singleExpandableTemplate.id}`
    : `multi:${activeTemplateFilter}`
  const expandedTemplateId =
    templateExpandOverride?.scope === templateExpandScope
      ? templateExpandOverride.id
      : (singleExpandableTemplate?.id ?? null)

  const profileMacroCheck = profileForm
    ? macroShares(
        Number(profileForm.protein) || 0,
        Number(profileForm.carbs) || 0,
        Number(profileForm.fat) || 0,
      )
    : null
  const profileCaloriesNum = profileForm ? Math.round(Number(profileForm.calories) || 0) : 0
  const profileCalorieGap =
    profileMacroCheck && profileCaloriesNum > 0
      ? profileMacroCheck.estimatedKcal - profileCaloriesNum
      : null

  const showTimeline = !isMobile || mobileTab === 'timeline'
  const showFavorites = !isMobile || mobileTab === 'favorites'
  const captureBusy = submittingAiMeal || saving || refining

  const todayJumpNode = todayJumpPresence.mounted ? (
    <div className={styles.todayJumpSlot} data-closing={todayJumpPresence.closing || undefined}>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        motion="rise"
        className={styles.raisedAction}
        disabled={todayJumpPresence.closing}
        onClick={() => setDate(today)}
      >
        {t(($) => $.date.today)}
      </Button>
    </div>
  ) : null

  const captureContent = draft ? (
    <MealConfirmCard
      key={draft.id ?? `draft-${draft.source}`}
      draft={draft}
      aiEnabled={jio.fastAiEnabled ?? jio.aiEnabled}
      saving={saving}
      refining={refining}
      onChange={updateDraft}
      onRefine={refineDraft}
      onCancelRefine={cancelRefine}
      onSave={() => void commitDraft()}
      onCancel={closeDraft}
    />
  ) : (
    <MealComposer
      key={composerKey}
      aiEnabled={jio.fastAiEnabled ?? jio.aiEnabled}
      visionEnabled={jio.visionEnabled}
      busy={submittingAiMeal}
      templates={templateList}
      loggingTemplateId={loggingTemplateId}
      onParse={(text, image, mealHint) => void parse(text, image, mealHint)}
      onManual={(mealHint) =>
        focusCapture(emptyDraft(date, mealHint ?? inferDefaultMealType()), 'composer')
      }
      onQuickLogTemplate={(template, mealType) => setQuickTemplateConfirm({ template, mealType })}
    />
  )

  return (
    <Shell wide>
      <header ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.title)}</h1>
          <p className={styles.description}>{t(($) => $.description)}</p>
        </div>

        <div className={styles.headerTools}>
          <div className={styles.datePickerWrap}>
            <DatePicker
              label={t(($) => $.date.label)}
              name="nutrition-date"
              value={date}
              max={today}
              onValueChange={(value) => {
                if (value) setDate(value)
              }}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            className={styles.raisedAction}
            disabled={!profile}
            onClick={openProfile}
          >
            <span>{t(($) => $.profile.title)}</span>
            {activeGoalLabel && <span className={styles.goalButtonTag}>{activeGoalLabel}</span>}
          </Button>
        </div>
      </header>

      <div ref={layoutMotionRef}>
        <nav
          ref={stripReveal}
          className={styles.weekStrip}
          data-layout-item=""
          aria-label={t(($) => $.date.stripLabel)}
        >
          <Button
            type="button"
            variant="secondary"
            shape="circle"
            aria-label={t(($) => $.date.previous)}
            onClick={() => setDate((value) => shiftDate(value, -1))}
          >
            <ArrowIcon direction="left" />
          </Button>

          <div className={styles.weekDays} role="group" aria-label={t(($) => $.date.stripLabel)}>
            {weekDays.map((day) => {
              const cal = calendarDays[day.date]
              const mealCount =
                day.date === daily?.date ? daily.meals.length : (cal?.mealCount ?? 0)
              const dotState = mealCount >= 2 ? 'multi' : mealCount === 1 ? 'single' : 'none'
              return (
                <button
                  key={day.date}
                  type="button"
                  className={styles.weekDay}
                  aria-pressed={day.isSelected}
                  aria-label={`${day.date}${day.isToday ? ` · ${t(($) => $.date.todayBadge)}` : ''}${mealCount > 0 ? ` · ${t(($) => $.date.mealsCount, { count: mealCount })}` : ''}`}
                  data-today={day.isToday || undefined}
                  disabled={day.isFuture}
                  onClick={() => setDate(day.date)}
                >
                  <span className={styles.weekDayName}>
                    {day.isToday
                      ? t(($) => $.date.todayBadge)
                      : formatWeekdayShort(day.date, locale)}
                  </span>
                  <span className={styles.weekDayNum}>{day.dayNum}</span>
                  <span className={styles.weekDayDot} data-recorded={dotState} aria-hidden="true" />
                </button>
              )
            })}
          </div>

          <div className={styles.weekStripRight}>
            <Button
              type="button"
              variant="secondary"
              shape="circle"
              disabled={date >= today}
              aria-label={t(($) => $.date.next)}
              onClick={() => setDate((value) => shiftDate(value, 1))}
            >
              <ArrowIcon direction="right" />
            </Button>
            {!isMobile && todayJumpNode}
          </div>
        </nav>

        <section
          ref={heroRef}
          className={styles.heroPanel}
          data-layout-item=""
          data-refreshing={isRefreshingDate || undefined}
          aria-labelledby="nutrition-summary-title"
          aria-busy={(daily === undefined && !dailyError) || isRefreshingDate}
        >
          <div className={styles.sectionHeading}>
            <div className={styles.headingWithAccent}>
              <h2 id="nutrition-summary-title">{t(($) => $.summary.title)}</h2>
            </div>
            <div className={styles.summaryActions}>
              {isMobile && todayJumpNode}
              {daily && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  motion="rise"
                  className={styles.weightCapsule}
                  aria-expanded={weightEditorPresence.mounted && !weightEditorPresence.closing}
                  data-recorded={daily.weightEntry?.weightKg != null ? 'true' : undefined}
                  onClick={toggleWeightCapsule}
                >
                  {daily.weightEntry?.weightKg != null ? (
                    <>
                      <strong>
                        <AnimatedNumber
                          value={daily.weightEntry.weightKg}
                          decimals={1}
                          active={heroRevealed}
                          delay={140}
                          format={(value) => value.toFixed(1)}
                        />
                      </strong>
                      <span className={styles.weightCapsuleUnit}>{t(($) => $.weight.unit)}</span>
                      {daily.weightEntry.trendWeightKg !== null && (
                        <span className={styles.weightCapsuleTrend}>
                          {t(($) => $.weight.trend)}{' '}
                          <AnimatedNumber
                            value={daily.weightEntry.trendWeightKg}
                            decimals={1}
                            active={heroRevealed}
                            delay={210}
                            format={(value) => value.toFixed(1)}
                          />
                        </span>
                      )}
                    </>
                  ) : (
                    <span>{t(($) => $.weight.record)}</span>
                  )}
                </Button>
              )}
              {isMobile && targets && consumed && daily && (
                <TextButton
                  size="sm"
                  tone="muted"
                  className={styles.heroDetailsToggle}
                  aria-expanded={heroDetailsOpen}
                  onClick={() => setHeroDetailsOpen((open) => !open)}
                >
                  {heroDetailsOpen
                    ? t(($) => $.summary.hideDetails)
                    : t(($) => $.summary.showDetails)}
                </TextButton>
              )}
              {profile && (
                <EditActionMenu
                  variant="icon"
                  size="sm"
                  targetType="NUTRITION_PROFILE"
                  targetName={t(($) => $.summary.editTargets)}
                  timeZone={timeZone}
                  ariaLabel={t(($) => $.summary.editTargets)}
                  tooltip={t(($) => $.summary.editTargets)}
                  onManualEdit={openProfile}
                />
              )}
            </div>
          </div>

          {weightEditorPresence.mounted && (
            <div
              className={styles.collapsibleSlot}
              data-open={!weightEditorPresence.closing ? 'true' : undefined}
              aria-hidden={weightEditorPresence.closing || undefined}
              inert={weightEditorPresence.closing || undefined}
            >
              <div className={styles.collapsibleInner}>
                <div className={styles.weightQuickEditor}>
                  <NumberField
                    compact
                    label={t(($) => $.weight.inputLabel)}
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
                  <LoadingButton
                    type="button"
                    size="sm"
                    width="auto"
                    busy={weightSaving}
                    busyLabel={t(($) => $.weight.saving)}
                    disabled={weightSaving || weightDeleting}
                    onClick={() => void commitDailyWeight()}
                  >
                    {t(($) => $.weight.save)}
                  </LoadingButton>
                  {daily?.weightEntry && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      width="auto"
                      motion="rise"
                      className={styles.raisedAction}
                      disabled={weightSaving || weightDeleting}
                      onClick={() => setWeightDeleteOpen(true)}
                    >
                      {weightDeleting ? t(($) => $.weight.deleting) : t(($) => $.weight.delete)}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    width="auto"
                    motion="rise"
                    className={styles.raisedAction}
                    disabled={weightSaving || weightDeleting}
                    onClick={() => setWeightEditorOpen(false)}
                  >
                    {t(($) => $.weight.close)}
                  </Button>
                </div>
                {weightFormError && (
                  <p className={styles.composerError} role="alert">
                    {weightFormError}
                  </p>
                )}
              </div>
            </div>
          )}

          {targets && consumed && daily ? (
            <div className={styles.heroGrid}>
              <div className={styles.heroRing} data-layout-item="">
                <CalorieRing
                  variant={isMobile ? 'compact' : 'hero'}
                  consumed={consumed}
                  target={targets}
                  bonus={daily.bonus}
                  preview={ringPreview}
                  goalLabel={activeGoalLabel}
                  previewLabel={t(($) => $.summary.previewLabel)}
                  macroSplitLabels={{
                    title: t(($) => $.summary.macroSplitTitle),
                    protein: t(($) => $.summary.protein),
                    carbs: t(($) => $.summary.carbs),
                    fat: t(($) => $.summary.fat),
                  }}
                  labels={{
                    kcal: t(($) => $.summary.kcal),
                    remaining: t(($) => $.summary.remaining),
                    over: t(($) => $.summary.over),
                    protein: t(($) => $.summary.protein),
                    carbs: t(($) => $.summary.carbs),
                    fat: t(($) => $.summary.fat),
                    bonus: t(($) => $.summary.bonus),
                  }}
                />
              </div>

              <div
                className={styles.heroRunwaySlot}
                data-open={!isMobile || heroDetailsOpen ? 'true' : undefined}
                aria-hidden={(isMobile && !heroDetailsOpen) || undefined}
                inert={(isMobile && !heroDetailsOpen) || undefined}
              >
                <div className={styles.heroRunwayInner}>
                  <dl className={styles.heroRunway} data-layout-item="">
                    <div>
                      <dt>{t(($) => $.summary.effectiveTarget)}</dt>
                      <dd>
                        <strong className={styles.heroStatFigure}>
                          <AnimatedNumber
                            value={Math.round(targets.caloriesKcal)}
                            active={heroRevealed}
                            delay={140}
                            duration={600}
                          />
                        </strong>
                        <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>{t(($) => $.summary.baseTarget)}</dt>
                      <dd>
                        <strong className={styles.sportFigure}>
                          <AnimatedNumber
                            value={Math.round(daily.baseTargets.caloriesKcal)}
                            active={heroRevealed}
                            delay={210}
                            duration={600}
                          />
                        </strong>
                        <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
                        {daily.bonus.level !== 'NONE' && daily.bonus.caloriesKcal > 0 && (
                          <span className={styles.bonusInlineTag}>
                            +
                            <AnimatedNumber
                              value={daily.bonus.caloriesKcal}
                              active={heroRevealed}
                              delay={280}
                              duration={500}
                            />
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{t(($) => $.summary.mealsToday)}</dt>
                      <dd>
                        <strong className={styles.sportFigure}>
                          <AnimatedNumber
                            value={meals.length}
                            active={heroRevealed}
                            delay={280}
                            duration={480}
                          />
                        </strong>
                        <span className={styles.timelineUnit}>
                          {t(($) => $.timeline.countUnit)}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          ) : dailyError ? null : (
            <div className={styles.heroGrid} aria-hidden="true">
              <div className={styles.heroRingSkeleton}>
                <div className={styles.ringCircleSkeleton}>
                  <Skeleton shape="circle" />
                </div>
                <div className={styles.ringNutrientsSkeleton}>
                  {[0, 1, 2].map((slot) => (
                    <div key={slot} className={styles.ringNutrientSkeleton}>
                      <div className={styles.ringNutrientHeaderSkeleton}>
                        <span className={styles.skeletonLabel}>
                          <Skeleton />
                        </span>
                        <span className={styles.skeletonValue}>
                          <Skeleton />
                        </span>
                      </div>
                      <span className={styles.skeletonTrack}>
                        <Skeleton />
                      </span>
                    </div>
                  ))}
                  <div className={styles.ringSplitSkeleton}>
                    <span className={styles.skeletonSplitHeader}>
                      <Skeleton />
                    </span>
                    <span className={styles.skeletonSplitBar}>
                      <Skeleton />
                    </span>
                  </div>
                </div>
              </div>

              <div
                className={styles.heroRunwaySlot}
                data-open={!isMobile || heroDetailsOpen ? 'true' : undefined}
              >
                <div className={styles.heroRunwayInner}>
                  <dl className={styles.heroRunway} data-layout-item="">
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
              </div>
            </div>
          )}

          {onboardingPresence.mounted && profile && (
            <div
              className={styles.collapsibleSlot}
              data-open={!onboardingPresence.closing ? 'true' : undefined}
              aria-hidden={onboardingPresence.closing || undefined}
              inert={onboardingPresence.closing || undefined}
            >
              <div className={styles.collapsibleInner}>
                <div className={styles.onboardingFooter}>
                  <div className={styles.onboardingCopy}>
                    <div className={styles.onboardingMeta}>
                      <span className={styles.onboardingBadge}>{t(($) => $.onboarding.badge)}</span>
                      <span className={styles.onboardingMetaDivider} aria-hidden="true" />
                      <span className={styles.onboardingGoal}>
                        {t(($) => $.profile.goals[profile.goal])}
                      </span>
                    </div>
                    <h3>{t(($) => $.onboarding.title)}</h3>
                    <p className={styles.onboardingNote}>{t(($) => $.onboarding.note)}</p>
                  </div>

                  <div className={styles.onboardingMetrics}>
                    <div className={styles.onboardingEnergy}>
                      <span className={styles.onboardingCalorieGroup}>
                        <strong className={styles.onboardingKcalValue}>
                          {Math.round(profile.recommendation.caloriesKcal)}
                        </strong>
                        <span className={styles.onboardingKcalUnit}>{t(($) => $.units.kcal)}</span>
                      </span>
                      <span className={styles.onboardingCalorieLabel}>
                        {t(($) => $.profile.calories)}
                      </span>
                    </div>

                    {recommendedShares && (
                      <MacroSplitBar
                        className={styles.onboardingSplitBar}
                        proteinPct={recommendedShares.proteinPct}
                        carbsPct={recommendedShares.carbsPct}
                        fatPct={recommendedShares.fatPct}
                      />
                    )}

                    <dl className={styles.onboardingMacros}>
                      <div>
                        <dt>{t(($) => $.summary.protein)}</dt>
                        <dd>
                          <strong>{profile.recommendation.proteinG}</strong>
                          <span>{t(($) => $.units.g)}</span>
                        </dd>
                      </div>
                      <div>
                        <dt>{t(($) => $.summary.carbs)}</dt>
                        <dd>
                          <strong>{profile.recommendation.carbsG}</strong>
                          <span>{t(($) => $.units.g)}</span>
                        </dd>
                      </div>
                      <div>
                        <dt>{t(($) => $.summary.fat)}</dt>
                        <dd>
                          <strong>{profile.recommendation.fatG}</strong>
                          <span>{t(($) => $.units.g)}</span>
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className={styles.onboardingActions}>
                    <Button
                      type="button"
                      variant="secondary"
                      width="auto"
                      motion="rise"
                      className={styles.raisedAction}
                      disabled={applyingDefault}
                      onClick={openProfile}
                    >
                      {t(($) => $.onboarding.customize)}
                    </Button>
                    <LoadingButton
                      type="button"
                      width="auto"
                      busy={applyingDefault}
                      busyLabel={t(($) => $.onboarding.applying)}
                      disabled={applyingDefault}
                      onClick={() => void applyRecommendedProfile()}
                    >
                      <ArrowButtonContent direction="right" label={t(($) => $.onboarding.apply)} />
                    </LoadingButton>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <div className={styles.workspace}>
          {!isMobile && (
            <div className={styles.primaryColumn} data-layout-item="">
              <div
                ref={(node) => {
                  captureSection.current = node
                  return confirmReveal(node)
                }}
                className={styles.captureSlot}
              >
                {captureContent}
              </div>
            </div>
          )}

          <div className={styles.secondaryColumn} data-layout-item="">
            {isMobile && (
              <div className={styles.mobileViewSwitch}>
                <SegmentedControl
                  label={t(($) => $.mobile.sectionSwitch)}
                  value={mobileTab}
                  options={[
                    {
                      value: 'timeline',
                      label:
                        meals.length > 0
                          ? `${t(($) => $.timeline.title)} · ${meals.length}`
                          : t(($) => $.timeline.title),
                    },
                    {
                      value: 'favorites',
                      label:
                        templateList.length > 0
                          ? `${t(($) => $.templates.title)} · ${templateList.length}`
                          : t(($) => $.templates.title),
                    },
                  ]}
                  onChange={(value) => setMobileTab(value as 'timeline' | 'favorites')}
                />
              </div>
            )}
            {showTimeline && (
              <section
                ref={timelineRef}
                className={
                  isMobile ? `${styles.timeline} ${styles.mobileTabPanel}` : styles.timeline
                }
                data-refreshing={isRefreshingDate || undefined}
                aria-labelledby="nutrition-timeline-title"
                aria-busy={(daily === undefined && !dailyError) || isRefreshingDate}
              >
                <div className={styles.sectionHeading}>
                  <div className={styles.headingWithAccent}>
                    <h2 id="nutrition-timeline-title">{t(($) => $.timeline.title)}</h2>
                  </div>
                  {meals.length > 0 && (
                    <div className={styles.summaryTarget}>
                      <span className={styles.capacityCurrent}>
                        <AnimatedNumber
                          value={meals.length}
                          active={timelineRevealed}
                          duration={480}
                        />
                      </span>
                      <span className={styles.timelineUnit}>{t(($) => $.timeline.countUnit)}</span>
                    </div>
                  )}
                </div>

                {pendingBannerPresence.mounted && (
                  <div
                    className={styles.pendingLogSlot}
                    data-closing={pendingBannerPresence.closing || undefined}
                  >
                    <div className={styles.pendingLogSlotInner}>
                      <div className={styles.pendingLogBanner} role="status" lang={getLocale()}>
                        <span className={styles.pendingLogIconWrap} aria-hidden="true">
                          <JioIcon
                            state="thinking"
                            active={!pendingBannerPresence.closing}
                            className={styles.pendingLogIcon}
                          />
                        </span>
                        <div className={styles.pendingLogCopy}>
                          <span className={styles.pendingLogTitle}>
                            {t(($) => $.composer.backgroundPending)}
                          </span>
                          <span className={styles.pendingLogHint}>
                            {t(($) => $.composer.backgroundPendingHint)}
                          </span>
                        </div>
                        <span className={styles.pendingLogCount}>
                          {t(($) => $.composer.backgroundPendingCount, {
                            count: pendingBannerCount,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {daily === undefined && !dailyError ? (
                  <ul className={styles.mealList} aria-hidden="true">
                    {[0, 1, 2].map((slot) => (
                      <li key={slot} className={`${styles.mealRow} ${styles.rowSkeleton}`}>
                        <div className={styles.mealHeader}>
                          <div className={styles.mealMainStatic}>
                            <div className={styles.skeletonTitleRow}>
                              <span className={styles.skeletonRowTitle}>
                                <Skeleton />
                              </span>
                              <span className={styles.skeletonRowPill}>
                                <Skeleton />
                              </span>
                            </div>
                            <span className={styles.skeletonMacroDeck}>
                              <Skeleton />
                            </span>
                          </div>
                          <div className={styles.mealSide}>
                            <span className={styles.skeletonRowKcal}>
                              <Skeleton />
                            </span>
                            <span className={styles.skeletonRowMeta}>
                              <Skeleton />
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : meals.length === 0 ? (
                  <div className={styles.timelineEmpty}>
                    <svg
                      className={styles.emptyPlateIcon}
                      viewBox="0 0 64 64"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="2.2" />
                      <circle cx="32" cy="32" r="12" stroke="currentColor" strokeWidth="1.4" />
                      <path
                        className={styles.emptyPlateAccent}
                        d="M32 23v18M23 32h18"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <p className={styles.emptyNote}>{t(($) => $.timeline.empty)}</p>
                    <Button
                      type="button"
                      variant="secondary"
                      motion="drop"
                      className={styles.raisedAction}
                      onClick={() => focusCapture(emptyDraft(date, inferDefaultMealType()))}
                    >
                      <AddIcon />
                      {t(($) => $.composer.manual)}
                    </Button>
                  </div>
                ) : (
                  <ul
                    key={daily?.date ?? date}
                    className={styles.mealList}
                    data-dir={dateDirection ?? undefined}
                  >
                    {meals.map((meal, index) => {
                      const expanded = expandedMealId === meal.id
                      const isSavingTemplate = savingTemplateMealId === meal.id
                      const isSavedTemplate = savedTemplateMealIds.includes(meal.id)
                      const shares = macroShares(
                        meal.totals.proteinG,
                        meal.totals.carbsG,
                        meal.totals.fatG,
                      )
                      const summaryBody = (
                        <>
                          <span className={styles.mealTitleLine}>
                            <strong className={styles.mealTitle}>{meal.title}</strong>
                            <span className={styles.mealTypePill}>
                              {t(($) => $.mealTypes[meal.mealType])}
                            </span>
                          </span>
                          <MealMacroDeck
                            proteinG={meal.totals.proteinG}
                            carbsG={meal.totals.carbsG}
                            fatG={meal.totals.fatG}
                            shares={shares}
                          />
                        </>
                      )
                      return (
                        <li
                          key={meal.id}
                          className={styles.mealRow}
                          data-expanded={expanded || undefined}
                          data-expandable={meal.items.length > 0 || undefined}
                          data-busy={isSavingTemplate || undefined}
                          onClick={
                            meal.items.length > 0
                              ? () =>
                                  setMealExpandOverride({
                                    scope: mealExpandScope,
                                    id: expanded ? null : meal.id,
                                  })
                              : undefined
                          }
                        >
                          <div className={styles.mealHeader}>
                            {meal.items.length > 0 ? (
                              <button
                                type="button"
                                className={styles.mealToggle}
                                aria-expanded={expanded}
                                aria-label={t(($) => $.timeline.toggleItems, { name: meal.title })}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  setMealExpandOverride({
                                    scope: mealExpandScope,
                                    id: expanded ? null : meal.id,
                                  })
                                }}
                              >
                                {summaryBody}
                              </button>
                            ) : (
                              <div className={styles.mealMainStatic}>{summaryBody}</div>
                            )}
                            <div className={styles.mealSide}>
                              {meal.items.length > 0 && (
                                <svg
                                  className={styles.chevron}
                                  data-expanded={expanded ? 'true' : undefined}
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="m4 6 4 4 4-4"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                              <div className={styles.mealEnergy}>
                                <div className={styles.mealKcal}>
                                  <span className={styles.sportFigure}>
                                    <AnimatedNumber
                                      value={Math.round(meal.totals.caloriesKcal)}
                                      active={timelineRevealed}
                                      delay={Math.min(index, 5) * 55}
                                      duration={520}
                                    />
                                  </span>
                                  <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
                                </div>
                                <div
                                  className={styles.mealActions}
                                  onClick={(event) => event.stopPropagation()}
                                >
                                  {meal.items.length > 0 && (
                                    <Tooltip
                                      content={
                                        isSavedTemplate
                                          ? t(($) => $.timeline.savedAsTemplateLabel, {
                                              name: meal.title,
                                            })
                                          : t(($) => $.timeline.saveAsTemplate, {
                                              name: meal.title,
                                            })
                                      }
                                    >
                                      <MealFavoriteButton
                                        size="sm"
                                        saved={isSavedTemplate}
                                        busy={isSavingTemplate}
                                        busyLabel={t(($) => $.timeline.savingAsTemplate)}
                                        disabled={savingTemplateMealId !== null}
                                        aria-label={
                                          isSavedTemplate
                                            ? t(($) => $.timeline.savedAsTemplateLabel, {
                                                name: meal.title,
                                              })
                                            : t(($) => $.timeline.saveAsTemplate, {
                                                name: meal.title,
                                              })
                                        }
                                        onClick={() => void saveMealAsFavorite(meal)}
                                      />
                                    </Tooltip>
                                  )}
                                  <EditActionMenu
                                    variant="icon"
                                    targetType="MEAL"
                                    targetId={meal.id}
                                    targetName={meal.title}
                                    timeZone={timeZone}
                                    ariaLabel={t(($) => $.timeline.edit, { name: meal.title })}
                                    tooltip={t(($) => $.timeline.edit, { name: meal.title })}
                                    onManualEdit={() => focusCapture(mealDraft(meal))}
                                  />
                                  <Tooltip
                                    content={t(($) => $.timeline.delete, { name: meal.title })}
                                  >
                                    <CircleDeleteButton
                                      size="sm"
                                      held={deleteOpen && deleteTarget?.id === meal.id}
                                      aria-label={t(($) => $.timeline.delete, { name: meal.title })}
                                      onClick={() => {
                                        setDeleteTarget(meal)
                                        setDeleteOpen(true)
                                      }}
                                    />
                                  </Tooltip>
                                </div>
                              </div>
                              <span className={styles.mealMeta}>
                                <span>{timeLabel(meal.eatenAt)}</span>
                                <span aria-hidden="true">·</span>
                                <span>{t(($) => $.sources[meal.source])}</span>
                                <span aria-hidden="true">·</span>
                                <span>{t(($) => $.oils[meal.oilLevel])}</span>
                              </span>
                            </div>
                          </div>
                          {meal.items.length > 0 && (
                            <div
                              className={styles.mealItemsDrawer}
                              data-open={expanded ? 'true' : undefined}
                              aria-hidden={!expanded || undefined}
                              inert={!expanded || undefined}
                            >
                              <div className={styles.mealItemsDrawerInner}>
                                <ul
                                  className={styles.mealItems}
                                  aria-label={t(($) => $.timeline.itemsLabel, { name: meal.title })}
                                >
                                  {meal.items.map((item, itemIndex) => (
                                    <IngredientNutritionRow
                                      key={item.id ?? itemIndex}
                                      item={item}
                                    />
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )}

            {showFavorites && (
              <section
                ref={favoritesRef}
                className={
                  isMobile ? `${styles.favorites} ${styles.mobileTabPanel}` : styles.favorites
                }
                aria-labelledby="nutrition-favorites-title"
                aria-busy={templates === undefined && !templatesError}
              >
                <div className={styles.sectionHeading}>
                  <div className={styles.headingWithAccent}>
                    <h2 id="nutrition-favorites-title">{t(($) => $.templates.title)}</h2>
                  </div>
                  {templateList.length > 0 && (
                    <div className={styles.capacityReadout}>
                      <span className={styles.capacityCurrent}>
                        <AnimatedNumber
                          value={templateList.length}
                          active={favoritesRevealed}
                          duration={480}
                        />
                      </span>
                      <span className={styles.templateCount}>
                        {t(($) => $.templates.capacityLimit)}
                      </span>
                    </div>
                  )}
                </div>
                {showTemplateFilter && (
                  <div
                    className={`${styles.compactPillGroup} ${styles.favoriteFilterBar}`}
                    role="group"
                    aria-label={t(($) => $.templates.filterLabel)}
                  >
                    <button
                      type="button"
                      className={styles.compactPill}
                      aria-pressed={activeTemplateFilter === 'ALL'}
                      onClick={() => setTemplateMealFilter('ALL')}
                    >
                      {t(($) => $.templates.filterAll)}
                    </button>
                    {availableTemplateMealTypes.map((mealType) => (
                      <button
                        key={mealType}
                        type="button"
                        className={styles.compactPill}
                        aria-pressed={activeTemplateFilter === mealType}
                        onClick={() => setTemplateMealFilter(mealType)}
                      >
                        {t(($) => $.mealTypes[mealType])}
                      </button>
                    ))}
                  </div>
                )}
                {templates === undefined && !templatesError ? (
                  <ul className={styles.favoriteList} aria-hidden="true">
                    {[0, 1, 2].map((slot) => (
                      <li key={slot} className={`${styles.favoriteRow} ${styles.rowSkeleton}`}>
                        <div className={styles.favoriteHeader}>
                          <div className={styles.favoriteMainStatic}>
                            <div className={styles.skeletonTitleRow}>
                              <span className={styles.skeletonRowTitle}>
                                <Skeleton />
                              </span>
                              <span className={styles.skeletonRowPill}>
                                <Skeleton />
                              </span>
                            </div>
                            <span className={styles.skeletonMacroDeck}>
                              <Skeleton />
                            </span>
                          </div>
                          <div className={styles.favoriteSide}>
                            <span className={styles.skeletonRowKcal}>
                              <Skeleton />
                            </span>
                            <span className={styles.skeletonRowMeta}>
                              <Skeleton />
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : templates === undefined ? null : templateList.length === 0 ? (
                  <div className={styles.favoritesEmpty}>
                    <svg
                      className={styles.emptyPlateIcon}
                      viewBox="0 0 64 64"
                      fill="none"
                      aria-hidden="true"
                    >
                      <rect
                        x="15"
                        y="12"
                        width="34"
                        height="40"
                        rx="7"
                        stroke="currentColor"
                        strokeWidth="2.2"
                      />
                      <path
                        d="M24 25h16M24 33h11"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                      <path
                        className={styles.emptyPlateAccent}
                        d="M36 42l3 3 6-7"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <p className={styles.emptyNote}>{t(($) => $.templates.empty)}</p>
                  </div>
                ) : (
                  <ul className={styles.favoriteList}>
                    {visibleTemplates.map((template, index) => {
                      const expanded = expandedTemplateId === template.id
                      const canExpand = template.items.length > 0
                      const isLogging = loggingTemplateId === template.id
                      const shares = macroShares(
                        template.totals.proteinG,
                        template.totals.carbsG,
                        template.totals.fatG,
                      )
                      const summaryBody = (
                        <>
                          <span className={styles.favoriteTitleLine}>
                            <strong className={styles.favoriteTitle}>{template.name}</strong>
                            <span className={styles.mealTypePill}>
                              {t(($) => $.mealTypes[template.defaultMealType])}
                            </span>
                          </span>
                          <MealMacroDeck
                            proteinG={template.totals.proteinG}
                            carbsG={template.totals.carbsG}
                            fatG={template.totals.fatG}
                            shares={shares}
                          />
                        </>
                      )
                      return (
                        <li
                          key={template.id}
                          className={styles.favoriteRow}
                          data-expanded={expanded || undefined}
                          data-expandable={canExpand || undefined}
                          data-busy={isLogging || undefined}
                          onClick={
                            canExpand
                              ? () =>
                                  setTemplateExpandOverride({
                                    scope: templateExpandScope,
                                    id: expanded ? null : template.id,
                                  })
                              : undefined
                          }
                          onMouseEnter={() => {
                            if (!draft) setHoveredTemplate(template)
                          }}
                          onMouseLeave={() =>
                            setHoveredTemplate((current) =>
                              current?.id === template.id ? null : current,
                            )
                          }
                          onFocus={() => {
                            if (!draft) setHoveredTemplate(template)
                          }}
                          onBlur={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget)) {
                              setHoveredTemplate((current) =>
                                current?.id === template.id ? null : current,
                              )
                            }
                          }}
                        >
                          <div className={styles.favoriteHeader}>
                            {canExpand ? (
                              <button
                                type="button"
                                className={styles.favoriteToggle}
                                aria-expanded={expanded}
                                aria-label={t(($) => $.templates.previewToggle, {
                                  name: template.name,
                                })}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  setTemplateExpandOverride({
                                    scope: templateExpandScope,
                                    id: expanded ? null : template.id,
                                  })
                                }}
                              >
                                {summaryBody}
                              </button>
                            ) : (
                              <div className={styles.favoriteMainStatic}>{summaryBody}</div>
                            )}
                            <div className={styles.favoriteSide}>
                              {canExpand && (
                                <svg
                                  className={styles.chevron}
                                  data-expanded={expanded ? 'true' : undefined}
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="m4 6 4 4 4-4"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                              <div className={styles.favoriteEnergy}>
                                <div className={styles.favoriteKcal}>
                                  <span className={styles.sportFigure}>
                                    <AnimatedNumber
                                      value={Math.round(template.totals.caloriesKcal)}
                                      active={favoritesRevealed}
                                      delay={Math.min(index, 5) * 55}
                                      duration={520}
                                    />
                                  </span>
                                  <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
                                </div>
                                <div
                                  className={styles.favoriteActions}
                                  onClick={(event) => event.stopPropagation()}
                                >
                                  <LoadingButton
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    width="compact"
                                    motion="drop"
                                    className={styles.raisedAction}
                                    busy={isLogging}
                                    busyLabel={t(($) => $.templates.logging)}
                                    disabled={loggingTemplateId !== null}
                                    onClick={() => void logFavorite(template)}
                                  >
                                    <AddIcon />
                                    {t(($) => $.templates.log)}
                                  </LoadingButton>
                                  <EditActionMenu
                                    variant="icon"
                                    targetType="MEAL_TEMPLATE"
                                    targetId={template.id}
                                    targetName={template.name}
                                    timeZone={timeZone}
                                    ariaLabel={t(($) => $.templates.adjustAndLog, {
                                      name: template.name,
                                    })}
                                    tooltip={t(($) => $.templates.adjustAndLog, {
                                      name: template.name,
                                    })}
                                    disabled={loggingTemplateId !== null}
                                    onManualEdit={() => focusCapture(templateDraft(template, date))}
                                  />
                                  <Tooltip
                                    content={t(($) => $.templates.delete, { name: template.name })}
                                  >
                                    <CircleDeleteButton
                                      size="sm"
                                      held={
                                        templateDeleteOpen && templateDelete?.id === template.id
                                      }
                                      aria-label={t(($) => $.templates.delete, {
                                        name: template.name,
                                      })}
                                      disabled={loggingTemplateId !== null}
                                      onClick={() => {
                                        setTemplateDelete(template)
                                        setTemplateDeleteOpen(true)
                                      }}
                                    />
                                  </Tooltip>
                                </div>
                              </div>
                              <span className={styles.favoriteMeta}>
                                {canExpand && (
                                  <>
                                    <span>
                                      {t(($) => $.templates.itemsCount, {
                                        count: template.items.length,
                                      })}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span>
                                  {t(($) => $.templates.uses, { count: template.useCount })}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{t(($) => $.oils[template.oilLevel])}</span>
                              </span>
                            </div>
                          </div>

                          {canExpand && (
                            <div
                              className={styles.mealItemsDrawer}
                              data-open={expanded ? 'true' : undefined}
                              aria-hidden={!expanded || undefined}
                              inert={!expanded || undefined}
                              onClick={(event) => event.stopPropagation()}
                            >
                              <div className={styles.mealItemsDrawerInner}>
                                <ul
                                  className={styles.mealItems}
                                  aria-label={t(($) => $.timeline.itemsLabel, {
                                    name: template.name,
                                  })}
                                >
                                  {template.items.map((item, itemIndex) => (
                                    <IngredientNutritionRow
                                      key={item.id ?? itemIndex}
                                      item={item}
                                    />
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      {isMobile && !jio.open && !sheetActive && (
        <Button
          type="button"
          variant="primary"
          motion="drop"
          className={styles.mobileLogFab}
          onClick={openComposerSheet}
        >
          <AddIcon />
          <span>{t(($) => $.mobile.logMeal)}</span>
        </Button>
      )}

      <dialog
        ref={captureDialog}
        className={styles.captureSheet}
        aria-labelledby={captureTitleId}
        onClick={(event) => {
          if (event.target === captureDialog.current && !captureBusy) {
            closeCaptureSheet(true)
          }
        }}
        onCancel={(event) => {
          event.preventDefault()
          if (!captureBusy) closeCaptureSheet(true)
        }}
      >
        <div className={styles.sheetHandleWrap} aria-hidden="true">
          <span className={styles.sheetHandle} />
        </div>
        <div className={styles.captureSheetHeader}>
          <div className={styles.captureSheetTitle}>
            <h2 id={captureTitleId}>
              {draft
                ? draft.id
                  ? t(($) => $.confirm.editTitle)
                  : t(($) => $.confirm.title)
                : t(($) => $.composer.title)}
            </h2>
            <span className={styles.captureSheetDate}>{date}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            shape="circle"
            size="sm"
            disabled={captureBusy}
            aria-label={t(($) => $.mobile.closeSheet)}
            onClick={() => closeCaptureSheet(true)}
          >
            <CloseIcon />
          </Button>
        </div>
        <div className={styles.captureSheetBody}>{isMobile && captureContent}</div>
      </dialog>

      <ConfirmDialog
        open={quickTemplateConfirm !== null}
        title={t(($) => $.composer.quickLogConfirmTitle)}
        description={
          quickTemplateConfirm
            ? t(($) => $.composer.quickLogConfirmDescription, {
                name: quickTemplateConfirm.template.name,
                meal: t(($) => $.mealTypes[quickTemplateConfirm.mealType]),
                calories: Math.round(quickTemplateConfirm.template.totals.caloriesKcal),
              })
            : ''
        }
        confirmLabel={t(($) => $.composer.quickLogConfirmAction)}
        cancelLabel={t(($) => $.confirm.cancel)}
        busy={loggingTemplateId !== null}
        onConfirm={() => {
          if (!quickTemplateConfirm || loggingTemplateId) return
          const target = quickTemplateConfirm
          void logFavorite(target.template, target.mealType).then(() => {
            setQuickTemplateConfirm(null)
          })
        }}
        onCancel={() => {
          if (loggingTemplateId) return
          setQuickTemplateConfirm(null)
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={t(($) => $.timeline.deleteTitle)}
        description={t(($) => $.timeline.deleteDescription)}
        confirmLabel={t(($) => $.timeline.deleteAction)}
        cancelLabel={t(($) => $.confirm.cancel)}
        intent="danger"
        busy={deleting}
        onConfirm={() => void removeMeal()}
        onCancel={() => {
          if (deleting) return
          setDeleteOpen(false)
          setDeleteTarget(undefined)
        }}
      />

      <ConfirmDialog
        open={templateDeleteOpen}
        title={t(($) => $.templates.deleteTitle)}
        description={t(($) => $.templates.deleteDescription)}
        confirmLabel={t(($) => $.timeline.deleteAction)}
        cancelLabel={t(($) => $.confirm.cancel)}
        intent="danger"
        busy={deleting}
        onConfirm={() => void removeFavorite()}
        onCancel={() => {
          if (deleting) return
          setTemplateDeleteOpen(false)
          setTemplateDelete(undefined)
        }}
      />

      <ConfirmDialog
        open={weightDeleteOpen}
        title={t(($) => $.weight.deleteTitle)}
        description={t(($) => $.weight.deleteDescription, { date })}
        confirmLabel={t(($) => $.weight.deleteAction)}
        cancelLabel={t(($) => $.confirm.cancel)}
        intent="danger"
        busy={weightDeleting}
        onConfirm={() => void removeDailyWeight()}
        onCancel={() => {
          if (weightDeleting) return
          setWeightDeleteOpen(false)
        }}
      />

      <dialog
        ref={profileDialog}
        className={styles.profileDialog}
        aria-labelledby={profileTitleId}
        aria-describedby={profileDescId}
        onClick={(event) => {
          if (event.target === profileDialog.current && !profileSaving) {
            setProfileOpen(false)
          }
        }}
        onCancel={(event) => {
          event.preventDefault()
          if (!profileSaving) setProfileOpen(false)
        }}
      >
        {profileForm && (
          <>
            <div className={styles.dialogHeading}>
              <div>
                <h2 id={profileTitleId}>{t(($) => $.profile.title)}</h2>
                <p id={profileDescId}>{t(($) => $.profile.description)}</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                shape="circle"
                disabled={profileSaving}
                aria-label={t(($) => $.profile.close)}
                onClick={() => setProfileOpen(false)}
              >
                <CloseIcon />
              </Button>
            </div>
            <div className={styles.dialogBody}>
              <div className={styles.fieldGroup}>
                <span className={styles.groupLabel}>{t(($) => $.profile.goal)}</span>
                <fieldset className={styles.segmentFieldset} disabled={profileSaving}>
                  <div className={styles.segmentWrap}>
                    <SegmentedControl
                      label={t(($) => $.profile.goal)}
                      value={profileForm.goal}
                      options={GOALS.map((goal) => ({
                        value: goal,
                        label: t(($) => $.profile.goals[goal]),
                      }))}
                      onChange={(goal) =>
                        setProfileForm({
                          ...profileForm,
                          goal: goal as NutritionProfile['goal'],
                        })
                      }
                      variant="option"
                    />
                  </div>
                </fieldset>
              </div>

              <div className={styles.profileGrid}>
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.calories)}
                  unit={t(($) => $.units.kcal)}
                  min={800}
                  max={10000}
                  step={1}
                  disabled={profileSaving}
                  value={profileForm.calories}
                  onValueChange={(calories) => {
                    setProfileForm({ ...profileForm, calories })
                    if (profileError) setProfileError(undefined)
                  }}
                />
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.protein)}
                  unit={t(($) => $.units.g)}
                  min={0}
                  max={1000}
                  step={0.1}
                  disabled={profileSaving}
                  value={profileForm.protein}
                  onValueChange={(protein) => {
                    setProfileForm({ ...profileForm, protein })
                    if (profileError) setProfileError(undefined)
                  }}
                />
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.carbs)}
                  unit={t(($) => $.units.g)}
                  min={0}
                  max={2000}
                  step={0.1}
                  disabled={profileSaving}
                  value={profileForm.carbs}
                  onValueChange={(carbs) => {
                    setProfileForm({ ...profileForm, carbs })
                    if (profileError) setProfileError(undefined)
                  }}
                />
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.fat)}
                  unit={t(($) => $.units.g)}
                  min={0}
                  max={1000}
                  step={0.1}
                  disabled={profileSaving}
                  value={profileForm.fat}
                  onValueChange={(fat) => {
                    setProfileForm({ ...profileForm, fat })
                    if (profileError) setProfileError(undefined)
                  }}
                />
              </div>

              {profileMacroCheck && (
                <div className={styles.profileMacroSummary}>
                  <div className={styles.profileMacroHeader}>
                    <span>
                      {t(($) => $.profile.macroEstimate)}{' '}
                      <strong>
                        {profileMacroCheck.estimatedKcal} {t(($) => $.units.kcal)}
                      </strong>
                    </span>
                    {profileCalorieGap !== null && (
                      <span
                        className={styles.profileMacroGap}
                        data-match={Math.abs(profileCalorieGap) <= 30 || undefined}
                      >
                        {Math.abs(profileCalorieGap) <= 30
                          ? t(($) => $.profile.macroMatch)
                          : t(($) => $.profile.macroGap, {
                              delta:
                                profileCalorieGap > 0
                                  ? `+${profileCalorieGap}`
                                  : String(profileCalorieGap),
                            })}
                      </span>
                    )}
                  </div>
                  <div className={styles.macroLegend}>
                    <span className={styles.macroLegendItem}>
                      <span
                        className={styles.macroLegendSwatch}
                        data-macro="protein"
                        aria-hidden="true"
                      />
                      <span>{t(($) => $.summary.protein)}</span>
                      <strong>{profileMacroCheck.proteinPct}%</strong>
                    </span>
                    <span className={styles.macroLegendItem}>
                      <span
                        className={styles.macroLegendSwatch}
                        data-macro="carbs"
                        aria-hidden="true"
                      />
                      <span>{t(($) => $.summary.carbs)}</span>
                      <strong>{profileMacroCheck.carbsPct}%</strong>
                    </span>
                    <span className={styles.macroLegendItem}>
                      <span
                        className={styles.macroLegendSwatch}
                        data-macro="fat"
                        aria-hidden="true"
                      />
                      <span>{t(($) => $.summary.fat)}</span>
                      <strong>{profileMacroCheck.fatPct}%</strong>
                    </span>
                  </div>
                  <MacroSplitBar
                    className={styles.confirmMacroBar}
                    proteinPct={profileMacroCheck.proteinPct}
                    carbsPct={profileMacroCheck.carbsPct}
                    fatPct={profileMacroCheck.fatPct}
                  />
                </div>
              )}

              <div className={styles.dialogSwitchRow}>
                <div className={styles.dialogSwitchCopy}>
                  <label htmlFor={bonusSwitchId}>{t(($) => $.profile.bonus)}</label>
                  <p id={bonusDescId} className={styles.sectionNote}>
                    {t(($) => $.profile.bonusHint)}
                  </p>
                </div>
                <Switch
                  id={bonusSwitchId}
                  aria-describedby={bonusDescId}
                  checked={profileForm.bonus}
                  disabled={profileSaving}
                  onCheckedChange={(checked) => setProfileForm({ ...profileForm, bonus: checked })}
                />
              </div>

              {profile?.recommendation && (
                <div className={styles.recommendation}>
                  <div className={styles.recommendationBody}>
                    <span className={styles.recommendationTitle}>
                      {t(($) => $.profile.recommendedTitle)}
                    </span>
                    <dl className={styles.recommendationMetrics}>
                      <div className={styles.recommendationMetric}>
                        <dt>{t(($) => $.confirm.calories)}</dt>
                        <dd>
                          <strong>{profile.recommendation.caloriesKcal}</strong>
                          <span>{t(($) => $.units.kcal)}</span>
                        </dd>
                      </div>
                      <div className={styles.recommendationMetric}>
                        <dt>{t(($) => $.summary.protein)}</dt>
                        <dd>
                          <strong>{profile.recommendation.proteinG}</strong>
                          <span>{t(($) => $.units.g)}</span>
                        </dd>
                      </div>
                      <div className={styles.recommendationMetric}>
                        <dt>{t(($) => $.summary.carbs)}</dt>
                        <dd>
                          <strong>{profile.recommendation.carbsG}</strong>
                          <span>{t(($) => $.units.g)}</span>
                        </dd>
                      </div>
                      <div className={styles.recommendationMetric}>
                        <dt>{t(($) => $.summary.fat)}</dt>
                        <dd>
                          <strong>{profile.recommendation.fatG}</strong>
                          <span>{t(($) => $.units.g)}</span>
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <Button
                    type="button"
                    variant="brand-outline"
                    size="sm"
                    motion="rise"
                    className={styles.raisedAction}
                    disabled={profileSaving}
                    onClick={useRecommendation}
                  >
                    {t(($) => $.profile.recommendation)}
                  </Button>
                </div>
              )}

              {adaptiveProfile?.recommendedTargets &&
                adaptiveProfile.estimatedTdeeKcal !== null && (
                  <div className={styles.recommendation} data-adaptive="true">
                    <span>
                      <GlossaryText
                        text={t(($) => $.profile.adaptiveBasis, {
                          intake: adaptiveProfile.averageIntakeKcal ?? '—',
                          delta:
                            adaptiveProfile.trendChangeKg !== null
                              ? `${adaptiveProfile.trendChangeKg > 0 ? '+' : ''}${adaptiveProfile.trendChangeKg}`
                              : '—',
                          tdee: adaptiveProfile.estimatedTdeeKcal,
                          confidence: t(
                            ($) => $.confidence[adaptiveProfile.confidence ?? 'MEDIUM'],
                          ),
                        })}
                      />
                    </span>
                    <Button
                      type="button"
                      variant="brand-outline"
                      size="sm"
                      motion="rise"
                      className={styles.raisedAction}
                      disabled={profileSaving}
                      onClick={useAdaptiveRecommendation}
                    >
                      {t(($) => $.profile.applyAdaptive, {
                        calories: (
                          adaptiveProfile.recommendedByGoal?.[
                            profileForm?.goal ?? adaptiveProfile.goal
                          ] ?? adaptiveProfile.recommendedTargets
                        ).caloriesKcal,
                      })}
                    </Button>
                  </div>
                )}

              {profileError && (
                <p className={styles.composerError} role="alert">
                  {profileError}
                </p>
              )}
            </div>
            <div className={styles.dialogActions}>
              <Button
                type="button"
                variant="secondary"
                width="auto"
                motion="rise"
                className={styles.raisedAction}
                disabled={profileSaving}
                onClick={() => setProfileOpen(false)}
              >
                {t(($) => $.profile.close)}
              </Button>
              <LoadingButton
                type="button"
                width="auto"
                busy={profileSaving}
                busyLabel={t(($) => $.profile.saving)}
                disabled={profileSaving}
                onClick={() => void commitProfile()}
              >
                <ArrowButtonContent direction="right" label={t(($) => $.profile.save)} />
              </LoadingButton>
            </div>
          </>
        )}
      </dialog>
    </Shell>
  )
}
