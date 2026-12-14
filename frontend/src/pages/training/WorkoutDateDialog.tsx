import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@/shared/api/client'
import type { WorkoutStatus } from '@/shared/training/currentWorkout'
import { Button } from '@/shared/ui/Button'
import { DatePicker } from '@/shared/ui/DatePicker'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useToast } from '@/shared/ui/toast/toastContext'
import { fetchWorkoutSession, type Session, stamp, type Stamp, updateWorkoutDate } from './api'
import { localDay } from './historyCalendar'
import { useTrainingMutation } from './useTrainingResource'
import styles from './WorkoutDateDialog.module.css'

export type WorkoutDateTarget = {
  id: string
  name: string
  status: WorkoutStatus
  startedAt: string
  quickLogged?: boolean
  version?: number
}

export function WorkoutDateDialog({
  open,
  target,
  onClose,
  onUpdated,
}: {
  open: boolean
  target?: WorkoutDateTarget
  onClose: () => void
  onUpdated: (session: Session, newDate: string) => void
}) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descId = useId()
  const dateId = useId()
  const today = localDay()
  const initialDate = target ? localDay(new Date(target.startedAt)) : today
  const [date, setDate] = useState(initialDate)
  const attempt = useRef<{ key: string; stamp: Stamp } | undefined>(undefined)
  const { busy, run } = useTrainingMutation()

  useEffect(() => {
    if (!open || !target) return
    setDate(localDay(new Date(target.startedAt)))
    attempt.current = undefined
  }, [open, target])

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
  const canSubmit = !!target && validDate && !busy

  function submit() {
    if (!canSubmit || !target) return
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    const key = `${target.id}:${date}:${timeZone}`
    void run(
      async (signal) => {
        if (attempt.current?.key !== key) {
          const version =
            target.version ?? (await fetchWorkoutSession(target.id, signal)).version
          attempt.current = { key, stamp: stamp(version) }
        }
        return updateWorkoutDate(
          target.id,
          {
            ...attempt.current.stamp,
            date,
            timeZone,
          },
          signal,
        )
      },
      (updated) => {
        attempt.current = undefined
        window.dispatchEvent(new CustomEvent('ji:workout-updated'))
        window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
        toast.show({
          id: 'training-date-updated',
          tone: 'success',
          title: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.changeDate.savedTitle)}
            </LocalizedText>
          ),
          description: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.changeDate.savedDescription, { date })}
            </LocalizedText>
          ),
        })
        onUpdated(updated, date)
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
        <h2 id={titleId}>{t(($) => $.changeDate.title)}</h2>
        {target && (
          <div className={styles.targetRow}>
            <span className={styles.targetName}>{target.name}</span>
            {target.quickLogged && (
              <span className={styles.quickLogBadge}>{t(($) => $.quickLog.badge)}</span>
            )}
          </div>
        )}
        <p id={descId} className={styles.description}>
          {t(($) => $.changeDate.description)}
        </p>
        <div className={styles.dateField}>
          <DatePicker
            id={dateId}
            name="workout-date"
            label={t(($) => $.changeDate.dateLabel)}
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
            busyLabel={t(($) => $.changeDate.saving)}
            disabled={!canSubmit}
            onClick={submit}
          >
            {t(($) => $.changeDate.confirm)}
          </LoadingButton>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
