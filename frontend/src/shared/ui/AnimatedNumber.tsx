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

/** Renders a numeric value that counts smoothly on entrance and across updates. */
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
  return <>{format ? format(animated) : animated}</>
}
