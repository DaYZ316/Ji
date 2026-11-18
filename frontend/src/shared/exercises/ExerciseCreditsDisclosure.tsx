import type { ReactNode } from 'react'
import styles from './ExerciseCreditsDisclosure.module.css'

export function ExerciseCreditsDisclosure({
  title,
  hint,
  className,
  children,
}: {
  title: string
  hint?: string
  className: string
  children: ReactNode
}) {
  return (
    <details className={`${styles.disclosure} ${className}`}>
      <summary>
        <span className={styles.title}>{title}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
        <svg
          className={styles.chevron}
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </summary>
      {children}
    </details>
  )
}
