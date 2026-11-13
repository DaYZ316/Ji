import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { describeError } from '@/shared/api/client'
import { Button } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Pagination } from '@/shared/ui/Pagination'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useJio } from './context'
import { getNotices, readNotice, type NoticePage } from './chatApi'
import { decrementUnread, useUnread } from './unread'
import styles from './JioNotifications.module.css'

export function JioNotifications() {
  const { user } = useCurrentUser()
  const { t } = useTranslation('jio')
  const jio = useJio()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  if (jio.open && open) setOpen(false)
  const unread = useUnread()
  const [page, setPage] = useState(0)
  const [data, setData] = useState<NoticePage>()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!user || !open) return
    const abort = new AbortController()
    const load = async () => {
      try {
        const next = await getNotices(page, abort.signal)
        if (!abort.signal.aborted) setData(next)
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
    return () => {
      abort.abort()
      window.removeEventListener('ji:jio-notifications', refresh)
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
    <div className={styles.root} ref={root} inert={jio.open} aria-hidden={jio.open || undefined}>
      <Button
        ref={trigger}
        className={styles.trigger}
        aria-label={unread ? t(($) => $.unreadCount, { count: unread }) : t(($) => $.notifications)}
        aria-expanded={open}
        aria-controls="jio-notifications"
        data-unread={unread > 0 || undefined}
        onClick={() => setOpen((old) => !old)}
      >
        <svg
          className={styles.icon}
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <g className={styles.waves}>
            <path d="M5 10a13 13 0 0 0-1.5 6M27 10a13 13 0 0 1 1.5 6" />
          </g>
          <g className={styles.bell}>
            <path d="M14 6V5a2 2 0 0 1 4 0v1" />
            <path d="M8.5 13a7.5 7.5 0 0 1 15 0v4.5c0 2.5 1.5 3.5 2 5H6.5c.5-1.5 2-2.5 2-5Z" />
            <path className={styles.clapper} d="M13 26a3.2 3.2 0 0 0 6 0" />
          </g>
        </svg>
        <span className={styles.dot} aria-hidden="true" />
      </Button>
      <section
        className={styles.panel}
        id="jio-notifications"
        aria-label={t(($) => $.notifications)}
        hidden={!open}
        inert={!open}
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
                              setData(
                                (old) =>
                                  old && {
                                    ...old,
                                    items: old.items.map((item) =>
                                      item.id === notice.id
                                        ? { ...item, readAt: new Date().toISOString() }
                                        : item,
                                    ),
                                  },
                              )
                              decrementUnread()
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
    </div>
  )
}
