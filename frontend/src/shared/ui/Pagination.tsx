import type {ReactNode} from 'react'
import {useTranslation} from 'react-i18next'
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

const slots = 7

/**
 * Always fills the same number of slots once pages exceed it, so the row keeps its width while
 * paging: first and last stay visible, the current page keeps one neighbour on each side.
 */
function pageItems(current: number, pages: number): (number | 'start' | 'end')[] {
  if (pages <= slots) return Array.from({length: pages}, (_, index) => index)
  const last = pages - 1
  const edge = slots - 2
  if (current < edge - 1) return [...Array.from({length: edge}, (_, index) => index), 'end', last]
  if (current > last - edge + 1)
    return [0, 'start', ...Array.from({length: edge}, (_, index) => last - edge + 1 + index)]
  return [0, 'start', current - 1, current, current + 1, 'end', last]
}

export function Pagination({
                             page,
                             totalPages,
                             onPageChange,
                             label,
                             summary,
                             disabled = false,
                             className = '',
                           }: Props) {
  const {t} = useTranslation('common')
  const current = Number.isSafeInteger(page) && page >= 0 ? page : 0
  const pages = Number.isSafeInteger(totalPages) && totalPages > 0 ? totalPages : 0
  const last = Math.max(0, pages - 1)
  const previousDisabled = disabled || current === 0
  const nextDisabled = disabled || pages === 0 || current >= last
  const go = (target: number) => {
    if (!disabled && target !== current) onPageChange(Math.max(0, Math.min(target, last)))
  }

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
              if (!previousDisabled) go(Math.min(current - 1, last))
            }}
          >
            {arrow(true)}
            {t(($) => $.pagination.previous)}
          </button>
          <div className={styles.middle}>
            {pages > 1 && (
              <ol className={styles.pages}>
                {pageItems(current, pages).map((item) =>
                  typeof item === 'number' ? (
                    <li key={item}>
                      <button
                        type="button"
                        className={styles.pageButton}
                        disabled={disabled}
                        aria-current={item === current ? 'page' : undefined}
                        aria-label={t(($) => $.pagination.goTo, {page: item + 1})}
                        onClick={() => go(item)}
                      >
                        {item + 1}
                      </button>
                    </li>
                  ) : (
                    <li key={item} className={styles.gap} aria-hidden="true">
                      …
                    </li>
                  ),
                )}
              </ol>
            )}
            <span
              className={styles.position}
              data-compact={pages <= 1 || undefined}
              aria-live="polite"
              aria-atomic="true"
            >
              {pages > 0
                ? t(($) => $.pagination.page, {page: current + 1, total: pages})
                : t(($) => $.pagination.noPages)}
            </span>
          </div>
          <button
            type="button"
            className={styles.button}
            disabled={nextDisabled}
            onClick={() => {
              if (!nextDisabled) go(current + 1)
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
