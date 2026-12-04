import { type ReactNode } from 'react'
import { usePresence } from './reveal/usePresence'
import styles from './CircleOrbitLoader.module.css'

export function CircleOrbitLoader({ busy, children }: { busy: boolean; children: ReactNode }) {
  const { mounted } = usePresence(busy, 360)
  const orbitActive = busy || mounted

  return (
    <span
      className={styles.host}
      data-busy={busy ? 'true' : undefined}
      data-orbit-active={orbitActive ? 'true' : undefined}
    >
      <span className={styles.iconSlot}>{children}</span>
      <span className={styles.orbitLayer} aria-hidden="true">
        <svg viewBox="0 0 44 44" fill="none" focusable="false">
          <g className={styles.orbitStage}>
            <circle className={styles.orbitTrack} cx="22" cy="22" r="20" />
            <g className={styles.orbitRotor}>
              <circle className={styles.orbitTail} cx="22" cy="22" r="20" pathLength={100} />
              <circle className={styles.orbitHead} cx="22" cy="22" r="20" pathLength={100} />
            </g>
          </g>
        </svg>
      </span>
    </span>
  )
}
