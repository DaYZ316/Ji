import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { ExercisePreviewContent } from '@/shared/ui/glossary/ExercisePreviewContent'
import type { WorkoutSubstituteOption } from './api'
import styles from './WorkoutSubstituteConfirmDialog.module.css'

type Props = {
  option: WorkoutSubstituteOption | null
  loadLabel: string | null
  onConfirm: (option: WorkoutSubstituteOption) => void
  onCancel: () => void
}

export function WorkoutSubstituteConfirmDialog({
  option,
  loadLabel,
  onConfirm,
  onCancel,
}: Props) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const summaryId = useId()
  const open = option !== null
  const [cached, setCached] = useState<{
    option: WorkoutSubstituteOption
    loadLabel: string | null
  } | null>(option ? { option, loadLabel } : null)

  if (option && (cached?.option !== option || cached.loadLabel !== loadLabel)) {
    setCached({ option, loadLabel })
  }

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

  const shownOption = option ?? cached?.option ?? null
  const shownLoadLabel = option ? loadLabel : (cached?.loadLabel ?? null)

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={summaryId}
      onClick={(event) => {
        if (event.target === dialog.current) onCancel()
      }}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
    >
      {shownOption && (
        <div className={styles.shell}>
          <div className={styles.scrollBody}>
            <ExercisePreviewContent
              key={shownOption.exerciseId}
              exerciseId={shownOption.exerciseId}
              titleId={titleId}
              summaryId={summaryId}
              onClose={onCancel}
              onNavigateToDetail={onCancel}
            />
          </div>

          <div className={styles.footer}>
            {(shownOption.reason || shownLoadLabel) && (
              <div className={styles.summaryStrip}>
                <span className={styles.summaryReason}>{shownOption.reason}</span>
                {shownLoadLabel && (
                  <span className={styles.summaryLoadGroup}>
                    {shownOption.hasHistory && (
                      <span className={styles.historyTag}>
                        {t(($) => $.inlineAi.substituteHistoryBadge)}
                      </span>
                    )}
                    <span className={styles.summaryLoad}>{shownLoadLabel}</span>
                  </span>
                )}
              </div>
            )}

            <div className={styles.actions}>
              <Button type="button" variant="secondary" motion="rise" onClick={onCancel}>
                {common(($) => $.picker.cancel)}
              </Button>
              <Button
                type="button"
                variant="primary"
                autoFocus
                onClick={() => onConfirm(shownOption)}
              >
                {t(($) => $.inlineAi.substituteApply)}
              </Button>
            </div>
          </div>
        </div>
      )}
    </dialog>,
    document.body,
  )
}
