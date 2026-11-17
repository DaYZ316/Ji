import type { ReactNode } from 'react'
import styles from './DisclosureLabel.module.css'

export function DisclosureLabel({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <>
      <span className={styles.tab} aria-hidden="true" />
      <span className={styles.title}>
        <span>{children}</span>
      </span>
      {count !== undefined && <span className={styles.count}>{count}</span>}
      <span className={styles.toggle} aria-hidden="true" />
    </>
  )
}
