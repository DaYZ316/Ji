import { type ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import styles from './BottomSheet.module.css'

export interface BottomSheetProps {
  open: boolean
  onClose: () => void
  id?: string
  ariaLabel?: string
  ariaLabelledBy?: string
  ariaDescribedBy?: string
  showHandle?: boolean
  header?: ReactNode
  className?: string
  bodyClassName?: string
  returnFocusTo?: HTMLElement | null
  children: ReactNode
}

/**
 * Reusable flush bottom-edge sheet backed by a native modal <dialog>.
 * Preserves content during the paired slide-out transition and locks background scroll while open.
 */
export function BottomSheet({
  open,
  onClose,
  id,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  showHandle = true,
  header,
  className,
  bodyClassName,
  returnFocusTo = null,
  children,
}: BottomSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (returnFocusTo) returnFocusRef.current = returnFocusTo
  }, [returnFocusTo])

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    const trigger =
      returnFocusRef.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    if (!node.open) node.showModal()
    return () => {
      if (node.open) node.close()
      document.documentElement.style.overflow = previousOverflow
      const focusTarget = returnFocusRef.current ?? trigger
      returnFocusRef.current = null
      if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true })
    }
  }, [open])

  if (typeof document === 'undefined') return null

  return createPortal(
    <dialog
      ref={dialog}
      id={id}
      className={className ? `${styles.sheet} ${className}` : styles.sheet}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      {showHandle && (
        <div className={styles.handleWrap} aria-hidden="true">
          <span className={styles.handle} />
        </div>
      )}
      {header && <div className={styles.header}>{header}</div>}
      <div className={bodyClassName ? `${styles.body} ${bodyClassName}` : styles.body}>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
