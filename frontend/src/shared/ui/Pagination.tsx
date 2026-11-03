import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './Pagination.module.css'

type Props = {
  /** Zero-based page, matching the API and URL. */
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  label: string
  summary?: ReactNode
  disabled?: boolean
  className?: string
}

const arrow = (previous: boolean) => (
  <svg className={styles.arrow} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d={previous ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

export function Pagination({
  page,
  totalPages,
  onPageChange,
  label,
  summary,
  disabled = false,
  className = '',
}: Props) {
  const { t } = useTranslation('common')
  const current = Number.isSafeInteger(page) && page >= 0 ? page : 0
  const pages = Number.isSafeInteger(totalPages) && totalPages > 0 ? totalPages : 0
  const last = Math.max(0, pages - 1)
  const previousDisabled = disabled || current === 0
  const nextDisabled = disabled || pages === 0 || current >= last

  return (
    <nav className={`${styles.pagination} ${className}`} aria-label={label}>
      <div className={styles.layout}>
        {summary !== undefined && <span className={styles.summary}>{summary}</span>}
        <div className={styles.controls}>
          <button
            type="button"
            className={`${styles.button} ${styles.previous}`}
            disabled={previousDisabled}
            onClick={() => {
              if (!previousDisabled) onPageChange(Math.max(0, Math.min(current - 1, last)))
            }}
          >
            {arrow(true)}
            {t(($) => $.pagination.previous)}
          </button>
          <span className={styles.position} aria-live="polite" aria-atomic="true">
            {pages > 0
              ? t(($) => $.pagination.page, { page: current + 1, total: pages })
              : t(($) => $.pagination.noPages)}
          </span>
          <button
            type="button"
            className={styles.button}
            disabled={nextDisabled}
            onClick={() => {
              if (!nextDisabled) onPageChange(current + 1)
            }}
          >
            {t(($) => $.pagination.next)}
            {arrow(false)}
          </button>
        </div>
      </div>
    </nav>
  )
}
