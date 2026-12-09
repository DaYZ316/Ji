import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import type { Values } from './api'
import { valueFieldLimits, type ValueField } from './values'
import styles from './WorkoutNumberSheet.module.css'

const STEP_DELTAS: Record<ValueField, readonly number[]> = {
  weight: [-5, -2.5, 2.5, 5],
  reps: [-2, -1, 1, 2],
  durationSeconds: [-15, -5, 5, 15],
  distanceMeters: [-100, -50, 50, 100],
}

function formatNumberBuffer(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ''
  return String(value)
}

function clampFieldValue(field: ValueField, raw: number): number {
  const limits = valueFieldLimits(field)
  const clamped = Math.max(limits.min, Math.min(limits.max, raw))
  return field === 'reps' ? Math.round(clamped) : Math.round(clamped * 1000) / 1000
}

function parseBuffer(raw: string, field: ValueField): number | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '.') return null
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return null
  return clampFieldValue(field, parsed)
}

function formatStepDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta)
}

/** 手机端训练专用底部单手数字输入面板。 */
export function WorkoutNumberSheet({
  open,
  exerciseLabel,
  setNumber,
  fields,
  activeField,
  fieldLabels,
  fieldUnits,
  values,
  previousValues,
  onChangeField,
  onSelectField,
  onClose,
}: {
  open: boolean
  exerciseLabel: string
  setNumber: number
  fields: ValueField[]
  activeField: ValueField
  fieldLabels: Record<ValueField, string>
  fieldUnits: Record<ValueField, string>
  values: Values
  previousValues?: Values | null
  onChangeField: (field: ValueField, value: number | null) => void
  onSelectField: (field: ValueField) => void
  onClose: () => void
}) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [rawInput, setRawInput] = useState('')
  const [pristine, setPristine] = useState(true)

  const syncToken = open ? `${activeField}:${String(values[activeField] ?? '')}` : 'closed'
  const [lastSyncToken, setLastSyncToken] = useState(syncToken)
  if (syncToken !== lastSyncToken) {
    setLastSyncToken(syncToken)
    if (open) {
      setRawInput(formatNumberBuffer(values[activeField]))
      setPristine(true)
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])

  if (typeof document === 'undefined') return null

  const allowDecimal = activeField !== 'reps'
  const fieldIndex = fields.indexOf(activeField)
  const nextField =
    fieldIndex >= 0 && fieldIndex + 1 < fields.length ? fields[fieldIndex + 1] : null
  const previousValue = previousValues?.[activeField] ?? null
  const stepDeltas = STEP_DELTAS[activeField]

  function handleDigit(digit: string) {
    setRawInput((current) => {
      if (pristine || current === '0') {
        return digit
      }
      if (current.length >= 10) return current
      const dotIndex = current.indexOf('.')
      if (dotIndex >= 0 && current.length - dotIndex > 3) return current
      return current + digit
    })
    setPristine(false)
  }

  function handleDecimal() {
    if (!allowDecimal) return
    setRawInput((current) => {
      if (pristine || current === '') return '0.'
      if (current.includes('.')) return current
      return `${current}.`
    })
    setPristine(false)
  }

  function handleBackspace() {
    setRawInput((current) => current.slice(0, -1))
    setPristine(false)
  }

  function handleNudge(delta: number) {
    const parsed = parseBuffer(rawInput, activeField)
    const base = parsed ?? 0
    const next = clampFieldValue(activeField, base + delta)
    setRawInput(String(next))
    setPristine(false)
  }

  function handleUsePrevious() {
    if (previousValue === null || previousValue === undefined) return
    setRawInput(String(clampFieldValue(activeField, previousValue)))
    setPristine(false)
  }

  function handleSwitchField(target: ValueField) {
    if (target === activeField) return
    onChangeField(activeField, parseBuffer(rawInput, activeField))
    onSelectField(target)
  }

  function handleClear() {
    setRawInput('')
    setPristine(false)
  }

  function handleConfirm() {
    onChangeField(activeField, parseBuffer(rawInput, activeField))
    onClose()
  }

  function handleNextField() {
    if (!nextField) {
      handleConfirm()
      return
    }
    onChangeField(activeField, parseBuffer(rawInput, activeField))
    onSelectField(nextField)
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.sheet}
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      {open && (
        <div className={styles.sheetBody}>
          <header className={styles.sheetHeader}>
            <div className={styles.sheetHeading}>
              <h2 id={titleId} className={styles.sheetTitle}>
                {exerciseLabel}
              </h2>
              <span className={styles.sheetSubtitle}>
                {t(($) => $.set, { number: setNumber })} · {fieldLabels[activeField]}
              </span>
            </div>
            <Button
              variant="secondary"
              shape="circle"
              size="sm"
              className={styles.closeButton}
              aria-label={t(($) => $.numberSheet.close)}
              onClick={onClose}
            >
              <CloseIcon />
            </Button>
          </header>

          {fields.length > 1 && (
            <div
              className={styles.fieldTabs}
              role="tablist"
              aria-label={t(($) => $.numberSheet.title)}
            >
              {fields.map((field) => (
                <button
                  key={field}
                  type="button"
                  role="tab"
                  aria-selected={field === activeField}
                  className={styles.fieldTab}
                  onClick={() => handleSwitchField(field)}
                >
                  <span>{fieldLabels[field]}</span>
                  <span className={styles.fieldTabValue}>
                    {field === activeField ? rawInput || '—' : (values[field] ?? '—')}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className={styles.readout} aria-live="polite">
            <strong className={styles.readoutValue} data-empty={!rawInput || undefined}>
              {rawInput || '—'}
            </strong>
            <span className={styles.readoutUnit}>{fieldUnits[activeField]}</span>
          </div>

          <div className={styles.quickStrip} data-scrollbar="hidden">
            {stepDeltas.map((delta) => (
              <button
                key={delta}
                type="button"
                className={styles.quickChip}
                onClick={() => handleNudge(delta)}
              >
                {formatStepDelta(delta)}
              </button>
            ))}
            {previousValue !== null && previousValue !== undefined && (
              <button
                type="button"
                className={`${styles.quickChip} ${styles.previousChip}`}
                onClick={handleUsePrevious}
              >
                {t(($) => $.numberSheet.useLast, {
                  value: `${previousValue}${fieldUnits[activeField]}`,
                })}
              </button>
            )}
          </div>

          <div className={styles.keypad} role="group" aria-label={fieldLabels[activeField]}>
            {(['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const).map((digit) => (
              <button
                key={digit}
                type="button"
                className={styles.keyButton}
                onClick={() => handleDigit(digit)}
              >
                {digit}
              </button>
            ))}
            {allowDecimal ? (
              <button
                type="button"
                className={styles.keyButton}
                aria-label={t(($) => $.numberSheet.decimal)}
                onClick={handleDecimal}
              >
                .
              </button>
            ) : (
              <span className={styles.keySpacer} aria-hidden="true" />
            )}
            <button type="button" className={styles.keyButton} onClick={() => handleDigit('0')}>
              0
            </button>
            <button
              type="button"
              className={`${styles.keyButton} ${styles.keyBackspace}`}
              aria-label={t(($) => $.numberSheet.backspace)}
              onClick={handleBackspace}
            >
              ⌫
            </button>
          </div>

          <div className={styles.footerActions}>
            <Button
              variant="secondary"
              width="compact"
              className={styles.footerClear}
              onClick={handleClear}
            >
              {common(($) => $.picker.clear)}
            </Button>
            {nextField ? (
              <div className={styles.footerPrimaryGroup}>
                <Button variant="secondary" width="compact" onClick={handleConfirm}>
                  {common(($) => $.picker.confirm)}
                </Button>
                <Button variant="primary" width="default" onClick={handleNextField}>
                  {t(($) => $.numberSheet.nextField, { field: fieldLabels[nextField] })}
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                width="default"
                className={styles.footerConfirm}
                onClick={handleConfirm}
              >
                {common(($) => $.picker.confirm)}
              </Button>
            )}
          </div>
        </div>
      )}
    </dialog>,
    document.body,
  )
}
