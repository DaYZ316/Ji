import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import { triggerPageRefresh } from '@/shared/lib/pageRefresh'
import styles from './PullToRefresh.module.css'

type PullState = 'idle' | 'pulling' | 'ready' | 'refreshing' | 'done'

const DEADZONE = 4
const THRESHOLD = 56
const HOLD_OFFSET = 56
const MAX_PULL = 80
const RESISTANCE = 112
const MIN_REFRESH_MS = 420
const DONE_HOLD_MS = 360
const DONE_HOLD_REDUCED_MS = 160
const SETTLE_MS = 240

const NO_PULL_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [role="slider"], [data-no-pull-refresh], [data-mobile-navigation]'
const BLOCKING_UI_SELECTOR =
  'dialog[open], [data-jio-open], :popover-open:not([data-toast-viewport], [data-scrollbar-overlay]), header [aria-expanded="true"]'
const BLOCKING_ROOT_ATTRS =
  '[data-mobile-keyboard], [data-startup], [data-route-transition], [data-theme-transition]'

function isScrollBlocked(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.closest(NO_PULL_SELECTOR)) return true

  let current: Element | null = target
  while (current && current !== document.documentElement) {
    const computed = getComputedStyle(current)
    const overflowY = computed.overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      current.scrollHeight > current.clientHeight + 1
    ) {
      if (current.scrollTop > 1 || computed.overscrollBehaviorY === 'contain') {
        return true
      }
    }
    current = current.parentElement
  }
  return false
}

function canBeginPull(event: TouchEvent, state: PullState): boolean {
  if (event.touches.length !== 1) return false
  if (state === 'refreshing' || state === 'done') return false
  if (window.scrollY > 1 || document.documentElement.scrollTop > 1) return false
  if (document.documentElement.matches(BLOCKING_ROOT_ATTRS)) return false
  if (document.querySelector(BLOCKING_UI_SELECTOR) !== null) return false
  if (isScrollBlocked(event.target)) return false
  return true
}

function reducedMotionEnabled(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function triggerReadyHaptic(): void {
  if (reducedMotionEnabled()) return
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8)
    }
  } catch {
    // Ignore blocked vibration calls when user activation rules disallow it.
  }
}

function PullToRefreshNode({ flush }: { flush: boolean }) {
  const { t } = useTranslation('common')
  const [state, setState] = useState<PullState>('idle')
  const stateRef = useRef<PullState>('idle')
  const viewportRef = useRef<HTMLDivElement>(null)
  const mountedRef = useRef(true)
  const runTokenRef = useRef(0)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  useEffect(() => {
    mountedRef.current = true
    const timers = timersRef.current

    function schedule(fn: () => void, ms: number) {
      const id = setTimeout(() => {
        timers.delete(id)
        if (mountedRef.current) fn()
      }, ms)
      timers.add(id)
    }

    function setPullState(next: PullState) {
      if (stateRef.current === next) return
      stateRef.current = next
      setState(next)
    }

    let rafId = 0
    let pendingVars: { y: number; progress: number } | null = null

    function cancelScheduledVars() {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      pendingVars = null
    }

    function setViewportVars(offsetPx: number, progress: number) {
      cancelScheduledVars()
      const node = viewportRef.current
      if (!node) return
      node.style.setProperty('--ptr-y', `${offsetPx.toFixed(1)}px`)
      node.style.setProperty('--ptr-progress', progress.toFixed(3))
    }

    function scheduleViewportVars(offsetPx: number, progress: number) {
      pendingVars = { y: offsetPx, progress }
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        const next = pendingVars
        pendingVars = null
        const node = viewportRef.current
        if (!node || !next) return
        node.style.setProperty('--ptr-y', `${next.y.toFixed(1)}px`)
        node.style.setProperty('--ptr-progress', next.progress.toFixed(3))
      })
    }

    function setDragging(dragging: boolean) {
      const node = viewportRef.current
      if (!node) return
      if (dragging) node.setAttribute('data-dragging', '')
      else node.removeAttribute('data-dragging')
    }

    let lock: 'idle' | 'pending' | 'pull' | 'reject' = 'idle'
    let startX = 0
    let startY = 0
    let lastDistance = 0
    let hapticFired = false
    let activeCleanup: (() => void) | null = null

    function detachActiveGesture() {
      activeCleanup?.()
      activeCleanup = null
    }

    function collapseToIdle() {
      setDragging(false)
      setViewportVars(0, 0)
      lastDistance = 0
      hapticFired = false
      const settleMs = reducedMotionEnabled() ? 0 : SETTLE_MS
      if (settleMs === 0) {
        setPullState('idle')
        return
      }
      const token = runTokenRef.current
      schedule(() => {
        if (runTokenRef.current === token && stateRef.current !== 'refreshing') {
          setPullState('idle')
        }
      }, settleMs)
    }

    function onTouchStart(event: TouchEvent) {
      if (!canBeginPull(event, stateRef.current)) return
      detachActiveGesture()

      const touch = event.touches[0]
      if (!touch) return
      runTokenRef.current += 1
      lock = 'pending'
      startX = touch.clientX
      startY = touch.clientY
      lastDistance = 0
      hapticFired = false

      const onTouchMove = (moveEvent: TouchEvent) => {
        if (moveEvent.touches.length !== 1) {
          detachActiveGesture()
          if (lock === 'pull') collapseToIdle()
          lock = 'idle'
          return
        }

        const current = moveEvent.touches[0]
        if (!current) return
        const dx = current.clientX - startX
        const dy = current.clientY - startY

        if (lock === 'pending') {
          if (
            dy < -1 ||
            Math.abs(dx) > Math.max(4, dy * 0.85) ||
            window.scrollY > 1 ||
            document.documentElement.scrollTop > 1
          ) {
            lock = 'reject'
            detachActiveGesture()
            return
          }
          if (dy < DEADZONE) return
          lock = 'pull'
          setDragging(true)
          setPullState('pulling')
        }

        if (lock !== 'pull') return

        if (dy <= DEADZONE) {
          lastDistance = 0
          scheduleViewportVars(0, 0)
          setPullState('pulling')
          return
        }

        if (moveEvent.cancelable) moveEvent.preventDefault()

        const raw = dy - DEADZONE
        const distance = MAX_PULL * (1 - Math.exp(-raw / RESISTANCE))
        const progress = Math.min(1, distance / THRESHOLD)
        lastDistance = distance
        scheduleViewportVars(distance, progress)
        const nextState = distance >= THRESHOLD ? 'ready' : 'pulling'
        if (nextState === 'ready' && !hapticFired) {
          hapticFired = true
          triggerReadyHaptic()
        }
        setPullState(nextState)
      }

      const finishGesture = (endEvent: TouchEvent) => {
        detachActiveGesture()
        const wasPulling = lock === 'pull'
        lock = 'idle'
        if (!wasPulling) return

        setDragging(false)
        if (endEvent.type === 'touchend' && lastDistance >= THRESHOLD) {
          const token = ++runTokenRef.current
          lastDistance = 0
          hapticFired = false
          setPullState('refreshing')
          setViewportVars(HOLD_OFFSET, 1)

          const minWait = new Promise<void>((resolve) => {
            schedule(resolve, MIN_REFRESH_MS)
          })

          void Promise.all([triggerPageRefresh(), minWait]).then(() => {
            if (!mountedRef.current || runTokenRef.current !== token) return
            setPullState('done')
            const doneWait = reducedMotionEnabled() ? DONE_HOLD_REDUCED_MS : DONE_HOLD_MS
            schedule(() => {
              if (!mountedRef.current || runTokenRef.current !== token) return
              setViewportVars(0, 0)
              const settleMs = reducedMotionEnabled() ? 0 : SETTLE_MS
              if (settleMs === 0) {
                setPullState('idle')
                return
              }
              schedule(() => {
                if (mountedRef.current && runTokenRef.current === token) {
                  setPullState('idle')
                }
              }, settleMs)
            }, doneWait)
          })
          return
        }

        collapseToIdle()
      }

      window.addEventListener('touchmove', onTouchMove, { passive: false })
      window.addEventListener('touchend', finishGesture)
      window.addEventListener('touchcancel', finishGesture)
      activeCleanup = () => {
        window.removeEventListener('touchmove', onTouchMove)
        window.removeEventListener('touchend', finishGesture)
        window.removeEventListener('touchcancel', finishGesture)
      }
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    return () => {
      mountedRef.current = false
      cancelScheduledVars()
      window.removeEventListener('touchstart', onTouchStart)
      detachActiveGesture()
      for (const id of timers) clearTimeout(id)
      timers.clear()
    }
  }, [])

  const label =
    state === 'ready'
      ? t(($) => $.pullToRefresh.release)
      : state === 'refreshing'
        ? t(($) => $.pullToRefresh.refreshing)
        : state === 'done'
          ? t(($) => $.pullToRefresh.done)
          : state === 'pulling'
            ? t(($) => $.pullToRefresh.pull)
            : ''

  const liveAnnouncement =
    state === 'refreshing'
      ? t(($) => $.pullToRefresh.refreshing)
      : state === 'done'
        ? t(($) => $.pullToRefresh.done)
        : ''

  return (
    <div
      className={styles.host}
      data-pull-refresh-node=""
      data-state={state}
      data-flush={flush ? 'true' : undefined}
    >
      <div ref={viewportRef} className={styles.viewport} aria-hidden="true">
        <div className={styles.indicator}>
          <svg className={styles.emblem} viewBox="0 0 32 32" fill="none" focusable="false">
            <circle className={styles.track} cx="16" cy="16" r="13" />
            <circle className={styles.progressArc} cx="16" cy="16" r="13" pathLength={100} />
            <g className={styles.arrowSpin}>
              <g
                className={styles.arrowGlyph}
                transform="translate(16 16) scale(0.56) translate(-16 -16)"
              >
                <path
                  d="M7.2 11.5a10 10 0 0 1 18.2.5M24.8 20.5a10 10 0 0 1-18.2-.5"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  className={styles.arrowAccent}
                  d="m21 11.5 5.7 2.5.5-6.4"
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="m11 20.5-5.7-2.5-.5 6.4"
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </g>
            </g>
            <path className={styles.check} d="M10.5 16.5 14.3 20.3 21.8 12.2" />
          </svg>
          <span className={styles.label}>{label}</span>
        </div>
      </div>
      <span className={styles.liveStatus} role="status" aria-live="polite">
        {liveAnnouncement}
      </span>
    </div>
  )
}

function hasNativeShellPullToRefresh(): boolean {
  if (typeof window === 'undefined') return false
  const shell = (window as Window & { JiShell?: { hasNativePullToRefresh?: () => boolean } })
    .JiShell
  try {
    return shell?.hasNativePullToRefresh?.() === true
  } catch {
    return false
  }
}

export function PullToRefresh({
  disabled = false,
  flush = false,
}: {
  disabled?: boolean
  flush?: boolean
}) {
  const mobile = useIsMobile()
  const { pathname } = useLocation()
  if (!mobile || disabled || hasNativeShellPullToRefresh()) return null
  return <PullToRefreshNode key={pathname} flush={flush} />
}
