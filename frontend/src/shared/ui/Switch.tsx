import type { ComponentProps } from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import styles from './Switch.module.css'

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root {...props} className={[styles.root, className].filter(Boolean).join(' ')}>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.trackFill} />
        <span className={styles.markOn} />
        <span className={styles.markOff} />
        <SwitchPrimitive.Thumb className={styles.thumb}>
          <span className={styles.thumbCore} />
        </SwitchPrimitive.Thumb>
      </span>
    </SwitchPrimitive.Root>
  )
}
