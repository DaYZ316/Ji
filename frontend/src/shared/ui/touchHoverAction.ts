export const TOUCH_HOVER_EVENT = 'ji-touch-hover'

const TARGET_SELECTOR = [
  '[data-button-motion]',
  '[data-circle-hover]',
  '[data-touch-hover-action]',
  'button:has([data-arrow-direction], [data-add-icon], [data-close-icon], [data-copy-icon])',
  'a[href]:has([data-arrow-direction], [data-add-icon], [data-close-icon], [data-copy-icon])',
].join(', ')

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const TOUCH_DRAG_CANCEL_PX = 10
const RELEASE_HOLD_MS = 120
const TRANSITION_RELEASE_FALLBACK_MS = 900

function findTarget(node: EventTarget | null): HTMLElement | null {
  if (!(node instanceof Element)) return null
  const match = node.closest<HTMLElement>(TARGET_SELECTOR)
  return match ?? null
}

function isInactive(element: HTMLElement): boolean {
  if (!element.isConnected) return true
  if (element.matches(':disabled, [aria-disabled="true"], [aria-busy="true"]')) return true
  return Boolean(element.closest('[inert], [hidden], fieldset:disabled'))
}

function isImmediateTarget(element: HTMLElement): boolean {
  return (
    element.hasAttribute('data-touch-hover-immediate') ||
    Boolean(element.closest('[data-touch-hover-immediate]'))
  )
}

export function installTouchHoverAction(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {}
  }

  let active: { target: HTMLElement; pointerId: number; startX: number; startY: number } | null =
    null
  const releaseCleanups = new WeakMap<HTMLElement, () => void>()
  const trackedTargets = new Set<HTMLElement>()

  function cancelPendingRelease(target: HTMLElement) {
    const cleanup = releaseCleanups.get(target)
    if (!cleanup) return
    cleanup()
    releaseCleanups.delete(target)
    trackedTargets.delete(target)
  }

  function clearTouchHover(target: HTMLElement) {
    cancelPendingRelease(target)
    if (target.hasAttribute('data-touch-hover')) {
      target.removeAttribute('data-touch-hover')
      target.dispatchEvent(new Event(TOUCH_HOVER_EVENT))
    }
  }

  function clearActive() {
    if (!active) return
    const current = active.target
    active = null
    clearTouchHover(current)
  }

  function scheduleRelease(target: HTMLElement) {
    cancelPendingRelease(target)
    let cancelled = false
    let holdTimer = 0
    let fallbackTimer = 0
    let observer: MutationObserver | null = null

    const cleanup = () => {
      cancelled = true
      window.clearTimeout(holdTimer)
      window.clearTimeout(fallbackTimer)
      observer?.disconnect()
      observer = null
    }
    releaseCleanups.set(target, cleanup)
    trackedTargets.add(target)

    const releaseNow = () => {
      if (cancelled) return
      releaseCleanups.delete(target)
      trackedTargets.delete(target)
      window.clearTimeout(holdTimer)
      window.clearTimeout(fallbackTimer)
      observer?.disconnect()
      observer = null
      if (!target.isConnected) return
      if (target.hasAttribute('data-touch-hover')) {
        target.removeAttribute('data-touch-hover')
        target.dispatchEvent(new Event(TOUCH_HOVER_EVENT))
      }
    }

    holdTimer = window.setTimeout(() => {
      if (cancelled) return
      if (!target.isConnected) {
        cleanup()
        releaseCleanups.delete(target)
        trackedTargets.delete(target)
        return
      }
      const root = document.documentElement
      if (
        typeof MutationObserver === 'function' &&
        root.matches('[data-route-transition], [data-theme-transition]')
      ) {
        observer = new MutationObserver(() => {
          if (!root.matches('[data-route-transition], [data-theme-transition]')) {
            releaseNow()
          }
        })
        observer.observe(root, {
          attributes: true,
          attributeFilter: ['data-route-transition', 'data-theme-transition'],
        })
        fallbackTimer = window.setTimeout(releaseNow, TRANSITION_RELEASE_FALLBACK_MS)
        return
      }
      releaseNow()
    }, RELEASE_HOLD_MS)
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== 'touch') {
      clearActive()
      return
    }
    const target = findTarget(event.target)
    if (active && active.target !== target) {
      clearActive()
    }
    if (!target || isInactive(target) || isImmediateTarget(target)) return
    if (window.matchMedia(REDUCED_MOTION).matches) return
    if (target.getAttribute('aria-expanded') === 'true') return

    cancelPendingRelease(target)
    active = {
      target,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    }
    if (!target.hasAttribute('data-touch-hover')) {
      target.setAttribute('data-touch-hover', '')
      target.dispatchEvent(new Event(TOUCH_HOVER_EVENT))
    }
  }

  function onPointerMove(event: PointerEvent) {
    if (!active || event.pointerType !== 'touch' || event.pointerId !== active.pointerId) return
    if (
      Math.hypot(event.clientX - active.startX, event.clientY - active.startY) >
      TOUCH_DRAG_CANCEL_PX
    ) {
      clearActive()
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (!active || event.pointerType !== 'touch' || event.pointerId !== active.pointerId) return
    const target = active.target
    active = null
    scheduleRelease(target)
  }

  function onPointerCancel(event: PointerEvent) {
    if (active && event.pointerId === active.pointerId) {
      clearActive()
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      clearActive()
    }
  }

  function onVisibilityChange() {
    if (document.hidden) {
      clearActive()
    }
  }

  function onPageHide() {
    clearActive()
  }

  document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true })
  document.addEventListener('pointermove', onPointerMove, { capture: true, passive: true })
  document.addEventListener('pointerup', onPointerUp, { capture: true, passive: true })
  document.addEventListener('pointercancel', onPointerCancel, { capture: true, passive: true })
  document.addEventListener('keydown', onKeyDown, { capture: true })
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', onPageHide)

  return () => {
    clearActive()
    for (const target of trackedTargets) {
      clearTouchHover(target)
    }
    trackedTargets.clear()
    document.removeEventListener('pointerdown', onPointerDown, { capture: true })
    document.removeEventListener('pointermove', onPointerMove, { capture: true })
    document.removeEventListener('pointerup', onPointerUp, { capture: true })
    document.removeEventListener('pointercancel', onPointerCancel, { capture: true })
    document.removeEventListener('keydown', onKeyDown, { capture: true })
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', onPageHide)
  }
}
