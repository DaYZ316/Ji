import styles from './CopyIcon.module.css'

// Reuse the exercise detail's two sheets and orange folded corner.
export function CopyIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      data-copy-icon=""
      aria-hidden="true"
    >
      <path
        className={styles.back}
        d="M14.5 4.75V4A1.75 1.75 0 0 0 12.75 2.25h-7A1.75 1.75 0 0 0 4 4v11.25A1.75 1.75 0 0 0 5.75 17H6"
      />
      <g className={styles.front}>
        <path d="M10.25 6.75h5L20 11.5v8.25a1.75 1.75 0 0 1-1.75 1.75h-8a1.75 1.75 0 0 1-1.75-1.75V8.5a1.75 1.75 0 0 1 1.75-1.75Z" />
        <path className={styles.fold} d="M15.25 6.75V11.5H20" />
        <path d="M12 15h4.5M12 18h3" />
      </g>
    </svg>
  )
}
