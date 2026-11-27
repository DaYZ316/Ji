import styles from './QuotaIcon.module.css'

// Branded quota dial icon: 32x32 rounded strokes with an orange needle and Ji pivot dot.
export function QuotaIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <g className={styles.pose}>
        <path
          d="M6.7 23.7a11.2 11.2 0 1 1 18.6 0"
          stroke="currentColor"
          strokeWidth="2.7"
          strokeLinecap="round"
        />
        <path
          className={styles.base}
          d="M12 25.5h8"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <g className={styles.needle}>
          <path
            d="M16 17.5 19.1 11.6"
            stroke="currentColor"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <circle cx="16" cy="17.5" r="2.3" fill="currentColor" stroke="none" />
        </g>
      </g>
    </svg>
  )
}
