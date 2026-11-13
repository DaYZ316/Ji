import { type MouseEvent, useCallback, useEffect, useRef } from 'react'

export function useCircleHover(held = false) {
  const ref = useRef<HTMLButtonElement>(null)
  const frame = useRef(0)
  const ratio = useRef(0)
  const hovered = useRef(false)
  const focused = useRef(false)
  const direction = useRef({ x: 0, y: 1 })
  const pointer = useRef<{ x: number; y: number } | null>(null)

  const animate = useCallback(() => {
    cancelAnimationFrame(frame.current)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let previous = performance.now()

    function update(now: number) {
      const button = ref.current
      if (!button) return
      const target = held || hovered.current || focused.current ? 1 : 0
      ratio.current = reducedMotion
        ? target
        : Math.max(0, Math.min(1, ratio.current + ((target ? 1 : -1) * (now - previous)) / 300))
      previous = now
      const t = ratio.current
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
      const offset = (1 - eased) * 75
      button.style.setProperty(
        '--circle-transform',
        `translate(${direction.current.x * offset}%, ${direction.current.y * offset}%) scale(${eased})`,
      )
      button.style.setProperty('--circle-ratio', String(t))
      button.toggleAttribute('data-interacting', target === 1)
      button.toggleAttribute('data-rhythm', target === 1 && t === 1 && !reducedMotion)
      if (t !== target) frame.current = requestAnimationFrame(update)
    }

    update(previous)
  }, [held])

  useEffect(() => {
    const root = document.documentElement
    const trackPointer = (event: globalThis.MouseEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY }
    }
    const syncHover = () => {
      if (root.hasAttribute('data-theme-transition')) return
      const rect = ref.current?.getBoundingClientRect()
      const position = pointer.current
      hovered.current = Boolean(
        rect &&
        position &&
        position.x >= rect.left &&
        position.x < rect.right &&
        position.y >= rect.top &&
        position.y < rect.bottom &&
        window.matchMedia('(hover: hover)').matches,
      )
      animate()
    }
    const observer = new MutationObserver(syncHover)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme-transition'] })
    window.addEventListener('mousemove', trackPointer, { passive: true })
    syncHover()
    return () => {
      observer.disconnect()
      window.removeEventListener('mousemove', trackPointer)
      cancelAnimationFrame(frame.current)
    }
  }, [animate])

  return {
    ref,
    onMouseEnter(event: MouseEvent<HTMLButtonElement>) {
      if (!window.matchMedia('(hover: hover)').matches) return
      pointer.current = { x: event.clientX, y: event.clientY }
      const rect = event.currentTarget.getBoundingClientRect()
      const angle =
        Math.atan2(
          event.clientY - rect.top - rect.height / 2,
          event.clientX - rect.left - rect.width / 2,
        ) -
        Math.PI / 2
      direction.current = { x: -Math.sin(angle), y: Math.cos(angle) }
      hovered.current = true
      animate()
    },
    onMouseLeave() {
      // View Transition snapshots temporarily remove the real button from hit testing.
      if (document.documentElement.hasAttribute('data-theme-transition')) return
      hovered.current = false
      animate()
    },
    onFocus() {
      focused.current = ref.current?.matches(':focus-visible') ?? false
      animate()
    },
    onBlur() {
      focused.current = false
      animate()
    },
  }
}
