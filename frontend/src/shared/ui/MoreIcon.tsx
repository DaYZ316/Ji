import styles from './MoreIcon.module.css'

export function MoreIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <circle className={styles.first} cx="7" cy="16" r="2.5" />
      <circle className={styles.accent} cx="16" cy="16" r="2.5" />
      <circle className={styles.last} cx="25" cy="16" r="2.5" />
    </svg>
  )
}
