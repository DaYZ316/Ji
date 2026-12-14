import { useEffect, useRef } from 'react'

type Box = { left: number; top: number }

const MOTION_DURATION = 460
const MOTION_EASING = 'cubic-bezier(0.22, 1, 0.35, 1)'
const MIN_DELTA = 1.5

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function readBox(element: HTMLElement): Box {
  const rect = element.getBoundingClientRect()
  return {
    left: rect.left + window.scrollX,
    top: rect.top + window.scrollY,
  }
}

/**
 * Animates layout shifts (such as responsive column reflows, sidebar toggles,
 * or sibling height changes) for descendants marked with `data-layout-item`
 * using the FLIP technique.
 */
export function useLayoutMotion<T extends HTMLElement>() {
  const containerRef = useRef<T>(null)

  useEffect(() => {
    const root = containerRef.current
    if (!root || typeof ResizeObserver === 'undefined') return

    const boxes = new WeakMap<HTMLElement, Box>()
    const animations = new WeakMap<HTMLElement, Animation>()
    const observed = new Set<HTMLElement>()
    const stickyItems = new Set<HTMLElement>()
    const activeRowTransitions = new Set<EventTarget>()
    let frame = 0
    let scrollFrame = 0
    let scrollListening = false

    const getItems = () => Array.from(root.querySelectorAll<HTMLElement>('[data-layout-item]'))

    const cancelAnimation = (element: HTMLElement) => {
      const current = animations.get(element)
      if (current) {
        current.cancel()
        animations.delete(element)
      }
    }

    const syncStickyBoxes = () => {
      scrollFrame = 0
      for (const element of stickyItems) {
        if (!element.isConnected || animations.has(element)) continue
        boxes.set(element, readBox(element))
      }
    }

    const scheduleStickySync = () => {
      if (scrollFrame || stickyItems.size === 0) return
      scrollFrame = requestAnimationFrame(syncStickyBoxes)
    }

    const syncScrollListener = () => {
      const shouldListen = stickyItems.size > 0
      if (shouldListen === scrollListening) return
      scrollListening = shouldListen
      if (shouldListen) {
        window.addEventListener('scroll', scheduleStickySync, { passive: true })
      } else {
        window.removeEventListener('scroll', scheduleStickySync)
        if (scrollFrame) {
          cancelAnimationFrame(scrollFrame)
          scrollFrame = 0
        }
      }
    }

    const syncObserved = (observer: ResizeObserver) => {
      const items = getItems()
      const active = new Set(items)
      for (const element of observed) {
        if (!active.has(element)) {
          observer.unobserve(element)
          observed.delete(element)
          stickyItems.delete(element)
          cancelAnimation(element)
        }
      }
      for (const element of items) {
        if (!observed.has(element)) {
          observer.observe(element)
          observed.add(element)
          boxes.set(element, readBox(element))
        }
        if (getComputedStyle(element).position === 'sticky') {
          stickyItems.add(element)
        } else {
          stickyItems.delete(element)
        }
      }
      syncScrollListener()
    }

    const pruneTransitions = () => {
      for (const target of activeRowTransitions) {
        if (target instanceof Node && !target.isConnected) {
          activeRowTransitions.delete(target)
        }
      }
    }

    const onTransitionRun = (event: TransitionEvent) => {
      if (event.propertyName !== 'grid-template-rows') return
      if (event.target) activeRowTransitions.add(event.target)
    }

    const onTransitionDone = (event: TransitionEvent) => {
      if (event.propertyName !== 'grid-template-rows') return
      if (event.target) activeRowTransitions.delete(event.target)
    }

    const measureAndAnimate = () => {
      frame = 0
      const items = getItems()
      pruneTransitions()
      const suppressFlip = prefersReducedMotion() || activeRowTransitions.size > 0

      // 1. Read current visual positions (including any in-flight FLIP offset)
      //    and cancel active animations so we can read true target layout positions.
      const visualStarts = new Map<HTMLElement, Box>()
      for (const element of items) {
        const running = animations.get(element)
        if (running) {
          visualStarts.set(element, readBox(element))
          running.cancel()
          animations.delete(element)
        } else {
          const previous = boxes.get(element)
          if (previous) visualStarts.set(element, previous)
        }
      }

      // 2. Read settled target positions and store them as the new baseline.
      const deltas: Array<{ element: HTMLElement; dx: number; dy: number }> = []
      for (const element of items) {
        const next = readBox(element)
        const start = visualStarts.get(element)
        boxes.set(element, next)
        if (!start || suppressFlip) continue
        const dx = start.left - next.left
        const dy = start.top - next.top
        if (Math.abs(dx) >= MIN_DELTA || Math.abs(dy) >= MIN_DELTA) {
          deltas.push({ element, dx, dy })
        }
      }

      // 3. Play smooth FLIP translation from previous visual position to target.
      for (const { element, dx, dy } of deltas) {
        if (typeof element.animate !== 'function') continue
        const animation = element.animate(
          [
            { transform: `translate3d(${dx}px, ${dy}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: MOTION_DURATION,
            easing: MOTION_EASING,
          },
        )
        animations.set(element, animation)
        const clear = () => {
          if (animations.get(element) === animation) {
            animations.delete(element)
          }
        }
        animation.addEventListener('finish', clear, { once: true })
        animation.addEventListener('cancel', clear, { once: true })
      }
    }

    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(measureAndAnimate)
    }

    const resizeObserver = new ResizeObserver(() => {
      syncObserved(resizeObserver)
      schedule()
    })

    const mutationObserver = new MutationObserver(() => {
      syncObserved(resizeObserver)
      schedule()
    })

    root.addEventListener('transitionrun', onTransitionRun)
    root.addEventListener('transitionend', onTransitionDone)
    root.addEventListener('transitioncancel', onTransitionDone)
    resizeObserver.observe(root)
    syncObserved(resizeObserver)
    mutationObserver.observe(root, { childList: true, subtree: true })

    return () => {
      if (frame) cancelAnimationFrame(frame)
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
      root.removeEventListener('transitionrun', onTransitionRun)
      root.removeEventListener('transitionend', onTransitionDone)
      root.removeEventListener('transitioncancel', onTransitionDone)
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      if (scrollListening) {
        window.removeEventListener('scroll', scheduleStickySync)
        scrollListening = false
      }
      stickyItems.clear()
      activeRowTransitions.clear()
      for (const element of observed) {
        cancelAnimation(element)
      }
      observed.clear()
    }
  }, [])

  return containerRef
}
