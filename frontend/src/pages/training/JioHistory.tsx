import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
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
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Slice<TaskCard>>()
  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    void requestJson<Slice<TaskCard>>(taskPath() + '?page=' + page, { signal: abort.signal })
      .then((next) => {
        if (!abort.signal.aborted) setData(next)
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          toast.showError({ id: 'jio-history', error: describeError(failure) })
      })
    return () => abort.abort()
  }, [page, active, toast])
  return (
    <section className={styles.chatHistory} aria-label={t(($) => $.chatHistory)}>
      {!data ? (
        <LoadingState label={t(($) => $.loading)} />
      ) : (
        <>
          {!data.items.length && <p className={styles.muted}>{t(($) => $.noTasks)}</p>}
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
                    <span>{t(($) => $.states[task.displayState])}</span>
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
          {data.totalPages > 1 && (
            <div className={styles.actions}>
              <Button disabled={page === 0} onClick={() => setPage((old) => old - 1)}>
                {t(($) => $.previousPage)}
              </Button>
              <Button
                disabled={page + 1 >= data.totalPages}
                onClick={() => setPage((old) => old + 1)}
              >
                {t(($) => $.nextPage)}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
