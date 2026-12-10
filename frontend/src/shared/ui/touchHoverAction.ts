export const TOUCH_HOVER_EVENT = 'ji-touch-hover'

const TARGET_SELECTOR = [
  '[data-button-motion]',
  '[data-circle-hover]',
  '[data-touch-hover-action]',
  'button:has([data-arrow-direction], [data-add-icon], [data-close-icon], [data-copy-icon])',
  'a[href]:has([data-arrow-direction], [data-add-icon], [data-close-icon], [data-copy-icon])',
].join(', ')

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const HOVER_NONE = '(hover: none)'
const TOUCH_TAP_WINDOW_MS = 1000
const MAX_TRANSITION_DURATION_MS = 500
const MAX_WAIT_MS = 420
const SAFETY_BUFFER_MS = 32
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

function parseDurationMs(value: string): number {
  let max = 0
  for (const raw of value.split(',')) {
    const token = raw.trim()
    if (!token) continue
    const numeric = Number.parseFloat(token)
    if (!Number.isFinite(numeric) || numeric <= 0) continue
    const ms = token.endsWith('ms') ? numeric : token.endsWith('s') ? numeric * 1000 : 0
    if (ms > 0 && ms <= MAX_TRANSITION_DURATION_MS && ms > max) {
      max = ms
    }
  }
  return max
}

function readExplicitDurationMs(element: HTMLElement): number | null {
  if (!element.hasAttribute('data-touch-hover-duration')) return null
  const parsed = Number.parseFloat(element.getAttribute('data-touch-hover-duration') ?? '')
  if (!Number.isFinite(parsed)) return 0
  return Math.max(0, Math.min(MAX_WAIT_MS, parsed))
}

function readFallbackDurationMs(element: HTMLElement): number {
  const explicit = readExplicitDurationMs(element)
  if (explicit !== null) return explicit
  if (element.getAttribute('aria-expanded') === 'true') return 0
  if (element.hasAttribute('data-button-motion') && element.dataset.buttonMotion !== 'fade') {
    const progress = Number.parseFloat(
      getComputedStyle(element, '::before').getPropertyValue('--button-fill-progress'),
    )
    if (Number.isFinite(progress) && progress >= 0.99) return 0
  }
  const hostDuration = parseDurationMs(getComputedStyle(element).transitionDuration)
  const beforeDuration = parseDurationMs(getComputedStyle(element, '::before').transitionDuration)
  return Math.min(MAX_WAIT_MS, Math.max(hostDuration, beforeDuration))
}

async function waitForHoverAnimation(
  element: HTMLElement,
  signal: { cancelled: boolean },
): Promise<void> {
  const explicit = readExplicitDurationMs(element)
  const animations =
    typeof element.getAnimations === 'function' ? element.getAnimations({ subtree: true }) : []
  const runningTransitions: CSSTransition[] = []
  let maxRemaining = 0

  for (const anim of animations) {
    if (typeof CSSTransition === 'undefined' || !(anim instanceof CSSTransition)) continue
    if (anim.playState !== 'running') continue
    const timing = anim.effect?.getComputedTiming()
    if (
      !timing ||
      typeof timing.duration !== 'number' ||
      !Number.isFinite(timing.duration) ||
      timing.duration <= 0 ||
      timing.duration > MAX_TRANSITION_DURATION_MS
    ) {
      continue
    }
    runningTransitions.push(anim)
    const endTime = typeof timing.endTime === 'number' ? timing.endTime : timing.duration
    const currentTime = typeof anim.currentTime === 'number' ? anim.currentTime : 0
    const remaining = Math.max(0, endTime - currentTime)
    if (remaining > maxRemaining) maxRemaining = remaining
  }

  if (runningTransitions.length > 0 && (explicit === null || maxRemaining >= explicit)) {
    const capMs = Math.min(MAX_WAIT_MS, Math.ceil(maxRemaining) + SAFETY_BUFFER_MS)
    await new Promise<void>((resolve) => {
      let done = false
      const finish = () => {
        if (done) return
        done = true
        window.clearTimeout(safetyTimer)
        cancelAnimationFrame(cancelWatch)
        resolve()
      }
      const safetyTimer = window.setTimeout(finish, capMs)
      let cancelWatch = 0
      const watch = () => {
        if (signal.cancelled || !element.isConnected) {
          finish()
          return
        }
        if (!done) cancelWatch = requestAnimationFrame(watch)
      }
      cancelWatch = requestAnimationFrame(watch)
      void Promise.allSettled(runningTransitions.map((anim) => anim.finished)).then(finish)
    })
    return
  }

  const fallback =
    explicit !== null ? explicit : Math.max(maxRemaining, readFallbackDurationMs(element))
  if (fallback <= 0) return

  await new Promise<void>((resolve) => {
    let done = false
    let cancelWatch = 0
    const finish = () => {
      if (done) return
      done = true
      window.clearTimeout(timer)
      cancelAnimationFrame(cancelWatch)
      resolve()
    }
    const timer = window.setTimeout(finish, Math.min(MAX_WAIT_MS, Math.ceil(fallback)))
    const watch = () => {
      if (signal.cancelled || !element.isConnected) {
        finish()
        return
      }
      if (!done) cancelWatch = requestAnimationFrame(watch)
    }
    cancelWatch = requestAnimationFrame(watch)
  })
}

export function installTouchHoverAction(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {}
  }

  let pending: { target: HTMLElement; cancel: () => void } | null = null
  let bypassTarget: HTMLElement | null = null
  let lastPointerType = ''
  let lastTouchTarget: HTMLElement | null = null
  let lastTouchWasExpanded = false
  let lastTouchAt = 0
  const releaseCleanups = new WeakMap<HTMLElement, () => void>()

  function cancelPendingRelease(target: HTMLElement) {
    const cleanup = releaseCleanups.get(target)
    if (!cleanup) return
    cleanup()
    releaseCleanups.delete(target)
  }

  function clearTouchHover(target: HTMLElement) {
    cancelPendingRelease(target)
    if (target.hasAttribute('data-touch-hover')) {
      target.removeAttribute('data-touch-hover')
      target.dispatchEvent(new Event(TOUCH_HOVER_EVENT))
    }
  }

  function scheduleRelease(target: HTMLElement) {
    cancelPendingRelease(target)
    let cancelled = false
    let frame = 0
    let fallbackTimer = 0
    let observer: MutationObserver | null = null

    const cleanup = () => {
      cancelled = true
      cancelAnimationFrame(frame)
      window.clearTimeout(fallbackTimer)
      observer?.disconnect()
      observer = null
    }
    releaseCleanups.set(target, cleanup)

    const releaseNow = () => {
      if (cancelled) return
      releaseCleanups.delete(target)
      observer?.disconnect()
      observer = null
      window.clearTimeout(fallbackTimer)
      if (!target.isConnected) return
      if (target.hasAttribute('data-touch-hover')) {
        target.removeAttribute('data-touch-hover')
        target.dispatchEvent(new Event(TOUCH_HOVER_EVENT))
      }
    }

    frame = requestAnimationFrame(() => {
      if (cancelled) return
      frame = requestAnimationFrame(() => {
        if (cancelled) return
        if (!target.isConnected) {
          cleanup()
          releaseCleanups.delete(target)
          return
        }
        const root = document.documentElement
        if (root.matches('[data-route-transition], [data-theme-transition]')) {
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
      })
    })
  }

  function onPointerDown(event: PointerEvent) {
    lastPointerType = event.pointerType
    if (event.pointerType === 'touch') {
      lastTouchTarget = findTarget(event.target)
      lastTouchWasExpanded = lastTouchTarget?.getAttribute('aria-expanded') === 'true'
      lastTouchAt = performance.now()
      if (pending && pending.target !== lastTouchTarget) {
        pending.cancel()
      }
      return
    }
    lastTouchTarget = null
    lastTouchWasExpanded = false
    if (pending) pending.cancel()
  }

  function onPointerUp(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      lastTouchAt = performance.now()
    }
  }

  function onPointerCancel(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      lastTouchTarget = null
      lastTouchWasExpanded = false
    }
  }

  function onClick(event: MouseEvent) {
    const target = findTarget(event.target)
    if (target && bypassTarget === target) {
      bypassTarget = null
      return
    }
    if (!target || !event.isTrusted || event.defaultPrevented) return
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    if (window.matchMedia(REDUCED_MOTION).matches) return
    if (isInactive(target)) return
    if (
      target.hasAttribute('data-touch-hover-immediate') ||
      Boolean(target.closest('[data-touch-hover-immediate]'))
    ) {
      if (pending) pending.cancel()
      return
    }

    const now = performance.now()
    const isTouchClick =
      (lastPointerType === 'touch' &&
        now - lastTouchAt <= TOUCH_TAP_WINDOW_MS &&
        (lastTouchTarget === null ||
          lastTouchTarget === target ||
          lastTouchTarget.contains(target) ||
          target.contains(lastTouchTarget))) ||
      (lastPointerType === '' && window.matchMedia(HOVER_NONE).matches && event.detail > 0)

    if (!isTouchClick) return

    const closingExpanded =
      target.getAttribute('aria-expanded') === 'true' ||
      (lastTouchTarget === target && lastTouchWasExpanded)
    lastTouchWasExpanded = false
    if (closingExpanded) {
      if (pending) pending.cancel()
      return
    }

    if (pending && pending.target === target) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }

    if (pending) pending.cancel()

    event.preventDefault()
    event.stopImmediatePropagation()

    cancelPendingRelease(target)
    target.setAttribute('data-touch-hover', '')
    target.dispatchEvent(new Event(TOUCH_HOVER_EVENT))
    void target.offsetWidth

    const signal = { cancelled: false }
    pending = {
      target,
      cancel: () => {
        if (signal.cancelled) return
        signal.cancelled = true
        if (pending?.target === target) pending = null
        clearTouchHover(target)
      },
    }

    void waitForHoverAnimation(target, signal).then(() => {
      if (signal.cancelled) return
      if (pending?.target === target) pending = null
      if (target.isConnected && !isInactive(target)) {
        bypassTarget = target
        try {
          target.click()
        } finally {
          bypassTarget = null
        }
        scheduleRelease(target)
      } else {
        clearTouchHover(target)
      }
    })
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && pending) {
      pending.cancel()
    }
  }

  function onVisibilityChange() {
    if (document.hidden && pending) {
      pending.cancel()
    }
  }

  function onPageHide() {
    if (pending) pending.cancel()
  }

  document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true })
  document.addEventListener('pointerup', onPointerUp, { capture: true, passive: true })
  document.addEventListener('pointercancel', onPointerCancel, { capture: true, passive: true })
  document.addEventListener('click', onClick, { capture: true })
  document.addEventListener('keydown', onKeyDown, { capture: true })
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', onPageHide)

  return () => {
    if (pending) pending.cancel()
    document.removeEventListener('pointerdown', onPointerDown, { capture: true })
    document.removeEventListener('pointerup', onPointerUp, { capture: true })
    document.removeEventListener('pointercancel', onPointerCancel, { capture: true })
    document.removeEventListener('click', onClick, { capture: true })
    document.removeEventListener('keydown', onKeyDown, { capture: true })
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', onPageHide)
  }
}
