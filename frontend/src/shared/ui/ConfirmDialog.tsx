import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import { LoadingButton } from './LoadingButton'
import styles from './ConfirmDialog.module.css'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  busyLabel?: string
  intent?: 'default' | 'danger'
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  busyLabel,
  intent = 'default',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useTranslation()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const resolvedConfirmLabel = confirmLabel ?? t(($) => $.picker.confirm)
  const resolvedCancelLabel = cancelLabel ?? t(($) => $.picker.cancel)

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])

  if (typeof document === 'undefined') return null

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-intent={intent}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClick={(event) => {
        if (event.target === dialog.current && !busy) onCancel()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <div className={styles.content}>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            autoFocus
            disabled={busy}
            onClick={onCancel}
          >
            {resolvedCancelLabel}
          </Button>
          <LoadingButton
            type="button"
            variant={intent === 'danger' ? 'danger' : 'primary'}
            busy={busy}
            busyLabel={busyLabel ?? resolvedConfirmLabel}
            disabled={busy}
            onClick={onConfirm}
          >
            {resolvedConfirmLabel}
          </LoadingButton>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
