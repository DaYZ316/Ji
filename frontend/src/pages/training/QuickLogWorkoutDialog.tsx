import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@/shared/api/client'
import { Button } from '@/shared/ui/Button'
import { DatePicker } from '@/shared/ui/DatePicker'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  type PlanSummary,
  quickLogWorkout,
  type QuickLogWorkoutInput,
  type Session,
} from './api'
import { localDay } from './historyCalendar'
import { useTrainingMutation } from './useTrainingResource'
import styles from './QuickLogWorkoutDialog.module.css'

export type QuickLogPlan = Pick<PlanSummary, 'id' | 'name' | 'version' | 'exerciseCount'>

export function QuickLogWorkoutDialog({
  open,
  plan,
  plans,
  initialDate,
  onClose,
  onSuccess,
}: {
  open: boolean
  plan?: QuickLogPlan
  plans?: readonly PlanSummary[]
  initialDate?: string
  onClose: () => void
  onSuccess: (session: Session, date: string) => void
}) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descId = useId()
  const planSelectId = useId()
  const dateId = useId()
  const today = localDay()
  const selectablePlans = useMemo(
    () => (plans ?? []).filter((item) => item.exerciseCount > 0),
    [plans],
  )
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [date, setDate] = useState(today)
  const attempt = useRef<{ key: string; operationId: string; occurredAt: string } | undefined>(
    undefined,
  )
  const { busy, run } = useTrainingMutation()

  const resolvedDate = initialDate && initialDate <= today ? initialDate : today
  const activePlan =
    plan ?? selectablePlans.find((item) => item.id === selectedPlanId) ?? selectablePlans[0]

  useEffect(() => {
    if (!open) return
    setDate(resolvedDate)
    if (!plan) {
      setSelectedPlanId((prev) =>
        selectablePlans.some((item) => item.id === prev) ? prev : (selectablePlans[0]?.id ?? ''),
      )
    }
    attempt.current = undefined
  }, [open, plan, resolvedDate, selectablePlans])

  useEffect(() => {
    const node = dialog.current
    if (!open || !node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = overflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= '2000-01-01' && date <= today
  const canSubmit = !!activePlan && activePlan.exerciseCount > 0 && validDate && !busy

  function submit() {
    if (!canSubmit || !activePlan) return
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    const attemptKey = `${activePlan.id}:${activePlan.version}:${date}:${timeZone}`
    if (attempt.current?.key !== attemptKey) {
      attempt.current = {
        key: attemptKey,
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
      }
    }
    const payload: QuickLogWorkoutInput = {
      operationId: attempt.current.operationId,
      occurredAt: attempt.current.occurredAt,
      planId: activePlan.id,
      planVersion: activePlan.version,
      date,
      timeZone,
    }
    const planName = activePlan.name
    void run(
      (signal) => quickLogWorkout(payload, signal),
      (session) => {
        attempt.current = undefined
        window.dispatchEvent(new CustomEvent('ji:workout-updated'))
        window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
        toast.show({
          id: 'training-quick-log-saved',
          tone: 'success',
          title: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.quickLog.savedTitle, { name: planName })}
            </LocalizedText>
          ),
          description: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.quickLog.savedDescription, { date })}
            </LocalizedText>
          ),
        })
        onSuccess(session, date)
      },
      (error) => {
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          error.status !== 408 &&
          error.status !== 429
        ) {
          attempt.current = undefined
        }
      },
    )
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClick={(event) => {
        if (event.target === dialog.current && !busy) onClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <div className={styles.content}>
        <h2 id={titleId}>{t(($) => $.quickLog.title)}</h2>
        {plan ? (
          <p className={styles.targetName}>{plan.name}</p>
        ) : (
          <div className={styles.fieldGroup}>
            <label htmlFor={planSelectId} className={styles.fieldLabel}>
              {t(($) => $.quickLog.planLabel)}
            </label>
            <SearchSelect
              id={planSelectId}
              value={activePlan?.id ?? ''}
              disabled={busy || selectablePlans.length === 0}
              selectedLabel={
                activePlan
                  ? `${activePlan.name} (${t(($) => $.planExerciseCount, { count: activePlan.exerciseCount })})`
                  : t(($) => $.quickLog.noPlans)
              }
              onChange={(event) => setSelectedPlanId(event.target.value)}
            >
              {selectablePlans.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({t(($) => $.planExerciseCount, { count: item.exerciseCount })})
                </option>
              ))}
            </SearchSelect>
          </div>
        )}
        <p id={descId} className={styles.description}>
          {t(($) => $.quickLog.description)}
        </p>
        <div className={styles.dateField}>
          <DatePicker
            id={dateId}
            name="quick-log-date"
            label={t(($) => $.quickLog.dateLabel)}
            value={date}
            max={today}
            required
            allowClear={false}
            openOnInputClick
            disabled={busy}
            onValueChange={setDate}
          />
        </div>
        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            autoFocus
            disabled={busy}
            onClick={onClose}
          >
            {common(($) => $.picker.cancel)}
          </Button>
          <LoadingButton
            type="button"
            variant="primary"
            busy={busy}
            busyLabel={t(($) => $.quickLog.saving)}
            disabled={!canSubmit}
            onClick={submit}
          >
            {t(($) => $.quickLog.confirm)}
          </LoadingButton>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
