import { useEffect, useRef } from 'react'
import type { JioActivity } from './context'
import styles from './JioIcon.module.css'

export function JioIcon({
  state = 'idle',
  active = true,
  className,
}: {
  state?: JioActivity | 'success'
  active?: boolean
  className?: string
}) {
  const icon = useRef<SVGSVGElement>(null)
  const rotation = useRef<Animation>(null)
  const previous = useRef(state)
  const motion = useRef({
    time: 0,
    speed: 0,
    energy: 0,
    targetSpeed: 0,
    targetEnergy: 0,
    completedAt: -Infinity,
  })

  useEffect(() => {
    const pose = motion.current
    // Carry the live pose across states. Historical replies never celebrate.
    const completed =
      (previous.current === 'thinking' || previous.current === 'streaming') &&
      state === 'success' &&
      active &&
      !document.hidden &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    previous.current = state
    if (completed) pose.completedAt = pose.time
    else if (state !== 'success') pose.completedAt = -Infinity
    pose.targetSpeed = state === 'thinking' ? 240 : state === 'streaming' ? 72 : 0
    pose.targetEnergy = state === 'thinking' ? 1 : state === 'streaming' ? 0.35 : 0
  }, [state, active])

  useEffect(() => {
    const rotor = icon.current?.querySelector<SVGGElement>('[data-jio-rotor]')
    if (!rotor) return
    // One native timeline keeps turning even when chat rendering occupies JavaScript.
    const animation = rotor.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 1500, iterations: Infinity, easing: 'linear' },
    )
    animation.playbackRate = 0
    rotation.current = animation
    return () => {
      animation.cancel()
      rotation.current = null
    }
  }, [])

  useEffect(() => {
    const node = icon.current
    const animation = rotation.current
    if (!node || !animation) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pose = motion.current
    const waves = node.querySelectorAll<SVGGElement>('[data-jio-wave]')

    let frame = 0
    let lastTime: number | undefined
    const set = (name: string, value: number, unit = '') => {
      node.style.setProperty(`--jio-${name}`, value.toFixed(4) + unit)
    }
    const paint = () => {
      const elapsed = pose.time - pose.completedAt
      // One quiet breath, then a hold. Processing carries the same clock and pose.
      const breathTime = pose.time % 5.2
      const breath = breathTime < 2.4 ? (1 - Math.cos((breathTime / 2.4) * Math.PI * 2)) / 2 : 0
      const resolve = elapsed < 1.1 ? -0.095 * Math.exp(-5 * elapsed) * Math.sin(15 * elapsed) : 0
      const release = elapsed < 0.6 ? Math.sin((elapsed / 0.6) * Math.PI) : 0
      set('breath-scale', 1 + 0.018 * breath * (1 - pose.energy) + resolve)
      set('breath-turn', breath * (1 - pose.energy), 'deg')
      waves.forEach((wave, index) => {
        const phase = (((pose.time / 1.8 - index * 0.12) % 1) + 1) % 1
        const pulse = phase < 0.72 ? (1 - Math.cos((phase / 0.72) * Math.PI * 2)) / 2 : 0
        wave.style.setProperty(
          '--jio-wave-lift',
          `${(-7 * pulse * pose.energy - 4 * release).toFixed(4)}px`,
        )
        wave.style.setProperty('--jio-wave-turn', `${(8 * pulse * pose.energy).toFixed(4)}deg`)
      })
      const echo = (elapsed - 0.18) / 0.72
      set('echo-opacity', echo > 0 && echo < 1 ? 0.32 * (1 - echo) ** 2 : 0)
      set('echo-scale', echo > 0 && echo < 1 ? 0.78 + 0.38 * (1 - (1 - echo) ** 3) : 0.78)
    }
    const tick = (now: number) => {
      // Discard suspended wall time; reopening continues without a catch-up jump.
      const dt = lastTime === undefined ? 0 : Math.min((now - lastTime) / 1000, 0.04)
      lastTime = now
      const response = 1 - Math.exp(-dt / (pose.targetSpeed === 240 ? 0.24 : 0.16))
      pose.speed += (pose.targetSpeed - pose.speed) * response
      pose.energy += (pose.targetEnergy - pose.energy) * response
      if (Math.abs(pose.targetSpeed - pose.speed) < 0.01) pose.speed = pose.targetSpeed
      const rate = pose.speed / 240
      if (Math.abs(animation.playbackRate - rate) > 0.00001) animation.updatePlaybackRate(rate)
      pose.time += dt
      paint()
      frame = requestAnimationFrame(tick)
    }
    const syncPlayback = () => {
      cancelAnimationFrame(frame)
      lastTime = undefined
      if (document.hidden || !active || reducedMotion.matches) {
        animation.pause()
        pose.completedAt = -Infinity
        if (reducedMotion.matches) {
          pose.time = pose.speed = pose.energy = 0
          animation.currentTime = 0
          animation.playbackRate = 0
          paint()
        }
        return
      }
      animation.play()
      frame = requestAnimationFrame(tick)
    }
    syncPlayback()
    document.addEventListener('visibilitychange', syncPlayback)
    reducedMotion.addEventListener('change', syncPlayback)
    return () => {
      cancelAnimationFrame(frame)
      if (rotation.current === animation) animation.pause()
      document.removeEventListener('visibilitychange', syncPlayback)
      reducedMotion.removeEventListener('change', syncPlayback)
    }
  }, [active])

  return (
    <svg
      ref={icon}
      className={styles.icon + (className ? ' ' + className : '')}
      viewBox="0 0 240 240"
      aria-hidden="true"
      data-jio-icon=""
    >
      <circle className={styles.echo} cx="120" cy="120" r="92" />
      <g className={styles.follow}>
        <g className={styles.press}>
          <g className={styles.breathe}>
            <g className={styles.rotor} data-jio-rotor="">
              {[0, 90, 180, 270].map((angle, index) => (
                <g key={angle} transform={`rotate(${angle} 120 120)`}>
                  <g className={styles.petal}>
                    <g className={styles.wave} data-jio-wave="">
                      <path
                        className={index === 1 ? styles.accent : undefined}
                        d="M120 27 C126 56 145 76 177 80 C159 87 148 99 144 117 C136 94 121 83 98 82 C112 66 119 48 120 27Z"
                      />
                    </g>
                  </g>
                </g>
              ))}
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}
