import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { TextButton } from '@/shared/ui/TextButton'
import { JioIcon } from './JioIcon'
import type { AiUpgradeReason } from './context'
import styles from './AiUpgradeDialog.module.css'

type AiUpgradeDialogProps = {
  open: boolean
  reason: AiUpgradeReason
  freeLimit: number
  onClose: () => void
}

export function AiUpgradeDialog({ open, reason, freeLimit, onClose }: AiUpgradeDialogProps) {
  const { t } = useTranslation('common')
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [closing, setClosing] = useState(false)

  const finishClose = useCallback(() => {
    setClosing(false)
    onClose()
  }, [onClose])

  const beginClose = useCallback(() => {
    if (closing) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      finishClose()
      return
    }
    setClosing(true)
  }, [closing, finishClose])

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

  if (typeof document === 'undefined' || !open) return null

  const isTrial = reason === 'free_trial_exceeded'

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-closing={closing || undefined}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onAnimationEnd={(event) => {
        if (event.target === dialog.current && closing) {
          finishClose()
        }
      }}
      onClick={(event) => {
        if (event.target === dialog.current) beginClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        beginClose()
      }}
    >
      <div className={styles.topBar}>
        <div className={styles.identity}>
          <JioIcon state="idle" className={styles.mark} />
          <span className={styles.tierBadge}>Go / Plus</span>
        </div>
        <button
          type="button"
          className={styles.closeButton}
          aria-label={t(($) => $.aiUpgrade.dismiss)}
          onClick={beginClose}
        >
          <CloseIcon />
        </button>
      </div>

      <h2 id={titleId} className={styles.title}>
        {isTrial ? t(($) => $.aiUpgrade.trialTitle) : t(($) => $.aiUpgrade.deepTitle)}
      </h2>
      <p id={descriptionId} className={styles.description}>
        {isTrial
          ? t(($) => $.aiUpgrade.trialDescription, { limit: Math.max(1, freeLimit) })
          : t(($) => $.aiUpgrade.deepDescription)}
      </p>

      <ol className={styles.specList}>
        <li className={styles.specRow}>
          <span className={styles.specIndex} aria-hidden="true">
            01
          </span>
          <span className={styles.specText}>{t(($) => $.aiUpgrade.benefitsGo)}</span>
        </li>
        <li className={styles.specRow}>
          <span className={styles.specIndex} aria-hidden="true">
            02
          </span>
          <span className={styles.specText}>{t(($) => $.aiUpgrade.benefitsPlus)}</span>
        </li>
      </ol>

      <div className={styles.actions}>
        <TextButton autoFocus onClick={beginClose}>
          {t(($) => $.aiUpgrade.dismiss)}
        </TextButton>
        <Button
          variant="primary"
          width="auto"
          onClick={() => {
            setClosing(false)
            onClose()
            void navigate('/membership')
          }}
        >
          <ArrowButtonContent direction="right" label={t(($) => $.aiUpgrade.upgrade)} />
        </Button>
      </div>
    </dialog>,
    document.body,
  )
}
