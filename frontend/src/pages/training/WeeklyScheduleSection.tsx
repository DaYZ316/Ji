import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useJio } from '@/shared/jio/context'
import { workoutRoute } from '@/shared/training/currentWorkout'
import {
  createScheduleDraft,
  currentScheduleTimeZone,
  dayOfWeekKey,
  deleteWeeklySchedule,
  dispatchWeeklyScheduleUpdated,
  saveWeeklySchedule,
  swapScheduleDays,
  validateScheduleDraft,
  type WeeklyScheduleDayView,
  type WeeklyScheduleDraft,
  type WeeklyScheduleView,
  weeklySchedulePath,
} from '@/shared/training/weeklySchedule'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { TextButton } from '@/shared/ui/TextButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { type PlanSummary, type Stamp, stamp } from './api'
import { PlanPreview } from './PlanPreview'
import { usePageExitWarning } from './usePageExitWarning'
import { useTrainingResource } from './useTrainingResource'
import styles from './WeeklyScheduleSection.module.css'

type WorkoutControls = {
  activeWorkout?: { id: string; name: string }
  busy: boolean
  reason?: string
  starting?: string
  start: (plan: Pick<PlanSummary, 'id' | 'version' | 'exerciseCount'>) => void
}

export function WeeklyScheduleSection({
  plans,
  plansLoaded,
  workout,
  onPlansRefresh,
}: {
  plans: PlanSummary[]
  plansLoaded: boolean
  workout: WorkoutControls
  onPlansRefresh: () => void
}) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const jio = useJio()
  const toast = useToast()
  const timeZone = currentScheduleTimeZone()
  const schedule = useTrainingResource<WeeklyScheduleView>(weeklySchedulePath(timeZone))
  const [selectedDow, setSelectedDow] = useState<number>()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<WeeklyScheduleDraft>(() => createScheduleDraft())
  const [baseline, setBaseline] = useState<WeeklyScheduleDraft>(() => createScheduleDraft())
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<ErrorDescription>()
  const [clearOpen, setClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const saveAttempt = useRef<Stamp | null>(null)
  const clearAttempt = useRef<Stamp | null>(null)
  const writeAbort = useRef<AbortController | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const fieldErrors = useFieldErrors(['name', 'days'])
  useErrorNotification('training-schedule-save', saveError, 'save')

  const refreshAll = useCallback(() => {
    schedule.refresh()
    onPlansRefresh()
  }, [schedule, onPlansRefresh])

  useEffect(() => {
    const onSchedule = () => schedule.refresh()
    const onWorkout = () => schedule.refresh()
    window.addEventListener('ji:schedule-updated', onSchedule)
    window.addEventListener('ji:workout-updated', onWorkout)
    return () => {
      window.removeEventListener('ji:schedule-updated', onSchedule)
      window.removeEventListener('ji:workout-updated', onWorkout)
    }
  }, [schedule])

  useEffect(() => () => writeAbort.current?.abort(), [])

  const currentSchedule = schedule.data
  const activeDow = selectedDow ?? currentSchedule?.todayDayOfWeek ?? 1
  const selectedDay =
    currentSchedule?.days.find((day) => day.dayOfWeek === activeDow) ?? currentSchedule?.days[0]

  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(baseline)
  usePageExitWarning(
    dirty,
    t(($) => $.weekly.leaveWarning),
  )

  const plansById = useMemo(() => new Map(plans.map((plan) => [plan.id, plan])), [plans])
  const selectablePlans = useMemo(() => plans.filter((plan) => plan.exerciseCount > 0), [plans])

  function openEditor(focusDow?: number) {
    const next = createScheduleDraft(currentSchedule)
    if (!next.name && plans.length > 0) {
      next.name = t(($) => $.weekly.defaultName)
    }
    setDraft(next)
    setBaseline(next)
    fieldErrors.clear()
    setSaveError(undefined)
    saveAttempt.current = null
    setEditing(true)
    requestAnimationFrame(() => {
      if (focusDow) {
        document.getElementById('schedule-editor-day-' + focusDow)?.focus({ preventScroll: true })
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
        document
          .getElementById('schedule-editor-day-' + check.dayOfWeek)
          ?.scrollIntoView({ block: 'nearest' })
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

  return (
    <div className={styles.workspace}>
      <LoadingRegion
        pending={!schedule.loaded || !plansLoaded}
        label={t(($) => $.weekly.loading)}
        fallback={<WeeklyScheduleSkeleton />}
      >
        {editing ? (
          <form className={styles.editor} onSubmit={(event) => void handleSave(event)} noValidate>
            <div className={styles.editorHeader}>
              <h2>
                {currentSchedule?.exists
                  ? t(($) => $.weekly.editTitle)
                  : t(($) => $.weekly.createTitle)}
              </h2>
              <TextButton type="button" disabled={saving} onClick={closeEditor}>
                {common(($) => $.picker.cancel)}
              </TextButton>
            </div>

            {selectablePlans.length === 0 && (
              <p className={styles.editorNotice}>{t(($) => $.weekly.noSelectablePlans)}</p>
            )}

            <div className={styles.editorBasics}>
              <div className={styles.editorFieldWide}>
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
              <div className={styles.editorFieldWide}>
                <FloatingField label={t(($) => $.weekly.notesLabel)}>
                  <textarea
                    rows={2}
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

            <div className={styles.editorDays}>
              {fieldErrors.fields.days && (
                <p className={styles.editorNotice} role="alert">
                  {t(($) => $.weekly.validationDays)}
                </p>
              )}
              {draft.days.map((day) => {
                const isToday = currentSchedule?.todayDayOfWeek === day.dayOfWeek
                const dayTitle = t(($) => $.weekly.days[dayOfWeekKey(day.dayOfWeek)])
                const linkedPlan = day.planId ? plansById.get(day.planId) : undefined
                return (
                  <section
                    key={day.dayOfWeek}
                    id={'schedule-editor-day-' + day.dayOfWeek}
                    tabIndex={-1}
                    className={styles.editorDayCard}
                    aria-label={dayTitle}
                  >
                    <div className={styles.editorDayTop}>
                      <span className={styles.editorDayTitle}>
                        <span>{dayTitle}</span>
                        {isToday && (
                          <span className={styles.todayMark}>{t(($) => $.weekly.today)}</span>
                        )}
                      </span>
                      <div className={styles.editorDayControls}>
                        <SegmentedControl
                          label={dayTitle}
                          value={day.dayType}
                          options={[
                            { value: 'TRAINING', label: t(($) => $.weekly.trainingDay) },
                            { value: 'REST', label: t(($) => $.weekly.restDay) },
                          ]}
                          onChange={(nextType) => {
                            fieldErrors.clear('days')
                            setDraft((prev) => ({
                              ...prev,
                              days: prev.days.map((item) =>
                                item.dayOfWeek === day.dayOfWeek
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
                            aria-label={t(($) => $.weekly.swapWithDay, { day: dayTitle })}
                            selectedLabel={t(($) => $.weekly.swap)}
                            value=""
                            disabled={saving}
                            onChange={(event) => {
                              const targetDow = Number(event.target.value)
                              if (!targetDow) return
                              setDraft((prev) => ({
                                ...prev,
                                days: swapScheduleDays(prev.days, day.dayOfWeek, targetDow),
                              }))
                            }}
                          >
                            <option value="">{t(($) => $.weekly.swapPlaceholder)}</option>
                            {draft.days
                              .filter((candidate) => candidate.dayOfWeek !== day.dayOfWeek)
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
                      {day.dayType === 'TRAINING' && (
                        <div className={styles.editorFieldWide}>
                          <SearchSelect
                            aria-label={t(($) => $.weekly.selectPlanForDay, { day: dayTitle })}
                            value={day.planId ?? ''}
                            disabled={saving || selectablePlans.length === 0}
                            selectedLabel={
                              linkedPlan
                                ? `${linkedPlan.name} (${t(($) => $.planExerciseCount, { count: linkedPlan.exerciseCount })})`
                                : t(($) => $.weekly.choosePlan)
                            }
                            onChange={(event) => {
                              fieldErrors.clear('days')
                              const nextPlanId = event.target.value || null
                              setDraft((prev) => ({
                                ...prev,
                                days: prev.days.map((item) =>
                                  item.dayOfWeek === day.dayOfWeek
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
                          value={day.label}
                          placeholder={
                            day.dayType === 'TRAINING'
                              ? t(($) => $.weekly.dayLabelTrainingPlaceholder)
                              : t(($) => $.weekly.dayLabelRestPlaceholder)
                          }
                          onChange={(event) =>
                            setDraft((prev) => ({
                              ...prev,
                              days: prev.days.map((item) =>
                                item.dayOfWeek === day.dayOfWeek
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
                          value={day.notes}
                          placeholder={t(($) => $.weekly.dayNotesPlaceholder)}
                          onChange={(event) =>
                            setDraft((prev) => ({
                              ...prev,
                              days: prev.days.map((item) =>
                                item.dayOfWeek === day.dayOfWeek
                                  ? { ...item, notes: event.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FloatingField>
                    </div>
                  </section>
                )
              })}
            </div>

            <div className={styles.editorActions}>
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
                {t(($) => $.weekly.save)}
              </LoadingButton>
            </div>
          </form>
        ) : !currentSchedule?.exists ? (
          <EmptyWeeklySchedule
            aiEnabled={jio.aiEnabled}
            hasPlans={selectablePlans.length > 0}
            onStartManual={() => openEditor()}
          />
        ) : (
          <>
            <section className={styles.overviewCard} aria-labelledby="weekly-schedule-title">
              <div className={styles.overviewTop}>
                <div className={styles.overviewHeading}>
                  <h2 id="weekly-schedule-title">{currentSchedule.name}</h2>
                  <p className={styles.weekRange}>
                    {t(($) => $.weekly.weekOf, { date: currentSchedule.weekStartDate })}
                  </p>
                  {currentSchedule.notes && (
                    <p className={styles.overviewNotes}>{currentSchedule.notes}</p>
                  )}
                </div>
                <div className={styles.progressCluster}>
                  <div className={styles.progressMetric}>
                    <span className={styles.progressLabel}>{t(($) => $.weekly.weekProgress)}</span>
                    <span className={styles.progressValue}>
                      <strong>{currentSchedule.completedTrainingDays}</strong> /{' '}
                      {currentSchedule.plannedTrainingDays} {t(($) => $.weekly.sessionsUnit)}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className={styles.cadenceStrip}
                role="group"
                aria-label={t(($) => $.weekly.cadenceLabel)}
              >
                {currentSchedule.days.map((day) => {
                  const key = dayOfWeekKey(day.dayOfWeek)
                  return (
                    <button
                      key={day.dayOfWeek}
                      type="button"
                      className={styles.cadenceCell}
                      data-selected={day.dayOfWeek === selectedDay?.dayOfWeek || undefined}
                      data-kind={day.dayType}
                      data-today={day.isToday || undefined}
                      data-completed={day.completedThisWeek || undefined}
                      data-missing={day.planMissing || undefined}
                      aria-label={t(($) => $.weekly.dayShort[key])}
                      aria-pressed={day.dayOfWeek === selectedDay?.dayOfWeek}
                      onClick={() => setSelectedDow(day.dayOfWeek)}
                    >
                      <span>{t(($) => $.weekly.dayShort[key])}</span>
                      <span className={styles.cadenceBar} aria-hidden="true" />
                    </button>
                  )
                })}
              </div>

              <div className={styles.overviewActions}>
                <div className={styles.cadenceButtons}>
                  <Button
                    type="button"
                    variant="secondary"
                    width="auto"
                    motion="rise"
                    onClick={() => openEditor()}
                  >
                    {t(($) => $.weekly.editSchedule)}
                  </Button>
                  {jio.aiEnabled && (
                    <ButtonLink
                      variant="brand-outline"
                      width="auto"
                      to="/training/plans/ai?mode=weekly"
                    >
                      {t(($) => $.weekly.aiAdjust)}
                      <ArrowIcon direction="up-right" />
                    </ButtonLink>
                  )}
                </div>
                <TextButton type="button" disabled={clearing} onClick={() => setClearOpen(true)}>
                  {t(($) => $.weekly.clearSchedule)}
                </TextButton>
              </div>
            </section>

            <div className={styles.split}>
              <ul className={styles.dayList} role="list">
                {currentSchedule.days.map((day) => {
                  const selected = day.dayOfWeek === selectedDay?.dayOfWeek
                  const key = dayOfWeekKey(day.dayOfWeek)
                  const dayTitle = t(($) => $.weekly.days[key])
                  const mainLabel =
                    day.dayType === 'REST'
                      ? day.label || t(($) => $.weekly.restDay)
                      : day.planMissing
                        ? t(($) => $.weekly.planMissingTitle)
                        : day.planName || t(($) => $.weekly.trainingDay)
                  const subLabel =
                    day.dayType === 'REST'
                      ? day.notes || t(($) => $.weekly.restHintShort)
                      : day.label ||
                        (day.planExerciseCount != null
                          ? t(($) => $.planExerciseCount, { count: day.planExerciseCount })
                          : '')
                  const meta = day.completedThisWeek
                    ? t(($) => $.weekly.completedTag)
                    : day.dayType === 'TRAINING' && day.planExerciseCount != null
                      ? t(($) => $.planExerciseCount, { count: day.planExerciseCount })
                      : t(($) => $.weekly.restShort)

                  return (
                    <li key={day.dayOfWeek} className={styles.dayRow}>
                      <button
                        type="button"
                        className={styles.daySelect}
                        aria-current={selected ? 'true' : undefined}
                        data-kind={day.dayType}
                        data-completed={day.completedThisWeek || undefined}
                        data-missing={day.planMissing || undefined}
                        onClick={() => setSelectedDow(day.dayOfWeek)}
                      >
                        <span className={styles.dayBadge}>
                          <span className={styles.statusDot} aria-hidden="true" />
                          <span>{dayTitle}</span>
                          {day.isToday && (
                            <span className={styles.todayMark}>{t(($) => $.weekly.today)}</span>
                          )}
                        </span>
                        <span className={styles.dayMain}>
                          <strong>{mainLabel}</strong>
                          {subLabel && <span className={styles.daySub}>{subLabel}</span>}
                        </span>
                        <span className={styles.dayMeta}>{meta}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              {selectedDay && (
                <DayDetailPane
                  day={selectedDay}
                  linkedSummary={selectedDay.planId ? plansById.get(selectedDay.planId) : undefined}
                  nextTrainingDay={nextTrainingDay}
                  workout={workout}
                  onEditDay={() => openEditor(selectedDay.dayOfWeek)}
                  onSelectDay={(dow) => setSelectedDow(dow)}
                />
              )}
            </div>
          </>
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
    </div>
  )
}

function DayDetailPane({
  day,
  linkedSummary,
  nextTrainingDay,
  workout,
  onEditDay,
  onSelectDay,
}: {
  day: WeeklyScheduleDayView
  linkedSummary?: PlanSummary
  nextTrainingDay?: WeeklyScheduleDayView
  workout: WorkoutControls
  onEditDay: () => void
  onSelectDay: (dow: number) => void
}) {
  const { t } = useTranslation('training')
  const dayTitle = t(($) => $.weekly.days[dayOfWeekKey(day.dayOfWeek)])

  if (day.dayType === 'REST') {
    return (
      <section className={styles.detailPane} aria-label={dayTitle}>
        <div className={styles.restCard}>
          <div className={styles.detailTitleGroup}>
            <p className={styles.detailEyebrow}>
              {dayTitle}
              {day.isToday ? ` · ${t(($) => $.weekly.today)}` : ''}
            </p>
            <h3>{day.label || t(($) => $.weekly.restDayTitle)}</h3>
          </div>
          <p>{day.notes || t(($) => $.weekly.restDescription)}</p>
          {day.completedThisWeek && day.completedWorkoutId && (
            <div className={styles.detailActions}>
              <span className={styles.completedBadge}>
                {t(($) => $.weekly.completedWorkoutNote, {
                  name: day.completedWorkoutName ?? '',
                })}
              </span>
              <Link to={workoutRoute(day.completedWorkoutId)}>
                {t(($) => $.weekly.viewWorkout)} <ArrowIcon direction="up-right" />
              </Link>
            </div>
          )}
          {nextTrainingDay && nextTrainingDay.planName && (
            <div className={styles.detailActions}>
              <Button
                type="button"
                variant="secondary"
                width="auto"
                motion="rise"
                onClick={() => onSelectDay(nextTrainingDay.dayOfWeek)}
              >
                {t(($) => $.weekly.nextTrainingPreview, {
                  day: t(($) => $.weekly.days[dayOfWeekKey(nextTrainingDay.dayOfWeek)]),
                  name: nextTrainingDay.planName,
                })}
              </Button>
            </div>
          )}
        </div>
      </section>
    )
  }

  if (day.planMissing || !linkedSummary) {
    return (
      <section className={styles.detailPane} aria-label={dayTitle}>
        <div className={styles.missingCard}>
          <div className={styles.detailTitleGroup}>
            <p className={styles.detailEyebrow}>{dayTitle}</p>
            <h3>{t(($) => $.weekly.planMissingTitle)}</h3>
          </div>
          <p>{t(($) => $.weekly.planMissingDescription)}</p>
          <div className={styles.detailActions}>
            <Button type="button" width="auto" onClick={onEditDay}>
              {t(($) => $.weekly.reselectPlan)}
            </Button>
          </div>
        </div>
      </section>
    )
  }

  const noExercises = linkedSummary.exerciseCount === 0
  return (
    <section className={styles.detailPane} aria-label={dayTitle}>
      <div className={styles.detailStatusCard}>
        <div className={styles.detailHeader}>
          <div className={styles.detailTitleGroup}>
            <p className={styles.detailEyebrow}>
              {dayTitle}
              {day.isToday ? ` · ${t(($) => $.weekly.today)}` : ''}
              {day.label ? ` · ${day.label}` : ''}
            </p>
            <h3>{linkedSummary.name}</h3>
          </div>
          <div className={styles.detailActions}>
            {day.completedThisWeek && day.completedWorkoutId && (
              <Link className={styles.completedBadge} to={workoutRoute(day.completedWorkoutId)}>
                {t(($) => $.weekly.completedTag)}
                <ArrowIcon direction="up-right" />
              </Link>
            )}
            <LoadingButton
              type="button"
              width="auto"
              busy={workout.busy && workout.starting === linkedSummary.id}
              busyLabel={t(($) => $.startingWorkout)}
              disabled={workout.busy || !!workout.reason || noExercises}
              onClick={() => workout.start(linkedSummary)}
            >
              {t(($) => $.start)}
            </LoadingButton>
          </div>
        </div>
        {day.notes && <p className={styles.detailNotes}>{day.notes}</p>}
      </div>
      <PlanPreview summary={linkedSummary} busy={workout.busy} />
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
  const heights = [18, 30, 14, 34, 24, 28, 12]
  return (
    <div ref={reveal} className={styles.emptyState}>
      <svg className={styles.emptyIcon} viewBox="0 0 112 56" fill="currentColor" aria-hidden="true">
        {heights.map((height, index) => (
          <rect
            key={index}
            className={styles.rhythmBar}
            data-delay={index}
            x={10 + index * 14}
            y={48 - height}
            width="6"
            height={height}
            rx="3"
          />
        ))}
      </svg>
      <h3>{t(($) => $.weekly.emptyTitle)}</h3>
      <p>{t(($) => $.weekly.emptyDescription)}</p>
      <div className={styles.emptyActions}>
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

function WeeklyScheduleSkeleton() {
  const reveal = useReveal<HTMLDivElement>()
  return (
    <div ref={reveal} className={styles.workspace} aria-hidden="true">
      <div className={styles.skeletonCard}>
        <div className={styles.skeletonTitle}>
          <Skeleton />
        </div>
        <div className={styles.cadenceStrip}>
          {[0, 1, 2, 3, 4, 5, 6].map((slot) => (
            <div key={slot} className={styles.skeletonRow}>
              <Skeleton shape="rectangle" />
            </div>
          ))}
        </div>
      </div>
      <div className={styles.split}>
        <div className={styles.dayList}>
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className={styles.skeletonRow}>
              <Skeleton shape="rectangle" />
            </div>
          ))}
        </div>
        <div className={styles.skeletonCard}>
          <div className={styles.skeletonTitle}>
            <Skeleton />
          </div>
          <div className={styles.skeletonRow}>
            <Skeleton shape="rectangle" />
          </div>
          <div className={styles.skeletonRow}>
            <Skeleton shape="rectangle" />
          </div>
        </div>
      </div>
    </div>
  )
}
