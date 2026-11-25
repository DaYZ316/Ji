import { useEffect, useRef, useState } from 'react'

export type AnimatedNumberOptions = {
  /** Start from 0 on first reveal instead of snapping to the initial value. Defaults to true. */
  fromZero?: boolean
  /** Gate the animation (e.g. wait until revealed in the viewport). Defaults to true. */
  active?: boolean
  /** Optional stagger delay in ms for the initial entrance animation. */
  delay?: number
}

function nowMs() {
  return performance.now()
}

function reducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Smoothly interpolates a numeric readout on entrance and across updates while respecting reduced motion. */
export function useAnimatedNumber(
  target: number,
  duration = 560,
  decimals = 0,
  options?: AnimatedNumberOptions,
): number {
  const fromZero = options?.fromZero ?? true
  const active = options?.active ?? true
  const delay = options?.delay ?? 0
  const normalizedTarget = Number.isFinite(target) ? target : 0
  const initialValue = !fromZero || reducedMotion() ? normalizedTarget : 0
  const [value, setValue] = useState(initialValue)
  const currentRef = useRef(initialValue)
  const hasAnimatedRef = useRef(!fromZero)

  useEffect(() => {
    const factor = 10 ** Math.max(0, Math.min(4, decimals))
    const round = (raw: number) => Math.round(raw * factor) / factor
    const epsilon = 0.5 / factor

    if (reducedMotion() || duration <= 0) {
      hasAnimatedRef.current = true
      const frame = requestAnimationFrame(() => {
        currentRef.current = normalizedTarget
        setValue(normalizedTarget)
      })
      return () => cancelAnimationFrame(frame)
    }

    if (!active) return

    const from = currentRef.current
    if (Math.abs(normalizedTarget - from) < epsilon) {
      hasAnimatedRef.current = true
      const frame = requestAnimationFrame(() => {
        currentRef.current = normalizedTarget
        setValue(normalizedTarget)
      })
      return () => cancelAnimationFrame(frame)
    }

    const startDelay = hasAnimatedRef.current ? 0 : Math.max(0, delay)
    let frame = 0
    let timer = 0
    let cancelled = false

    const begin = () => {
      if (cancelled) return
      hasAnimatedRef.current = true
      const start = nowMs()
      const step = () => {
        if (cancelled) return
        const elapsed = nowMs() - start
        const progress = Math.min(1, elapsed / duration)
        const eased = 1 - (1 - progress) ** 3
        const next =
          progress >= 1 ? normalizedTarget : round(from + (normalizedTarget - from) * eased)
        currentRef.current = next
        setValue(next)
        if (progress < 1) {
          frame = requestAnimationFrame(step)
        }
      }
      frame = requestAnimationFrame(step)
    }

    if (startDelay > 0) {
      timer = window.setTimeout(begin, startDelay)
    } else {
      begin()
    }

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [normalizedTarget, duration, decimals, active, delay])

  return value
}
