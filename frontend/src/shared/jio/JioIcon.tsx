import { useEffect, useRef } from 'react'
import styles from './JioIcon.module.css'

export function JioIcon({
  state = 'idle',
  active = true,
  className,
}: {
  state?: 'idle' | 'thinking' | 'success'
  active?: boolean
  className?: string
}) {
  const icon = useRef<SVGSVGElement>(null)
  const previous = useRef(state)

  useEffect(() => {
    const node = icon.current
    if (!node) return
    // Historical replies stay at rest; only a live thinking → success transition celebrates.
    const completed =
      previous.current === 'thinking' && state === 'success' && active && !document.hidden
    previous.current = state
    node.dataset.state = completed ? 'success' : state === 'thinking' ? 'thinking' : 'idle'
    const timer = completed
      ? setTimeout(() => {
          node.dataset.state = 'idle'
        }, 1600)
      : undefined
    const syncVisibility = () => {
      node.toggleAttribute('data-paused', document.hidden || !active)
    }
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', syncVisibility)
    }
  }, [state, active])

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
            <g className={styles.rotor}>
              {[0, 90, 180, 270].map((angle, index) => (
                <g key={angle} transform={`rotate(${angle} 120 120)`}>
                  <g className={styles.petal}>
                    <path
                      className={index === 1 ? styles.accent : undefined}
                      d="M120 27 C126 56 145 76 177 80 C159 87 148 99 144 117 C136 94 121 83 98 82 C112 66 119 48 120 27Z"
                    />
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
