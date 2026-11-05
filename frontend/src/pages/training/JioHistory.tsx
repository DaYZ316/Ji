import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { requestJson, describeError } from '@/shared/api/client'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { useToast } from '@/shared/ui/toast/toastContext'
import { taskPath, type Slice, type TaskCard } from './jioApi'
import styles from './Jio.module.css'

export function JioHistory({
  active,
  current,
  onSelect,
}: {
  active: boolean
  current?: string
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const listRef = useRef<HTMLElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Slice<TaskCard>>()
  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    void requestJson<Slice<TaskCard>>(taskPath() + '?page=' + page, { signal: abort.signal })
      .then((next) => {
        if (abort.signal.aborted) return
        setData((previous) => {
          if (!previous || next.page === 0) return next
          // 翻页期间新建或更新的会话会让后续页出现重复项，按 ID 去重
          const seen = new Set(previous.items.map((task) => task.id))
          return {
            ...next,
            items: [...previous.items, ...next.items.filter((task) => !seen.has(task.id))],
          }
        })
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          toast.showError({ id: 'jio-history', error: describeError(failure) })
      })
    return () => abort.abort()
  }, [page, active, toast])
  const loadingMore = data !== undefined && page > data.page
  const hasMore = data !== undefined && data.page + 1 < data.totalPages
  useEffect(() => {
    const root = listRef.current
    const sentinel = sentinelRef.current
    if (!active || !data || !hasMore || loadingMore || !root || !sentinel) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setPage(data.page + 1)
      },
      { root, rootMargin: '0px 0px 160px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [active, data, hasMore, loadingMore])
  return (
    <section
      ref={listRef}
      className={styles.chatHistory}
      aria-label={t(($) => $.chatHistory)}
      aria-busy={!data || loadingMore}
    >
      {!data ? (
        <LoadingRegion
          pending
          label={t(($) => $.loadingHistory)}
          fallback={<HistorySkeleton rows={6} />}
        />
      ) : (
        <>
          {!data.items.length && <p className={styles.historyEmpty}>{t(($) => $.noTasks)}</p>}
          <ol>
            {data.items.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className={styles.historyItem}
                  aria-current={task.id === current || undefined}
                  onClick={() => onSelect(task.id)}
                >
                  <span className={styles.historyTitle}>{task.title}</span>
                  <span className={styles.historyMeta}>
                    <span
                      className={styles.historyState}
                      data-attention={
                        task.displayState === 'WAITING' ||
                        task.displayState === 'READY' ||
                        undefined
                      }
                    >
                      {t(($) => $.states[task.displayState])}
                    </span>
                    <time dateTime={task.updatedAt}>
                      {formatDate(task.updatedAt, getLocale(), {
                        month: 'numeric',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: 'numeric',
                      })}
                    </time>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {hasMore && (
            <div ref={sentinelRef} className={styles.historyMore}>
              {loadingMore && (
                <LoadingRegion
                  pending
                  label={t(($) => $.loadingMoreTasks)}
                  fallback={<HistorySkeleton rows={2} />}
                />
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

// Mirrors one-line history rows: title on the left, state and time on the right.
function HistorySkeleton({ rows }: { rows: number }) {
  return (
    <ol className={styles.historySkeleton} aria-hidden="true">
      {Array.from({ length: rows }, (_, row) => (
        <li key={row}>
          <Skeleton />
          <Skeleton />
        </li>
      ))}
    </ol>
  )
}
