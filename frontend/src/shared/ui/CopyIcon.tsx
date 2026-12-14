import styles from './CopyIcon.module.css'

// Reuse the exercise detail's two sheets and orange folded corner.
export function CopyIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      data-copy-icon=""
      aria-hidden="true"
    >
      <path
        className={styles.back}
        d="M15.25 7.25V5.5a2.25 2.25 0 0 0-2.25-2.25H6.5A2.25 2.25 0 0 0 4.25 5.5v9A2.25 2.25 0 0 0 6.5 16.75h2.25"
      />
      <g className={styles.front}>
        <path d="M15 7.25H11a2.25 2.25 0 0 0-2.25 2.25v9A2.25 2.25 0 0 0 11 20.75h6.5a2.25 2.25 0 0 0 2.25-2.25V12" />
        <path className={styles.fold} d="M15 7.25 19.75 12h-3.25A1.5 1.5 0 0 1 15 10.5V7.25Z" />
      </g>
    </svg>
  )
}
