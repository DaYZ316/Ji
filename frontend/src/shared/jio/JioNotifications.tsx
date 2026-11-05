import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { requestJson, describeError } from '@/shared/api/client'
import { Button } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Pagination } from '@/shared/ui/Pagination'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useJio } from './context'
import { getNotices, readNotice, type NoticePage } from './chatApi'
import styles from './JioNotifications.module.css'

export function JioNotifications() {
  const { user } = useCurrentUser()
  const { t } = useTranslation('jio')
  const jio = useJio()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [page, setPage] = useState(0)
  const [data, setData] = useState<NoticePage>()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!user) return
    const abort = new AbortController()
    const load = async () => {
      try {
        if (open) {
          const next = await getNotices(page, abort.signal)
          if (!abort.signal.aborted) {
            setData(next)
            setUnread(next.unread)
          }
        } else {
          const next = await requestJson<{ unread: number }>('/api/v1/ai/notifications/unread', {
            signal: abort.signal,
          })
          if (!abort.signal.aborted) setUnread(next.unread)
        }
      } catch (failure) {
        if (!abort.signal.aborted)
          toast.showError({ id: 'jio-notices', error: describeError(failure) })
      }
    }
    const refresh = () => {
      void load()
    }
    void load()
    window.addEventListener('ji:jio-notifications', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      abort.abort()
      window.removeEventListener('ji:jio-notifications', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [user, open, page, toast])
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  if (!user) return null
  const names = t(($) => $.toolNames, { returnObjects: true }) as Record<string, string>
  return (
    <div className={styles.root} ref={root}>
      <Button
        ref={trigger}
        className={styles.trigger}
        aria-label={unread ? t(($) => $.unreadCount, { count: unread }) : t(($) => $.notifications)}
        aria-expanded={open}
        aria-controls="jio-notifications"
        onClick={() => setOpen((old) => !old)}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unread > 0 && <span className={styles.dot} aria-hidden="true" />}
      </Button>
      {open && (
        <section
          className={styles.panel}
          id="jio-notifications"
          aria-label={t(($) => $.notifications)}
        >
          <header className={styles.heading}>
            <h2>{t(($) => $.notifications)}</h2>
            {unread > 0 && (
              <span className={styles.count}>{t(($) => $.unreadCount, { count: unread })}</span>
            )}
          </header>
          {!data ? (
            <LoadingState label={t(($) => $.loadingNotices)} />
          ) : (
            <>
              {!data.items.length && <p className={styles.empty}>{t(($) => $.noNotifications)}</p>}
              <ol>
                {data.items.map((notice) => (
                  <li key={notice.id} data-unread={!notice.readAt || undefined}>
                    <div className={styles.itemHeading}>
                      <p className={styles.title}>{notice.content.title}</p>
                      <time className={styles.time} dateTime={notice.createdAt}>
                        {formatDate(notice.createdAt, getLocale(), {
                          month: 'numeric',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: 'numeric',
                        })}
                      </time>
                    </div>
                    <p>{notice.content.summary}</p>
                    {notice.content.completed.length > 0 && (
                      <p>
                        {notice.content.completed
                          .map((name) => names[name] ?? t(($) => $.applied))
                          .join('、')}
                      </p>
                    )}
                    <div className={styles.actions}>
                      {notice.taskId ? (
                        <Button
                          className={styles.action}
                          motion="rise"
                          onClick={() => {
                            jio.openTask(notice.taskId!)
                            setOpen(false)
                          }}
                        >
                          {t(($) => $.openTask)}
                        </Button>
                      ) : (
                        <span className={styles.deleted}>{t(($) => $.deletedConversation)}</span>
                      )}
                      {!notice.readAt && (
                        <Button
                          className={styles.action}
                          motion="rise"
                          onClick={() => {
                            void readNotice(notice.id)
                              .then(() => {
                                window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
                              })
                              .catch((failure: unknown) =>
                                toast.showError({
                                  id: 'jio-read-notice',
                                  error: describeError(failure),
                                }),
                              )
                          }}
                        >
                          {t(($) => $.read)}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              {data.totalPages > 1 && (
                <Pagination
                  className={styles.pages}
                  page={page}
                  totalPages={data.totalPages}
                  onPageChange={setPage}
                  label={t(($) => $.notifications)}
                />
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
