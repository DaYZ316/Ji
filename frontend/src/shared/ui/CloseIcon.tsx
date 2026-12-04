import styles from './CloseIcon.module.css'

// Restore the sidebar's original cross, including its orange diagonal.
export function CloseIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
      data-close-icon=""
      aria-hidden="true"
    >
      <path d="M8 8l16 16" />
      <path className={styles.accent} d="M24 8 8 24" />
    </svg>
  )
}
