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

const DRAG_DEADZONE = 4
const DISMISS_RATIO = 0.28
const DISMISS_VELOCITY_PX_MS = 0.55
const DISMISS_MIN_DISTANCE = 24
const UPWARD_RESISTANCE_MAX = 12
const UPWARD_RESISTANCE_SPAN = 48
const NO_DRAG_SELECTOR =
  '[data-no-sheet-drag], input, textarea, select, [contenteditable="true"], [role="slider"]'

function isBodyScrollBlocked(target: EventTarget | null, body: HTMLDivElement | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.closest(NO_DRAG_SELECTOR)) return true
  if (!body || !body.contains(target)) return false

  let current: Element | null = target
  while (current) {
    const computed = getComputedStyle(current)
    const overflowY = computed.overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      current.scrollHeight > current.clientHeight + 1 &&
      current.scrollTop > 1
    ) {
      return true
    }
    if (current === body) break
    current = current.parentElement
  }
  return false
}

function clearDragStyles(node: HTMLDialogElement) {
  node.removeAttribute('data-dragging')
  node.style.removeProperty('--sheet-drag-y')
  node.style.removeProperty('--sheet-backdrop-opacity')
}

/**
 * Reusable flush bottom-edge sheet backed by a native modal <dialog>.
 * Preserves content during the paired slide-out transition, locks background scroll while open,
 * and supports touch drag-to-dismiss with spring snap-back.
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
  const bodyRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (returnFocusTo) returnFocusRef.current = returnFocusTo
  }, [returnFocusTo])

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    clearDragStyles(node)
    const trigger =
      returnFocusRef.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    if (!node.open) node.showModal()
    return () => {
      node.removeAttribute('data-dragging')
      if (node.open) node.close()
      document.documentElement.style.overflow = previousOverflow
      const focusTarget = returnFocusRef.current ?? trigger
      returnFocusRef.current = null
      if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return

    let activeCleanup: (() => void) | null = null
    let rafId = 0
    let pendingVars: { dragY: number; backdropOpacity: number } | null = null

    function cancelFrame() {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      pendingVars = null
    }

    function applyDragVars(dragY: number, backdropOpacity: number) {
      if (!node) return
      node.style.setProperty('--sheet-drag-y', `${dragY.toFixed(1)}px`)
      node.style.setProperty('--sheet-backdrop-opacity', backdropOpacity.toFixed(3))
    }

    function scheduleDragVars(dragY: number, backdropOpacity: number) {
      pendingVars = { dragY, backdropOpacity }
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        const next = pendingVars
        pendingVars = null
        if (next) applyDragVars(next.dragY, next.backdropOpacity)
      })
    }

    function detachActiveGesture() {
      activeCleanup?.()
      activeCleanup = null
    }

    function onTouchStart(event: TouchEvent) {
      if (!node || event.touches.length !== 1) return
      const body = bodyRef.current
      if (isBodyScrollBlocked(event.target, body)) return

      const touch = event.touches[0]
      if (!touch) return

      detachActiveGesture()

      const startedInBody = Boolean(
        body && event.target instanceof Node && body.contains(event.target),
      )
      const bodyCanScroll = Boolean(body && body.scrollHeight > body.clientHeight + 1)
      const sheetHeight = Math.max(240, node.getBoundingClientRect().height)
      const startX = touch.clientX
      const startY = touch.clientY
      let lastY = startY
      let lastTime = performance.now()
      let velocity = 0
      let dragY = 0
      let phase: 'pending' | 'dragging' | 'rejected' = 'pending'

      const onTouchMove = (moveEvent: TouchEvent) => {
        if (moveEvent.touches.length !== 1) {
          detachActiveGesture()
          cancelFrame()
          if (phase === 'dragging') clearDragStyles(node)
          phase = 'rejected'
          return
        }

        const current = moveEvent.touches[0]
        if (!current) return
        const dx = current.clientX - startX
        const dy = current.clientY - startY

        if (phase === 'pending') {
          if (Math.hypot(dx, dy) < DRAG_DEADZONE) return
          if (Math.abs(dx) > Math.abs(dy) || (startedInBody && dy < 0 && bodyCanScroll)) {
            phase = 'rejected'
            detachActiveGesture()
            return
          }
          if (dy <= 0 && !startedInBody && Math.abs(dy) < DRAG_DEADZONE) return
          phase = 'dragging'
          node.setAttribute('data-dragging', '')
        }

        if (phase !== 'dragging') return
        if (moveEvent.cancelable) moveEvent.preventDefault()

        const now = performance.now()
        const dt = Math.max(1, now - lastTime)
        const instantVelocity = (current.clientY - lastY) / dt
        velocity = velocity * 0.6 + instantVelocity * 0.4
        lastY = current.clientY
        lastTime = now

        dragY = dy >= 0 ? dy : -UPWARD_RESISTANCE_MAX * (1 - Math.exp(dy / UPWARD_RESISTANCE_SPAN))
        const backdropOpacity = Math.max(0.15, 1 - Math.max(0, dragY) / sheetHeight)
        scheduleDragVars(dragY, backdropOpacity)
      }

      const finishGesture = (endEvent: TouchEvent) => {
        detachActiveGesture()
        cancelFrame()
        const wasDragging = phase === 'dragging'
        phase = 'rejected'
        if (!wasDragging) return

        const shouldDismiss =
          endEvent.type === 'touchend' &&
          (dragY > sheetHeight * DISMISS_RATIO ||
            (dragY > DISMISS_MIN_DISTANCE && velocity > DISMISS_VELOCITY_PX_MS))

        if (shouldDismiss) {
          applyDragVars(dragY, Math.max(0.15, 1 - Math.max(0, dragY) / sheetHeight))
          node.removeAttribute('data-dragging')
          onCloseRef.current()
          return
        }

        clearDragStyles(node)
      }

      node.addEventListener('touchmove', onTouchMove, { passive: false })
      node.addEventListener('touchend', finishGesture)
      node.addEventListener('touchcancel', finishGesture)
      activeCleanup = () => {
        node.removeEventListener('touchmove', onTouchMove)
        node.removeEventListener('touchend', finishGesture)
        node.removeEventListener('touchcancel', finishGesture)
      }
    }

    node.addEventListener('touchstart', onTouchStart, { passive: true })
    return () => {
      cancelFrame()
      detachActiveGesture()
      node.removeEventListener('touchstart', onTouchStart)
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
      <div
        ref={bodyRef}
        className={bodyClassName ? `${styles.body} ${bodyClassName}` : styles.body}
      >
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
