import type { ComponentProps, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { CloseIcon } from './CloseIcon'
import styles from './ImageViewer.module.css'

export function ImageViewer({
  ref,
  src,
  alt,
  closeLabel,
  onClose,
  referrerPolicy,
  contained = false,
}: {
  ref: RefObject<HTMLDialogElement | null>
  src: string
  alt: string
  closeLabel: string
  onClose?: () => void
  referrerPolicy?: ComponentProps<'img'>['referrerPolicy']
  contained?: boolean
}) {
  if (typeof document === 'undefined') return null
  return createPortal(
    <dialog
      ref={ref}
      className={styles.viewer}
      data-contained={contained || undefined}
      aria-label={alt}
      autoFocus
      onClose={onClose}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        if (event.target === event.currentTarget || event.target instanceof HTMLImageElement)
          event.currentTarget.close()
      }}
    >
      <img src={src} alt={alt} referrerPolicy={referrerPolicy} loading="lazy" />
      <Button
        type="button"
        variant="secondary"
        shape="circle"
        className={styles.close}
        aria-label={closeLabel}
        onClick={() => ref.current?.close()}
      >
        <CloseIcon />
      </Button>
    </dialog>,
    document.body,
  )
}
