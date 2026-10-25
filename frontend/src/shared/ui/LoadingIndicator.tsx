import styles from './LoadingIndicator.module.css'

export type LoadingSize = 'sm' | 'md' | 'lg'

export function LoadingIndicator({
  size = 'md',
  tone = 'brand',
}: {
  size?: LoadingSize
  tone?: 'brand' | 'inherit'
}) {
  return (
    <span
      className={`${styles.indicator} ${styles[tone]}${size === 'md' ? '' : ' ' + styles[size]}`}
      aria-hidden="true"
    >
      <span className={styles.pulse}>
        <svg className={styles.orbit} viewBox="0 0 32 32" fill="none" focusable="false">
          <path
            d="M7.34 21A10 10 0 1 1 24.66 21"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle className={styles.dot} cx="24.66" cy="21" r="2.4" />
        </svg>
      </span>
    </span>
  )
}
