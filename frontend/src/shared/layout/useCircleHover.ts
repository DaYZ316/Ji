import { useEffect, useRef, type MouseEvent } from 'react'

export function useCircleHover() {
  const ref = useRef<HTMLButtonElement>(null)
  const frame = useRef(0)
  const ratio = useRef(0)
  const hovered = useRef(false)
  const focused = useRef(false)
  const direction = useRef({ x: 0, y: 1 })
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function animate() {
    cancelAnimationFrame(frame.current)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let previous = performance.now()
    function update(now: number) {
      const button = ref.current
      if (!button) return
      const target = hovered.current || focused.current ? 1 : 0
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
  }

  return {
    ref,
    onMouseEnter(event: MouseEvent<HTMLButtonElement>) {
      if (!window.matchMedia('(hover: hover)').matches) return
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
