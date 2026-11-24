import styles from './AnimatedNumber.module.css'
import { useAnimatedNumber } from './useAnimatedNumber'

export type AnimatedNumberProps = {
  value: number
  duration?: number
  decimals?: number
  delay?: number
  active?: boolean
  fromZero?: boolean
  format?: (value: number) => string
}

/**
 * Renders a numeric value that counts smoothly on entrance and across updates while reserving the
 * final width so surrounding flex/grid layouts never reflow or jitter during the count-up.
 */
export function AnimatedNumber({
  value,
  duration = 560,
  decimals = 0,
  delay = 0,
  active = true,
  fromZero = true,
  format,
}: AnimatedNumberProps) {
  const animated = useAnimatedNumber(value, duration, decimals, { active, delay, fromZero })
  const normalizedTarget = Number.isFinite(value) ? value : 0
  const finalText = format ? format(normalizedTarget) : String(normalizedTarget)
  const liveText = format ? format(animated) : String(animated)

  return (
    <span className={styles.number}>
      <span className={styles.ghost} aria-hidden="true">
        {finalText}
      </span>
      <span className={styles.live}>{liveText}</span>
    </span>
  )
}
