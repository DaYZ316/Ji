import { useEffect, useRef, useState } from 'react'

function nowMs() {
  return performance.now()
}

function reducedMotion() {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Smoothly interpolates a numeric readout across updates and respects reduced motion. */
export function useAnimatedNumber(target: number, duration = 420, decimals = 0): number {
  const normalizedTarget = Number.isFinite(target) ? target : 0
  const [value, setValue] = useState(normalizedTarget)
  const currentRef = useRef(normalizedTarget)

  useEffect(() => {
    const from = currentRef.current
    const factor = 10 ** Math.max(0, Math.min(4, decimals))
    const round = (raw: number) => Math.round(raw * factor) / factor

    if (reducedMotion() || duration <= 0 || Math.abs(normalizedTarget - from) < 0.01) {
      const frame = requestAnimationFrame(() => {
        currentRef.current = normalizedTarget
        setValue(normalizedTarget)
      })
      return () => cancelAnimationFrame(frame)
    }

    let frame = 0
    const start = nowMs()
    const step = () => {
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
    return () => cancelAnimationFrame(frame)
  }, [normalizedTarget, duration, decimals])

  return value
}
