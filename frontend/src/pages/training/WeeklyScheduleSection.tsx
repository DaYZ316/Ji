import {
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PULL_REFRESH_EVENT } from '@/shared/lib/pageRefresh'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { useJio } from '@/shared/jio/context'
import { EditActionMenu } from '@/shared/jio/aiEdit/EditActionMenu'
import { CircleEditButton } from '@/shared/ui/CircleEditButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { workoutRoute } from '@/shared/training/currentWorkout'
import {
  applyProgression,
  createScheduleDraft,
  currentScheduleTimeZone,
  dayOfWeekKey,
  deleteWeeklySchedule,
  dismissProgression,
  dispatchWeeklyScheduleUpdated,
  fetchLatestProgression,
  type Muscle,
  saveWeeklySchedule,
  swapScheduleDays,
  validateScheduleDraft,
  type WeeklyProgressionView,
  type WeeklyScheduleDayView,
  type WeeklyScheduleDraft,
  type WeeklyScheduleView,
  weeklySchedulePath,
} from '@/shared/training/weeklySchedule'
import { WeeklyProgressionCard } from '@/shared/training/WeeklyProgressionCard'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { TextButton, TextButtonLink } from '@/shared/ui/TextButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useAnimatedNumber } from '@/shared/ui/useAnimatedNumber'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { type PlanSummary, type Stamp, stamp } from './api'
import { PlanPreviewLineup } from './PlanPreview'
import { calendarDate, localDay } from './historyCalendar'
import { planDetailRoute } from './planRoutes'
import { usePageExitWarning } from './usePageExitWarning'
import { useTrainingResource } from './useTrainingResource'
import styles from './WeeklyScheduleSection.module.css'

type WorkoutControls = {
  activeWorkout?: { id: string; name: string }
  busy: boolean
  reason?: string
  starting?: string
  start: (plan: Pick<PlanSummary, 'id' | 'name' | 'version' | 'exerciseCount'>) => void
}

type StageDirection = 'forward' | 'backward' | 'none'

function laneNumber(dayOfWeek: number) {
  return String(dayOfWeek).padStart(2, '0')
}

function setPillarHoverOrigin(event: PointerEvent<HTMLButtonElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--pillar-hover-x', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--pillar-hover-y', `${event.clientY - rect.top}px`)
}

function setPillarFocusOrigin(event: FocusEvent<HTMLButtonElement>) {
  if (event.currentTarget.matches(':focus-visible')) {
    event.currentTarget.style.setProperty('--pillar-hover-x', '50%')
    event.currentTarget.style.setProperty('--pillar-hover-y', '50%')
  }
}

function muscleDisplayName(muscle: Muscle, t: ReturnType<typeof useTranslation<'training'>>['t']) {
  switch (muscle) {
    case 'CHEST':
      return t(($) => $.muscles.CHEST)
    case 'BACK':
      return t(($) => $.muscles.BACK)
    case 'SHOULDERS':
      return t(($) => $.muscles.SHOULDERS)
    case 'BICEPS':
      return t(($) => $.muscles.BICEPS)
    case 'TRICEPS':
      return t(($) => $.muscles.TRICEPS)
    case 'FOREARMS':
      return t(($) => $.muscles.FOREARMS)
    case 'GLUTES':
      return t(($) => $.muscles.GLUTES)
    case 'QUADRICEPS':
      return t(($) => $.muscles.QUADRICEPS)
    case 'HAMSTRINGS':
      return t(($) => $.muscles.HAMSTRINGS)
    case 'CALVES':
      return t(($) => $.muscles.CALVES)
    case 'CORE':
      return t(($) => $.muscles.CORE)
    case 'ADDUCTORS':
      return t(($) => $.muscles.ADDUCTORS)
    case 'ABDUCTORS':
      return t(($) => $.muscles.ABDUCTORS)
    case 'FULL_BODY':
      return t(($) => $.muscles.FULL_BODY)
    case 'NECK':
      return t(($) => $.muscles.NECK)
  }
}

export function WeeklyScheduleSection({
  plans,
  plansLoaded,
  workout,
  onPlansRefresh,
  onQuickLog,
}: {
  plans: PlanSummary[]
  plansLoaded: boolean
  workout: WorkoutControls
  onPlansRefresh: () => void
  onQuickLog?: (plan: PlanSummary, initialDate: string) => void
}) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const jio = useJio()
  const toast = useToast()
  const timeZone = currentScheduleTimeZone()
  const schedule = useTrainingResource<WeeklyScheduleView>(weeklySchedulePath(timeZone))
  const [selectedDow, setSelectedDow] = useState<number>()
  const [stageDirection, setStageDirection] = useState<StageDirection>('none')
  const [editing, setEditing] = useState(false)
  const [editingDow, setEditingDow] = useState<number>(1)
  const [editorDirection, setEditorDirection] = useState<StageDirection>('none')
  const [draft, setDraft] = useState<WeeklyScheduleDraft>(() => createScheduleDraft())
  const [baseline, setBaseline] = useState<WeeklyScheduleDraft>(() => createScheduleDraft())
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<ErrorDescription>()
  const [clearOpen, setClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [swapMode, setSwapMode] = useState(false)
  const [swapSourceDow, setSwapSourceDow] = useState<number>()
  const [swapping, setSwapping] = useState(false)
  const [swappedPair, setSwappedPair] = useState<[number, number] | null>(null)
  const [progression, setProgression] = useState<WeeklyProgressionView | null>(null)
  const [progressionApplying, setProgressionApplying] = useState(false)
  const [progressionDismissing, setProgressionDismissing] = useState(false)
  const saveAttempt = useRef<Stamp | null>(null)
  const clearAttempt = useRef<Stamp | null>(null)
  const writeAbort = useRef<AbortController | null>(null)
  const swapTimer = useRef<number | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const pillarRefs = useRef<Array<HTMLButtonElement | null>>([])
  const editorTabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const fieldErrors = useFieldErrors(['name', 'days'])
  useErrorNotification('training-schedule-save', saveError, 'save')

  const refreshProgression = useCallback((signal?: AbortSignal) => {
    fetchLatestProgression(currentScheduleTimeZone(), signal)
      .then((value) => {
        if (!signal?.aborted) setProgression(value)
      })
      .catch(() => undefined)
  }, [])

  const refreshAll = useCallback(() => {
    schedule.refresh()
    onPlansRefresh()
    refreshProgression()
  }, [schedule, onPlansRefresh, refreshProgression])

  useEffect(() => {
    const controller = new AbortController()
    refreshProgression(controller.signal)
    return () => controller.abort()
  }, [refreshProgression])

  useEffect(() => {
    const onSchedule = () => {
      schedule.refresh()
      refreshProgression()
    }
    const onWorkout = () => {
      schedule.refresh()
      refreshProgression()
    }
    const onRefresh = () => {
      refreshProgression()
    }
    window.addEventListener('ji:schedule-updated', onSchedule)
    window.addEventListener('ji:workout-updated', onWorkout)
    window.addEventListener('ji:agent-data-updated', onRefresh)
    window.addEventListener(PULL_REFRESH_EVENT, onRefresh)
    return () => {
      window.removeEventListener('ji:schedule-updated', onSchedule)
      window.removeEventListener('ji:workout-updated', onWorkout)
      window.removeEventListener('ji:agent-data-updated', onRefresh)
      window.removeEventListener(PULL_REFRESH_EVENT, onRefresh)
    }
  }, [schedule, refreshProgression])

  async function handleApplyProgression(item: WeeklyProgressionView) {
    if (progressionApplying || progressionDismissing) return
    setProgressionApplying(true)
    try {
      const updated = await applyProgression(item.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: item.version,
      })
      setProgression(updated)
      toast.show({
        id: 'weekly-progression-applied',
        tone: 'success',
        title: (
          <LocalizedText ns="training">
            {(translate) => translate(($) => $.weekly.progression.applied)}
          </LocalizedText>
        ),
      })
      refreshAll()
    } catch (reason: unknown) {
      setSaveError(describeError(reason))
    } finally {
      setProgressionApplying(false)
    }
  }

  async function handleDismissProgression(item: WeeklyProgressionView) {
    if (progressionApplying || progressionDismissing) return
    setProgressionDismissing(true)
    try {
      const updated = await dismissProgression(item.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: item.version,
      })
      setProgression(updated)
    } catch (reason: unknown) {
      setSaveError(describeError(reason))
    } finally {
      setProgressionDismissing(false)
    }
  }

  useEffect(
    () => () => {
      writeAbort.current?.abort()
      if (swapTimer.current !== null) window.clearTimeout(swapTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!swapMode) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !swapping) {
        setSwapMode(false)
        setSwapSourceDow(undefined)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [swapMode, swapping])

  const currentSchedule = schedule.data
  const activeDow = selectedDow ?? currentSchedule?.todayDayOfWeek ?? 1
  const selectedDay =
    currentSchedule?.days.find((day) => day.dayOfWeek === activeDow) ?? currentSchedule?.days[0]

  const animatedCompleted = useAnimatedNumber(currentSchedule?.completedTrainingDays ?? 0, 380)
  const plannedCount = currentSchedule?.plannedTrainingDays ?? 0

  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(baseline)
  usePageExitWarning(
    dirty,
    t(($) => $.weekly.leaveWarning),
  )

  const plansById = useMemo(() => new Map(plans.map((plan) => [plan.id, plan])), [plans])
  const selectablePlans = useMemo(() => plans.filter((plan) => plan.exerciseCount > 0), [plans])

  const weeklyMuscleSummary = useMemo(() => {
    if (!currentSchedule?.exists) return []
    const counts = new Map<Muscle, number>()
    for (const day of currentSchedule.days) {
      if (day.dayType !== 'TRAINING') continue
      for (const muscle of day.targetMuscles) {
        counts.set(muscle, (counts.get(muscle) ?? 0) + 1)
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [currentSchedule])

  const selectPillar = useCallback(
    (nextDow: number) => {
      if (nextDow === activeDow) return
      setStageDirection(nextDow > activeDow ? 'forward' : 'backward')
      setSelectedDow(nextDow)
    },
    [activeDow],
  )

  const selectEditorDay = useCallback(
    (nextDow: number) => {
      if (nextDow === editingDow) return
      setEditorDirection(nextDow > editingDow ? 'forward' : 'backward')
      setEditingDow(nextDow)
    },
    [editingDow],
  )

  function openEditor(focusDow?: number) {
    const next = createScheduleDraft(currentSchedule)
    if (!next.name && plans.length > 0) {
      next.name = t(($) => $.weekly.defaultName)
    }
    setSwapMode(false)
    setSwapSourceDow(undefined)
    setDraft(next)
    setBaseline(next)
    fieldErrors.clear()
    setSaveError(undefined)
    saveAttempt.current = null
    setEditorDirection('none')
    setEditingDow(focusDow ?? activeDow)
    setEditing(true)
    requestAnimationFrame(() => {
      if (focusDow) {
        document.getElementById('schedule-editor-day-panel')?.focus({ preventScroll: true })
      } else {
        nameInputRef.current?.focus({ preventScroll: true })
      }
    })
  }

  function closeEditor() {
    if (saving) return
    setEditing(false)
    fieldErrors.clear()
    setSaveError(undefined)
    saveAttempt.current = null
  }

  async function handleQuickSwap(fromDow: number, toDow: number) {
    if (!currentSchedule?.exists || swapping || fromDow === toDow) return
    const nextDraft = createScheduleDraft(currentSchedule)
    const swappedDays = swapScheduleDays(nextDraft.days, fromDow, toDow)
    const attempt = stamp(currentSchedule.version)
    const controller = new AbortController()
    writeAbort.current = controller
    setSwapping(true)
    setSaveError(undefined)

    try {
      await saveWeeklySchedule(
        {
          ...attempt,
          name: nextDraft.name.trim(),
          notes: nextDraft.notes.trim(),
          days: swappedDays.map((day) => ({
            ...day,
            planId: day.dayType === 'TRAINING' ? day.planId : null,
            label: day.label.trim(),
            notes: day.notes.trim(),
          })),
        },
        controller.signal,
      )
      if (controller.signal.aborted) return
      setSwapSourceDow(undefined)
      selectPillar(toDow)
      setSwappedPair([fromDow, toDow])
      if (swapTimer.current !== null) window.clearTimeout(swapTimer.current)
      swapTimer.current = window.setTimeout(() => setSwappedPair(null), 700)
      toast.show({
        id: 'weekly-schedule-swapped',
        tone: 'success',
        title: (
          <LocalizedText ns="training">
            {(translate) =>
              translate(($) => $.weekly.quickSwapDone, {
                from: translate(($) => $.weekly.days[dayOfWeekKey(fromDow)]),
                to: translate(($) => $.weekly.days[dayOfWeekKey(toDow)]),
              })
            }
          </LocalizedText>
        ),
      })
      dispatchWeeklyScheduleUpdated()
      refreshAll()
    } catch (error: unknown) {
      if (!controller.signal.aborted) {
        setSaveError(describeError(error))
        schedule.refresh()
      }
    } finally {
      if (writeAbort.current === controller) writeAbort.current = null
      if (!controller.signal.aborted) setSwapping(false)
    }
  }

  function handlePillarClick(dayOfWeek: number) {
    if (swapping) return
    if (!swapMode) {
      selectPillar(dayOfWeek)
      return
    }
    if (swapSourceDow == null) {
      setSwapSourceDow(dayOfWeek)
      selectPillar(dayOfWeek)
      return
    }
    if (swapSourceDow === dayOfWeek) {
      setSwapSourceDow(undefined)
      return
    }
    void handleQuickSwap(swapSourceDow, dayOfWeek)
  }

  function handlePillarKeyDown(event: KeyboardEvent<HTMLButtonElement>, dayOfWeek: number) {
    let targetDow: number | null = null
    if (event.key === 'ArrowRight') targetDow = dayOfWeek === 7 ? 1 : dayOfWeek + 1
    else if (event.key === 'ArrowLeft') targetDow = dayOfWeek === 1 ? 7 : dayOfWeek - 1
    else if (event.key === 'Home') targetDow = 1
    else if (event.key === 'End') targetDow = 7
    if (targetDow === null) return
    event.preventDefault()
    if (!swapMode) {
      selectPillar(targetDow)
    }
    pillarRefs.current[targetDow - 1]?.focus()
  }

  function handleEditorTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, dayOfWeek: number) {
    let targetDow: number | null = null
    if (event.key === 'ArrowRight') targetDow = dayOfWeek === 7 ? 1 : dayOfWeek + 1
    else if (event.key === 'ArrowLeft') targetDow = dayOfWeek === 1 ? 7 : dayOfWeek - 1
    else if (event.key === 'Home') targetDow = 1
    else if (event.key === 'End') targetDow = 7
    if (targetDow === null) return
    event.preventDefault()
    selectEditorDay(targetDow)
    editorTabRefs.current[targetDow - 1]?.focus()
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    fieldErrors.clear()
    const check = validateScheduleDraft(draft)
    if (!check.ok) {
      if (check.reason === 'NAME_REQUIRED') {
        fieldErrors.set('name', { kind: 'local', key: 'required' })
        nameInputRef.current?.focus()
        return
      }
      fieldErrors.set('days', {
        kind: 'local',
        key: 'required',
      })
      if (check.dayOfWeek) {
        selectEditorDay(check.dayOfWeek)
        requestAnimationFrame(() => {
          document.getElementById('schedule-editor-day-panel')?.focus({ preventScroll: true })
        })
      }
      return
    }

    const version = currentSchedule?.exists ? currentSchedule.version : 0
    const attempt = saveAttempt.current ?? stamp(version)
    saveAttempt.current = attempt
    const controller = new AbortController()
    writeAbort.current = controller
    setSaving(true)
    setSaveError(undefined)

    try {
      await saveWeeklySchedule(
        {
          ...attempt,
          name: draft.name.trim(),
          notes: draft.notes.trim(),
          days: draft.days.map((day) => ({
            ...day,
            planId: day.dayType === 'TRAINING' ? day.planId : null,
            label: day.label.trim(),
            notes: day.notes.trim(),
          })),
        },
        controller.signal,
      )
      if (controller.signal.aborted) return
      saveAttempt.current = null
      setEditing(false)
      setSelectedDow(editingDow)
      toast.show({
        id: 'weekly-schedule-saved',
        tone: 'success',
        title: (
          <LocalizedText ns="training">
            {(translate) => translate(($) => $.weekly.saved)}
          </LocalizedText>
        ),
      })
      dispatchWeeklyScheduleUpdated()
      refreshAll()
    } catch (error: unknown) {
      if (!controller.signal.aborted) {
        setSaveError(describeError(error))
        saveAttempt.current = null
        schedule.refresh()
      }
    } finally {
      if (writeAbort.current === controller) writeAbort.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  async function handleClear() {
    if (!currentSchedule?.exists || clearing) return
    const attempt = clearAttempt.current ?? stamp(currentSchedule.version)
    clearAttempt.current = attempt
    const controller = new AbortController()
    writeAbort.current = controller
    setClearing(true)
    setSaveError(undefined)

    try {
      await deleteWeeklySchedule(attempt, controller.signal)
      if (controller.signal.aborted) return
      clearAttempt.current = null
      setClearOpen(false)
      setEditing(false)
      setSwapMode(false)
      setSwapSourceDow(undefined)
      toast.show({
        id: 'weekly-schedule-cleared',
        tone: 'success',
        title: (
          <LocalizedText ns="training">
            {(translate) => translate(($) => $.weekly.cleared)}
          </LocalizedText>
        ),
      })
      dispatchWeeklyScheduleUpdated()
      schedule.refresh()
    } catch (error: unknown) {
      if (!controller.signal.aborted) {
        setSaveError(describeError(error))
        clearAttempt.current = null
        schedule.refresh()
      }
    } finally {
      if (writeAbort.current === controller) writeAbort.current = null
      if (!controller.signal.aborted) setClearing(false)
    }
  }

  const nextTrainingDay = useMemo(() => {
    if (!currentSchedule?.exists || !selectedDay) return undefined
    for (let offset = 1; offset <= 7; offset++) {
      const dow = ((selectedDay.dayOfWeek - 1 + offset) % 7) + 1
      const candidate = currentSchedule.days.find((day) => day.dayOfWeek === dow)
      if (
        candidate &&
        candidate.dayType === 'TRAINING' &&
        !candidate.planMissing &&
        candidate.planId
      ) {
        return candidate
      }
    }
    return undefined
  }, [currentSchedule, selectedDay])

  const activeEditorDay = draft.days.find((day) => day.dayOfWeek === editingDow) ?? draft.days[0]

  return (
    <>
      <LoadingRegion
        pending={!schedule.loaded || !plansLoaded}
        label={t(($) => $.weekly.loading)}
        fallback={<WeeklyScheduleSkeleton aiEnabled={jio.aiEnabled} />}
      >
        {editing ? (
          <form className={styles.editor} onSubmit={(event) => void handleSave(event)} noValidate>
            <header className={styles.editorHeader}>
              <div className={styles.editorHeading}>
                <h2>
                  {currentSchedule?.exists
                    ? t(($) => $.weekly.editTitle)
                    : t(($) => $.weekly.createTitle)}
                </h2>
                <p className={styles.editorHint}>{t(($) => $.weekly.editorDayHint)}</p>
              </div>
              <div className={styles.editorHeaderActions}>
                <TextButton type="button" disabled={saving} onClick={closeEditor}>
                  {common(($) => $.picker.cancel)}
                </TextButton>
                <LoadingButton
                  type="submit"
                  width="auto"
                  busy={saving}
                  busyLabel={t(($) => $.weekly.saving)}
                  disabled={saving}
                >
                  <ArrowButtonContent direction="right" label={t(($) => $.weekly.save)} />
                </LoadingButton>
              </div>
            </header>

            {selectablePlans.length === 0 && (
              <p className={styles.editorNotice}>{t(($) => $.weekly.noSelectablePlans)}</p>
            )}

            <div className={styles.editorBasics}>
              <div>
                <FloatingField label={t(($) => $.weekly.nameLabel)}>
                  <input
                    ref={nameInputRef}
                    required
                    maxLength={100}
                    value={draft.name}
                    placeholder={t(($) => $.weekly.namePlaceholder)}
                    onChange={(event) => {
                      fieldErrors.clear('name')
                      setDraft((prev) => ({ ...prev, name: event.target.value }))
                    }}
                    {...fieldErrors.props('name')}
                  />
                </FloatingField>
                <FieldFeedback name="name" error={fieldErrors.fields.name} />
              </div>
              <div>
                <FloatingField label={t(($) => $.weekly.notesLabel)}>
                  <input
                    maxLength={2000}
                    value={draft.notes}
                    placeholder={t(($) => $.weekly.notesPlaceholder)}
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, notes: event.target.value }))
                    }
                  />
                </FloatingField>
              </div>
            </div>

            {fieldErrors.fields.days && (
              <p className={styles.editorError} role="alert">
                {t(($) => $.weekly.validationDays)}
              </p>
            )}

            <div
              className={styles.editorRail}
              role="tablist"
              aria-label={t(($) => $.weekly.cadenceLabel)}
            >
              {draft.days.map((day) => {
                const key = dayOfWeekKey(day.dayOfWeek)
                const isSelected = day.dayOfWeek === activeEditorDay.dayOfWeek
                const isToday = currentSchedule?.todayDayOfWeek === day.dayOfWeek
                const linkedPlan = day.planId ? plansById.get(day.planId) : undefined
                const needsPlan = day.dayType === 'TRAINING' && !day.planId
                return (
                  <button
                    key={day.dayOfWeek}
                    ref={(node) => {
                      editorTabRefs.current[day.dayOfWeek - 1] = node
                    }}
                    type="button"
                    role="tab"
                    tabIndex={isSelected ? 0 : -1}
                    aria-selected={isSelected}
                    className={styles.editorPillar}
                    data-selected={isSelected || undefined}
                    data-kind={day.dayType}
                    data-today={isToday || undefined}
                    data-error={needsPlan || undefined}
                    onPointerEnter={setPillarHoverOrigin}
                    onFocus={setPillarFocusOrigin}
                    onClick={() => selectEditorDay(day.dayOfWeek)}
                    onKeyDown={(event) => handleEditorTabKeyDown(event, day.dayOfWeek)}
                  >
                    <span className={styles.editorPillarTop}>
                      <span className={styles.railIndex}>{laneNumber(day.dayOfWeek)}</span>
                      <span className={styles.railDayFull}>{t(($) => $.weekly.days[key])}</span>
                      <span className={styles.railDayShort}>
                        {t(($) => $.weekly.dayShort[key])}
                      </span>
                    </span>
                    <span className={styles.editorPillarSummary}>
                      {day.dayType === 'REST'
                        ? day.label || t(($) => $.weekly.restShort)
                        : day.label || linkedPlan?.name || t(($) => $.weekly.choosePlan)}
                    </span>
                  </button>
                )
              })}
            </div>

            {activeEditorDay && (
              <section
                key={activeEditorDay.dayOfWeek}
                id="schedule-editor-day-panel"
                tabIndex={-1}
                className={styles.editorFocusCard}
                data-direction={editorDirection}
                aria-label={t(($) => $.weekly.days[dayOfWeekKey(activeEditorDay.dayOfWeek)])}
              >
                <div className={styles.editorFocusTop}>
                  <div className={styles.editorDayIdentity}>
                    <span className={styles.editorDayFigure} aria-hidden="true">
                      {laneNumber(activeEditorDay.dayOfWeek)}
                    </span>
                    <h3 className={styles.editorDayTitle}>
                      <span>
                        {t(($) => $.weekly.days[dayOfWeekKey(activeEditorDay.dayOfWeek)])}
                      </span>
                      {currentSchedule?.todayDayOfWeek === activeEditorDay.dayOfWeek && (
                        <span className={styles.todayMark}>{t(($) => $.weekly.today)}</span>
                      )}
                    </h3>
                  </div>
                  <div className={styles.editorDayControls}>
                    <SegmentedControl
                      label={t(($) => $.weekly.days[dayOfWeekKey(activeEditorDay.dayOfWeek)])}
                      value={activeEditorDay.dayType}
                      options={[
                        { value: 'TRAINING', label: t(($) => $.weekly.trainingDay) },
                        { value: 'REST', label: t(($) => $.weekly.restDay) },
                      ]}
                      onChange={(nextType) => {
                        fieldErrors.clear('days')
                        setDraft((prev) => ({
                          ...prev,
                          days: prev.days.map((item) =>
                            item.dayOfWeek === activeEditorDay.dayOfWeek
                              ? {
                                  ...item,
                                  dayType: nextType as 'TRAINING' | 'REST',
                                  planId:
                                    nextType === 'TRAINING'
                                      ? (item.planId ?? selectablePlans[0]?.id ?? null)
                                      : null,
                                }
                              : item,
                          ),
                        }))
                      }}
                    />
                    <div className={styles.swapSelect}>
                      <SearchSelect
                        aria-label={t(($) => $.weekly.swapWithDay, {
                          day: t(($) => $.weekly.days[dayOfWeekKey(activeEditorDay.dayOfWeek)]),
                        })}
                        selectedLabel={t(($) => $.weekly.swap)}
                        value=""
                        disabled={saving}
                        onChange={(event) => {
                          const targetDow = Number(event.target.value)
                          if (!targetDow) return
                          setDraft((prev) => ({
                            ...prev,
                            days: swapScheduleDays(prev.days, activeEditorDay.dayOfWeek, targetDow),
                          }))
                        }}
                      >
                        <option value="">{t(($) => $.weekly.swapPlaceholder)}</option>
                        {draft.days
                          .filter((candidate) => candidate.dayOfWeek !== activeEditorDay.dayOfWeek)
                          .map((candidate) => (
                            <option key={candidate.dayOfWeek} value={candidate.dayOfWeek}>
                              {t(($) => $.weekly.days[dayOfWeekKey(candidate.dayOfWeek)])}
                            </option>
                          ))}
                      </SearchSelect>
                    </div>
                  </div>
                </div>

                <div className={styles.editorDayFields}>
                  {activeEditorDay.dayType === 'TRAINING' && (
                    <div className={styles.editorFieldWide}>
                      <SearchSelect
                        aria-label={t(($) => $.weekly.selectPlanForDay, {
                          day: t(($) => $.weekly.days[dayOfWeekKey(activeEditorDay.dayOfWeek)]),
                        })}
                        value={activeEditorDay.planId ?? ''}
                        disabled={saving || selectablePlans.length === 0}
                        selectedLabel={(() => {
                          const linkedPlan = activeEditorDay.planId
                            ? plansById.get(activeEditorDay.planId)
                            : undefined
                          return linkedPlan
                            ? `${linkedPlan.name} (${t(($) => $.planExerciseCount, { count: linkedPlan.exerciseCount })})`
                            : t(($) => $.weekly.choosePlan)
                        })()}
                        onChange={(event) => {
                          fieldErrors.clear('days')
                          const nextPlanId = event.target.value || null
                          setDraft((prev) => ({
                            ...prev,
                            days: prev.days.map((item) =>
                              item.dayOfWeek === activeEditorDay.dayOfWeek
                                ? { ...item, planId: nextPlanId }
                                : item,
                            ),
                          }))
                        }}
                      >
                        <option value="">{t(($) => $.weekly.choosePlan)}</option>
                        {selectablePlans.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name} (
                            {t(($) => $.planExerciseCount, { count: plan.exerciseCount })})
                          </option>
                        ))}
                      </SearchSelect>
                    </div>
                  )}
                  <FloatingField label={t(($) => $.weekly.dayLabel)}>
                    <input
                      maxLength={60}
                      value={activeEditorDay.label}
                      placeholder={
                        activeEditorDay.dayType === 'TRAINING'
                          ? t(($) => $.weekly.dayLabelTrainingPlaceholder)
                          : t(($) => $.weekly.dayLabelRestPlaceholder)
                      }
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          days: prev.days.map((item) =>
                            item.dayOfWeek === activeEditorDay.dayOfWeek
                              ? { ...item, label: event.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                  </FloatingField>
                  <FloatingField label={t(($) => $.weekly.dayNotesLabel)}>
                    <input
                      maxLength={500}
                      value={activeEditorDay.notes}
                      placeholder={t(($) => $.weekly.dayNotesPlaceholder)}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          days: prev.days.map((item) =>
                            item.dayOfWeek === activeEditorDay.dayOfWeek
                              ? { ...item, notes: event.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                  </FloatingField>
                </div>

                <div className={styles.editorDayPager}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    width="auto"
                    motion="rise"
                    onClick={() =>
                      selectEditorDay(
                        activeEditorDay.dayOfWeek === 1 ? 7 : activeEditorDay.dayOfWeek - 1,
                      )
                    }
                  >
                    <ArrowButtonContent direction="left" label={t(($) => $.weekly.prevDay)} />
                  </Button>
                  <span className={styles.editorPagerStep}>
                    <strong>{activeEditorDay.dayOfWeek}</strong> / 7
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    width="auto"
                    motion="rise"
                    onClick={() =>
                      selectEditorDay(
                        activeEditorDay.dayOfWeek === 7 ? 1 : activeEditorDay.dayOfWeek + 1,
                      )
                    }
                  >
                    <ArrowButtonContent direction="right" label={t(($) => $.weekly.nextDay)} />
                  </Button>
                </div>
              </section>
            )}
          </form>
        ) : !currentSchedule?.exists ? (
          <EmptyWeeklySchedule
            aiEnabled={jio.aiEnabled}
            hasPlans={selectablePlans.length > 0}
            onStartManual={() => openEditor()}
          />
        ) : (
          <div className={styles.workspace}>
            <section className={styles.headerBand} aria-labelledby="weekly-schedule-title">
              <div className={styles.headerIdentity}>
                <div className={styles.headerTitleRow}>
                  <h2 id="weekly-schedule-title">{currentSchedule.name}</h2>
                  <span className={styles.weekRange}>
                    {t(($) => $.weekly.weekOf, { date: currentSchedule.weekStartDate })}
                  </span>
                </div>
                {currentSchedule.notes && (
                  <p className={styles.headerNotes}>{currentSchedule.notes}</p>
                )}
              </div>

              <div className={styles.headerTools}>
                <dl className={styles.headerMetric}>
                  <dt>{t(($) => $.weekly.weekProgress)}</dt>
                  <dd>
                    <strong className={styles.figureAccent}>{animatedCompleted}</strong>
                    <span className={styles.figureSlash}>/</span>
                    <span className={styles.figureTotal}>{plannedCount}</span>
                    <span className={styles.figureUnit}>{t(($) => $.weekly.sessionsUnit)}</span>
                  </dd>
                </dl>

                <div className={styles.headerActions}>
                  <Button
                    type="button"
                    variant={swapMode ? 'accent' : 'secondary'}
                    size="sm"
                    width="auto"
                    motion="rise"
                    disabled={swapping}
                    aria-pressed={swapMode}
                    onClick={() => {
                      setSwapMode((prev) => !prev)
                      setSwapSourceDow(undefined)
                    }}
                  >
                    {swapMode ? t(($) => $.weekly.quickSwapExit) : t(($) => $.weekly.quickSwap)}
                  </Button>
                  <EditActionMenu
                    variant="icon"
                    size="sm"
                    align="start"
                    targetType="WEEKLY_SCHEDULE"
                    targetName={currentSchedule.name || t(($) => $.weekly.defaultName)}
                    timeZone={timeZone}
                    ariaLabel={t(($) => $.weekly.editSchedule)}
                    tooltip={t(($) => $.weekly.editSchedule)}
                    onManualEdit={() => openEditor()}
                    disabled={swapping}
                  />
                  <ButtonLink
                    variant="brand-outline"
                    size="sm"
                    width="auto"
                    to="/training/plans/ai?mode=cycle"
                  >
                    {t(($) => $.weekly.openCycleWorkbench)}
                    <ArrowIcon direction="up-right" />
                  </ButtonLink>
                  {jio.aiEnabled && (
                    <ButtonLink
                      variant="brand-outline"
                      size="sm"
                      width="auto"
                      to="/training/plans/ai?mode=weekly"
                    >
                      {t(($) => $.weekly.aiAdjust)}
                      <ArrowIcon direction="up-right" />
                    </ButtonLink>
                  )}
                  <TextButton
                    type="button"
                    size="sm"
                    className={styles.clearAction}
                    disabled={clearing || swapping}
                    onClick={() => setClearOpen(true)}
                  >
                    {t(($) => $.weekly.clearSchedule)}
                  </TextButton>
                </div>
              </div>
            </section>

            <WeeklyProgressionCard
              progression={progression}
              applying={progressionApplying}
              dismissing={progressionDismissing}
              onApply={(item) => void handleApplyProgression(item)}
              onDismiss={(item) => void handleDismissProgression(item)}
            />

            {currentSchedule.activeMesocycle && (
              <section
                className={styles.mesocycleStrip}
                aria-label={t(($) => $.weekly.mesocycle.badge)}
              >
                <div className={styles.mesocycleHeader}>
                  <div className={styles.mesocycleMeta}>
                    <span className={styles.mesocycleBadge}>
                      {t(($) => $.weekly.mesocycle.badge)}
                    </span>
                    <strong className={styles.mesocycleTitle}>
                      {currentSchedule.activeMesocycle.name}
                    </strong>
                    {currentSchedule.activeMesocycle.currentWeek && (
                      <span className={styles.mesocyclePhase}>
                        {t(
                          ($) =>
                            $.weekly.mesocycle.phases[
                              currentSchedule.activeMesocycle!.currentWeek!.phase
                            ],
                        )}
                      </span>
                    )}
                    {currentSchedule.activeMesocycle.currentWeek?.phase === 'DELOAD' && (
                      <span className={styles.mesocycleDeload}>
                        <GlossaryText text={t(($) => $.weekly.mesocycle.deloadTag)} />
                      </span>
                    )}
                  </div>

                  <div className={styles.mesocycleFigures}>
                    <span className={styles.mesocycleWeekFigure}>
                      W{String(currentSchedule.activeMesocycle.currentWeekNumber).padStart(2, '0')}
                      <span className={styles.mesocycleWeekTotal}>
                        /{String(currentSchedule.activeMesocycle.durationWeeks).padStart(2, '0')}
                      </span>
                    </span>
                    {currentSchedule.activeMesocycle.currentWeek && (
                      <span className={styles.mesocycleRir}>
                        <GlossaryText
                          text={t(($) => $.weekly.mesocycle.rirTarget, {
                            rir: currentSchedule.activeMesocycle.currentWeek.targetRir.toFixed(1),
                          })}
                        />
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.mesocycleTrack} aria-hidden="true">
                  {Array.from(
                    { length: currentSchedule.activeMesocycle.durationWeeks },
                    (_, index) => {
                      const weekNum = index + 1
                      const state =
                        weekNum < currentSchedule.activeMesocycle!.currentWeekNumber
                          ? 'passed'
                          : weekNum === currentSchedule.activeMesocycle!.currentWeekNumber
                            ? 'current'
                            : 'upcoming'
                      return (
                        <span
                          key={weekNum}
                          className={styles.mesocycleSegment}
                          data-state={state}
                        />
                      )
                    },
                  )}
                </div>
              </section>
            )}

            {currentSchedule.plannedMuscleVolumes &&
              currentSchedule.plannedMuscleVolumes.length > 0 && (
                <section
                  className={styles.volumeSummaryStrip}
                  aria-label={t(($) => $.weekly.volumeZone.title)}
                >
                  <p className={styles.volumeSummaryTitle}>
                    <GlossaryText text={t(($) => $.weekly.volumeZone.title)} />
                  </p>
                  <div className={styles.volumeLedgerGrid}>
                    {currentSchedule.plannedMuscleVolumes.map((item) => {
                      const fillWidth = Math.min(100, Math.max(6, (item.effectiveSets / 24) * 100))
                      return (
                        <div key={item.muscle} className={styles.volumeCell} data-zone={item.zone}>
                          <div className={styles.volumeCellTop}>
                            <span className={styles.volumeChipName}>
                              {muscleDisplayName(item.muscle, t)}
                            </span>
                            <span className={styles.volumeZoneTag}>
                              {t(($) => $.weekly.volumeZone[item.zone])}
                            </span>
                          </div>
                          <div className={styles.volumeCellBottom}>
                            <strong className={styles.volumeCellFigure}>
                              {item.effectiveSets}
                            </strong>
                            <svg
                              className={styles.volumeMiniBar}
                              viewBox="0 0 100 6"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                            >
                              <rect
                                className={styles.volumeMiniTrack}
                                x="0"
                                y="1"
                                width="100"
                                height="4"
                                rx="2"
                              />
                              <rect
                                className={styles.volumeMiniZone}
                                x="41.6"
                                y="0"
                                width="41.6"
                                height="6"
                                rx="1.5"
                              />
                              <rect
                                className={styles.volumeMiniFill}
                                x="0"
                                y="1"
                                width={fillWidth}
                                height="4"
                                rx="2"
                              />
                            </svg>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

            <div
              className={styles.swapBannerWrap}
              data-open={swapMode || undefined}
              inert={!swapMode}
            >
              <div className={styles.swapBanner} role="status" aria-live="polite">
                <p>
                  {swapSourceDow != null
                    ? t(($) => $.weekly.quickSwapPickSecond, {
                        day: t(($) => $.weekly.days[dayOfWeekKey(swapSourceDow)]),
                      })
                    : t(($) => $.weekly.quickSwapPickFirst)}
                </p>
                <TextButton
                  type="button"
                  size="sm"
                  disabled={swapping}
                  onClick={() => {
                    setSwapMode(false)
                    setSwapSourceDow(undefined)
                  }}
                >
                  {t(($) => $.weekly.quickSwapExit)}
                </TextButton>
              </div>
            </div>

            <section className={styles.cadenceStage} aria-label={t(($) => $.weekly.cadenceLabel)}>
              <div
                className={styles.pillarsGrid}
                data-swap-mode={swapMode || undefined}
                role="tablist"
                aria-label={t(($) => $.weekly.cadenceLabel)}
              >
                {currentSchedule.days.map((day) => {
                  const key = dayOfWeekKey(day.dayOfWeek)
                  const isSelected = day.dayOfWeek === selectedDay?.dayOfWeek
                  const isSwapSource = swapMode && swapSourceDow === day.dayOfWeek
                  const isJustSwapped =
                    swappedPair != null &&
                    (swappedPair[0] === day.dayOfWeek || swappedPair[1] === day.dayOfWeek)
                  const dayTitle = t(($) => $.weekly.days[key])
                  const mainLabel =
                    day.dayType === 'REST'
                      ? day.label || t(($) => $.weekly.restDay)
                      : day.planMissing
                        ? t(($) => $.weekly.planMissingTitle)
                        : day.label || day.planName || t(($) => $.weekly.trainingDay)
                  const footMeta = day.completedThisWeek
                    ? t(($) => $.weekly.completedTag)
                    : day.dayType === 'TRAINING' && day.planExerciseCount != null
                      ? t(($) => $.planExerciseCount, { count: day.planExerciseCount })
                      : t(($) => $.weekly.pillarRestMeta)

                  return (
                    <button
                      key={day.dayOfWeek}
                      ref={(node) => {
                        pillarRefs.current[day.dayOfWeek - 1] = node
                      }}
                      type="button"
                      role="tab"
                      tabIndex={isSelected ? 0 : -1}
                      aria-selected={isSelected}
                      disabled={swapping}
                      className={styles.pillar}
                      data-stagger={day.dayOfWeek - 1}
                      data-selected={isSelected || undefined}
                      data-kind={day.dayType}
                      data-today={day.isToday || undefined}
                      data-completed={day.completedThisWeek || undefined}
                      data-missing={day.planMissing || undefined}
                      data-swap-source={isSwapSource || undefined}
                      data-just-swapped={isJustSwapped || undefined}
                      onPointerEnter={setPillarHoverOrigin}
                      onFocus={setPillarFocusOrigin}
                      onClick={() => handlePillarClick(day.dayOfWeek)}
                      onKeyDown={(event) => handlePillarKeyDown(event, day.dayOfWeek)}
                    >
                      <span className={styles.pillarHead}>
                        <span className={styles.pillarDayMeta}>
                          <span className={styles.pillarNum}>{laneNumber(day.dayOfWeek)}</span>
                          <span className={styles.pillarDayFull}>{dayTitle}</span>
                          <span className={styles.pillarDayShort}>
                            {t(($) => $.weekly.dayShort[key])}
                          </span>
                        </span>
                        {isSwapSource ? (
                          <span className={styles.pillarSwapTag}>
                            {t(($) => $.weekly.swapSelected)}
                          </span>
                        ) : day.isToday ? (
                          <span className={styles.pillarTodayText}>{t(($) => $.weekly.today)}</span>
                        ) : day.completedThisWeek ? (
                          <span className={styles.pillarDoneIcon} aria-hidden="true">
                            <svg viewBox="0 0 16 16" fill="none">
                              <path
                                d="M3.5 8.5L6.5 11.5L12.5 5"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </span>
                        ) : day.planMissing ? (
                          <span className={styles.pillarMissingIcon} aria-hidden="true">
                            <svg viewBox="0 0 16 16" fill="none">
                              <path
                                d="M8 4.2v4.6M8 11.8h.01"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </svg>
                          </span>
                        ) : null}
                      </span>

                      <strong className={styles.pillarTitle}>{mainLabel}</strong>

                      <span className={styles.pillarFoot}>{footMeta}</span>
                    </button>
                  )
                })}
              </div>

              <div className={styles.runwayTrack} aria-hidden="true">
                <span
                  className={styles.runwayIndicator}
                  data-index={Math.max(0, Math.min(6, (selectedDay?.dayOfWeek ?? 1) - 1))}
                />
              </div>
            </section>

            {selectedDay && (
              <div
                key={selectedDay.dayOfWeek}
                className={styles.canvasStage}
                data-direction={stageDirection}
              >
                <DayCanvas
                  day={selectedDay}
                  weekStartDate={currentSchedule.weekStartDate}
                  linkedSummary={selectedDay.planId ? plansById.get(selectedDay.planId) : undefined}
                  nextTrainingDay={nextTrainingDay}
                  weeklyMuscleSummary={weeklyMuscleSummary}
                  workout={workout}
                  onQuickLog={onQuickLog}
                  onEditDay={() => openEditor(selectedDay.dayOfWeek)}
                  onSelectDay={(dow) => selectPillar(dow)}
                />
              </div>
            )}
          </div>
        )}
      </LoadingRegion>

      <ConfirmDialog
        open={clearOpen}
        intent="danger"
        busy={clearing}
        title={t(($) => $.weekly.clearConfirmTitle)}
        description={t(($) => $.weekly.clearConfirmDescription)}
        confirmLabel={t(($) => $.weekly.clearConfirmAction)}
        onCancel={() => {
          if (!clearing) setClearOpen(false)
        }}
        onConfirm={() => void handleClear()}
      />
    </>
  )
}

function DayCanvas({
  day,
  weekStartDate,
  linkedSummary,
  nextTrainingDay,
  weeklyMuscleSummary,
  workout,
  onQuickLog,
  onEditDay,
  onSelectDay,
}: {
  day: WeeklyScheduleDayView
  weekStartDate: string
  linkedSummary?: PlanSummary
  nextTrainingDay?: WeeklyScheduleDayView
  weeklyMuscleSummary: [Muscle, number][]
  workout: WorkoutControls
  onQuickLog?: (plan: PlanSummary, initialDate: string) => void
  onEditDay: () => void
  onSelectDay: (dow: number) => void
}) {
  const { t } = useTranslation('training')
  const dayTitle = t(($) => $.weekly.days[dayOfWeekKey(day.dayOfWeek)])
  const maxMuscleDays = weeklyMuscleSummary[0]?.[1] ?? 1

  if (day.dayType === 'REST') {
    const nextTrainingLabel =
      nextTrainingDay && nextTrainingDay.planName
        ? t(($) => $.weekly.nextTrainingPreview, {
            day: t(($) => $.weekly.days[dayOfWeekKey(nextTrainingDay.dayOfWeek)]),
            name: nextTrainingDay.planName,
          })
        : null

    return (
      <section className={styles.dayCanvas} aria-label={dayTitle}>
        <div className={styles.restCanvasGrid}>
          <div className={styles.restPrimary}>
            <div className={styles.canvasIdentity}>
              <span className={styles.canvasDayFigure} aria-hidden="true">
                {laneNumber(day.dayOfWeek)}
              </span>
              <div className={styles.canvasHeadingBlock}>
                <p className={styles.canvasEyebrow}>
                  {dayTitle}
                  {day.isToday ? ` · ${t(($) => $.weekly.today)}` : ''}
                </p>
                <h3>{day.label || t(($) => $.weekly.restDayTitle)}</h3>
              </div>
            </div>

            <p className={styles.canvasNote}>{day.notes || t(($) => $.weekly.restDescription)}</p>

            {day.completedThisWeek && day.completedWorkoutId && (
              <div className={styles.completedBox}>
                <span className={styles.completedBadge}>
                  {t(($) => $.weekly.completedWorkoutNote, {
                    name: day.completedWorkoutName ?? '',
                  })}
                </span>
                <Link className={styles.completedLink} to={workoutRoute(day.completedWorkoutId)}>
                  {t(($) => $.weekly.viewWorkout)}
                  <ArrowIcon direction="up-right" />
                </Link>
              </div>
            )}

            <div className={styles.restActions}>
              {nextTrainingDay && nextTrainingLabel && (
                <Button
                  type="button"
                  width="auto"
                  title={nextTrainingLabel}
                  onClick={() => onSelectDay(nextTrainingDay.dayOfWeek)}
                >
                  <ArrowButtonContent direction="right" label={nextTrainingLabel} />
                </Button>
              )}
              <Tooltip content={t(($) => $.weekly.editThisDay)}>
                <CircleEditButton
                  aria-label={t(($) => $.weekly.editThisDay)}
                  onClick={onEditDay}
                />
              </Tooltip>
            </div>
          </div>

          <aside className={styles.restAside}>
            {nextTrainingDay && nextTrainingDay.planName && (
              <div className={styles.nextUpBlock}>
                <p className={styles.asideEyebrow}>{t(($) => $.weekly.nextUpEyebrow)}</p>
                <div className={styles.nextUpMeta}>
                  <span className={styles.nextUpDay}>
                    {t(($) => $.weekly.days[dayOfWeekKey(nextTrainingDay.dayOfWeek)])}
                  </span>
                  {nextTrainingDay.planExerciseCount != null && (
                    <span className={styles.nextUpCount}>
                      {t(($) => $.planExerciseCount, {
                        count: nextTrainingDay.planExerciseCount,
                      })}
                    </span>
                  )}
                </div>
                <strong className={styles.nextUpName}>{nextTrainingDay.planName}</strong>
                {nextTrainingDay.targetMuscles.length > 0 && (
                  <div className={styles.musclePills}>
                    {nextTrainingDay.targetMuscles.map((muscle) => (
                      <span key={muscle} className={styles.musclePill}>
                        {muscleDisplayName(muscle, t)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className={styles.muscleOverviewBlock}>
              <p className={styles.asideEyebrow}>{t(($) => $.weekly.weeklyMusclesTitle)}</p>
              {weeklyMuscleSummary.length === 0 ? (
                <p className={styles.mutedLine}>{t(($) => $.weekly.weeklyMusclesEmpty)}</p>
              ) : (
                <ul className={styles.muscleSummaryList} role="list">
                  {weeklyMuscleSummary.map(([muscle, count]) => {
                    const ratio = Math.max(
                      1,
                      Math.min(10, Math.round((count / maxMuscleDays) * 10)),
                    )
                    return (
                      <li key={muscle} className={styles.muscleSummaryRow}>
                        <div className={styles.muscleSummaryMeta}>
                          <span>{muscleDisplayName(muscle, t)}</span>
                          <span className={styles.muscleSummaryCount}>
                            {t(($) => $.weekly.muscleDaysCount, { count })}
                          </span>
                        </div>
                        <span className={styles.muscleBarTrack} aria-hidden="true">
                          <span className={styles.muscleBarFill} data-ratio={ratio} />
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </section>
    )
  }

  if (day.planMissing || !linkedSummary) {
    return (
      <section className={styles.dayCanvas} aria-label={dayTitle}>
        <div className={styles.missingCanvas}>
          <div className={styles.canvasIdentity}>
            <span className={styles.canvasDayFigure} aria-hidden="true">
              {laneNumber(day.dayOfWeek)}
            </span>
            <div className={styles.canvasHeadingBlock}>
              <p className={styles.canvasEyebrow}>
                {dayTitle}
                {day.isToday ? ` · ${t(($) => $.weekly.today)}` : ''}
              </p>
              <h3>{t(($) => $.weekly.planMissingTitle)}</h3>
            </div>
          </div>
          <p className={styles.canvasNote}>{t(($) => $.weekly.planMissingDescription)}</p>
          <div className={styles.restActions}>
            <Button type="button" width="auto" onClick={onEditDay}>
              <ArrowButtonContent direction="right" label={t(($) => $.weekly.reselectPlan)} />
            </Button>
          </div>
        </div>
      </section>
    )
  }

  const noExercises = linkedSummary.exerciseCount === 0
  const dayNote = day.notes.trim()
  const planNote = linkedSummary.notes.trim()
  const distinctPlanNote = planNote && planNote !== dayNote ? planNote : ''
  const today = localDay()
  const targetDayDate = calendarDate(weekStartDate)
  targetDayDate.setDate(targetDayDate.getDate() + (day.dayOfWeek - 1))
  const scheduledDate = localDay(targetDayDate)
  const quickLogDate = scheduledDate <= today ? scheduledDate : today

  return (
    <section className={styles.dayCanvas} aria-label={dayTitle}>
      <header className={styles.canvasHeader}>
        <div className={styles.canvasIdentity}>
          <span className={styles.canvasDayFigure} aria-hidden="true">
            {laneNumber(day.dayOfWeek)}
          </span>
          <div className={styles.canvasHeadingBlock}>
            <p className={styles.canvasEyebrow}>
              {dayTitle}
              {day.isToday ? ` · ${t(($) => $.weekly.today)}` : ''}
              {day.label ? ` · ${day.label}` : ''}
            </p>
            <h3>{linkedSummary.name}</h3>
            <div className={styles.canvasMetaRow}>
              <p className={styles.canvasUpdated}>
                {t(($) => $.planUpdated)}{' '}
                <time dateTime={linkedSummary.updatedAt}>
                  {formatDate(linkedSummary.updatedAt, getLocale(), {
                    year: 'numeric',
                    month: 'numeric',
                    day: 'numeric',
                  })}
                </time>
              </p>
              <TextButtonLink
                tone="ink"
                size="sm"
                to={planDetailRoute(linkedSummary.id)}
                aria-disabled={workout.busy || undefined}
                onClick={(event) => {
                  if (workout.busy) event.preventDefault()
                }}
              >
                {t(($) => $.previewDetail)}
                <ArrowIcon direction="up-right" />
              </TextButtonLink>
            </div>

            {dayNote && <p className={styles.canvasNote}>{dayNote}</p>}
            {distinctPlanNote && <p className={styles.canvasNote}>{distinctPlanNote}</p>}

            {day.targetMuscles.length > 0 && (
              <div className={styles.musclePills}>
                {day.targetMuscles.map((muscle) => (
                  <span key={muscle} className={styles.musclePill}>
                    {muscleDisplayName(muscle, t)}
                  </span>
                ))}
              </div>
            )}

            {day.completedThisWeek && day.completedWorkoutId && (
              <div className={styles.completedBox}>
                <span className={styles.completedBadge}>{t(($) => $.weekly.completedTag)}</span>
                <Link className={styles.completedLink} to={workoutRoute(day.completedWorkoutId)}>
                  {t(($) => $.weekly.viewWorkout)}
                  <ArrowIcon direction="up-right" />
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className={styles.canvasActions}>
          <Button
            type="button"
            width="auto"
            disabled={workout.busy || !!workout.reason || noExercises}
            onClick={() => workout.start(linkedSummary)}
          >
            <ArrowButtonContent direction="right" label={t(($) => $.start)} />
          </Button>
          {onQuickLog && (
            <Button
              type="button"
              variant="secondary"
              width="auto"
              motion="rise"
              disabled={workout.busy || noExercises}
              onClick={() => onQuickLog(linkedSummary, quickLogDate)}
            >
              {t(($) => $.quickLog.action)}
            </Button>
          )}
          <Tooltip content={t(($) => $.weekly.editThisDay)}>
            <CircleEditButton aria-label={t(($) => $.weekly.editThisDay)} onClick={onEditDay} />
          </Tooltip>
        </div>
      </header>

      {linkedSummary.exerciseCount > 0 && (
        <div className={styles.canvasBody}>
          <PlanPreviewLineup
            key={linkedSummary.id + ':' + linkedSummary.version}
            summary={linkedSummary}
            grid
          />
        </div>
      )}
    </section>
  )
}

function EmptyWeeklySchedule({
  aiEnabled,
  hasPlans,
  onStartManual,
}: {
  aiEnabled: boolean
  hasPlans: boolean
  onStartManual: () => void
}) {
  const { t } = useTranslation('training')
  const reveal = useReveal<HTMLDivElement>()
  const nodes = [
    { cx: 18, active: true },
    { cx: 46, active: true },
    { cx: 74, active: false },
    { cx: 102, active: true },
    { cx: 130, active: false },
    { cx: 158, active: true },
    { cx: 186, active: false },
  ]
  return (
    <div ref={reveal} className={styles.emptyState}>
      <svg className={styles.emptyTrackSvg} viewBox="0 0 204 48" fill="none" aria-hidden="true">
        <line
          className={styles.emptyTrackLine}
          x1="18"
          y1="24"
          x2="186"
          y2="24"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {nodes.map((node, index) => (
          <circle
            key={node.cx}
            className={node.active ? styles.emptyNodeActive : styles.emptyNodeRest}
            data-delay={index}
            cx={node.cx}
            cy="24"
            r={node.active ? 7 : 5}
            strokeWidth="2"
          />
        ))}
      </svg>
      <h3>{t(($) => $.weekly.emptyTitle)}</h3>
      <p>{t(($) => $.weekly.emptyDescription)}</p>
      <div className={styles.emptyActions}>
        <ButtonLink variant="brand-outline" width="auto" to="/training/plans/ai?mode=cycle">
          {t(($) => $.weekly.openCycleWorkbench)}
          <ArrowIcon direction="up-right" />
        </ButtonLink>
        {aiEnabled ? (
          <>
            <ButtonLink width="auto" to="/training/plans/ai?mode=weekly">
              {t(($) => $.weekly.emptyAiAction)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
            <TextButton type="button" onClick={onStartManual}>
              {hasPlans
                ? t(($) => $.weekly.emptyManualAction)
                : t(($) => $.weekly.emptyManualSetup)}
            </TextButton>
          </>
        ) : (
          <Button type="button" width="auto" onClick={onStartManual}>
            {t(($) => $.weekly.emptyManualAction)}
          </Button>
        )}
      </div>
    </div>
  )
}

function WeeklyScheduleSkeleton({ aiEnabled }: { aiEnabled: boolean }) {
  const reveal = useReveal<HTMLDivElement>()
  const pillarPattern: readonly ('TRAINING' | 'REST')[] = [
    'TRAINING',
    'TRAINING',
    'REST',
    'TRAINING',
    'REST',
    'TRAINING',
    'REST',
  ]
  const actionCount = aiEnabled ? 4 : 3

  return (
    <div ref={reveal} className={styles.workspace} aria-hidden="true">
      <div className={styles.headerBand} data-skeleton="true">
        <div className={styles.headerIdentity}>
          <div className={styles.headerTitleRow}>
            <span className={styles.skeletonTitle}>
              <Skeleton />
            </span>
            <span className={styles.skeletonWeekRange}>
              <Skeleton />
            </span>
          </div>
          <span className={styles.skeletonNotes}>
            <Skeleton />
          </span>
        </div>

        <div className={styles.headerTools}>
          <div className={styles.headerMetric} data-skeleton="true">
            <span className={styles.skeletonMetricLabel}>
              <Skeleton />
            </span>
            <span className={styles.skeletonMetricValue}>
              <Skeleton />
            </span>
          </div>

          <div className={styles.headerActions}>
            {Array.from({ length: actionCount }, (_, index) => (
              <span key={index} className={styles.skeletonActionBtn}>
                <Skeleton shape="rectangle" />
              </span>
            ))}
            <span className={`${styles.skeletonClearAction} ${styles.clearAction}`}>
              <Skeleton />
            </span>
          </div>
        </div>
      </div>

      <div className={styles.cadenceStage}>
        <div className={styles.pillarsSkeletonGrid}>
          {pillarPattern.map((kind, slot) => (
            <div key={slot} className={styles.skeletonPillar} data-kind={kind} data-stagger={slot}>
              <span className={styles.skeletonPillarHead}>
                <Skeleton />
              </span>
              <div className={styles.skeletonPillarBody}>
                <span className={styles.skeletonPillarLine}>
                  <Skeleton />
                </span>
                {kind === 'TRAINING' && (
                  <span className={styles.skeletonPillarLineShort}>
                    <Skeleton />
                  </span>
                )}
              </div>
              <span className={styles.skeletonPillarFoot}>
                <Skeleton />
              </span>
            </div>
          ))}
        </div>
        <div className={styles.runwayTrack} />
      </div>

      <div className={styles.skeletonCanvas}>
        <div className={styles.skeletonCanvasHead}>
          <div className={styles.skeletonCanvasIdentity}>
            <span className={styles.skeletonCanvasFigure}>
              <Skeleton shape="rectangle" />
            </span>
            <div className={styles.skeletonCanvasHeading}>
              <span className={styles.skeletonCanvasEyebrow}>
                <Skeleton />
              </span>
              <span className={styles.skeletonCanvasTitle}>
                <Skeleton />
              </span>
              <span className={styles.skeletonCanvasNote}>
                <Skeleton />
              </span>
            </div>
          </div>
          <div className={styles.skeletonCanvasActions}>
            <span className={styles.skeletonCanvasPrimaryBtn}>
              <Skeleton shape="rectangle" />
            </span>
            <span className={styles.skeletonCanvasSecondaryBtn}>
              <Skeleton shape="rectangle" />
            </span>
          </div>
        </div>

        <div className={styles.skeletonCanvasBody}>
          {[0, 1, 2].map((index) => (
            <div key={index} className={styles.skeletonLineupRow} data-stagger={index}>
              <div className={styles.skeletonLineupMain}>
                <span className={styles.skeletonLineupName}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonLineupSub}>
                  <Skeleton />
                </span>
              </div>
              <span className={styles.skeletonLineupMeta}>
                <Skeleton />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
