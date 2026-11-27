import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { describeError } from '@/shared/api/client'
import { Button } from '@/shared/ui/Button'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { Pagination } from '@/shared/ui/Pagination'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useJio } from './context'
import { getNotices, type NoticePage, readNotice } from './chatApi'
import { decrementUnread, useUnread } from './unread'
import styles from './JioNotifications.module.css'

function NoticeOutcomeIcon({ outcome }: { outcome?: 'COMPLETED' | 'PARTIAL' | 'FAILED' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {outcome === 'COMPLETED' ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.2 2.4 2.4 4.8-5.2" />
        </>
      ) : outcome === 'PARTIAL' ? (
        <>
          <path d="M12 3.5 21 19.5H3L12 3.5Z" />
          <path d="M12 9.5v4m0 3.2h.01" />
        </>
      ) : outcome === 'FAILED' ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m9.2 9.2 5.6 5.6m0-5.6-5.6 5.6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5m0-8.5h.01" />
        </>
      )}
    </svg>
  )
}

export function JioNotifications() {
  const { user } = useCurrentUser()
  const { t } = useTranslation('jio')
  const jio = useJio()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  if (jio.open && open) setOpen(false)
  const unread = useUnread()
  const [page, setPage] = useState(0)
  const [result, setResult] = useState<{
    userId: string
    page: number
    data?: NoticePage
  }>()
  const current = result?.userId === user?.id && result?.page === page ? result : undefined
  const data = current?.data?.page === page ? current.data : undefined
  const totalPages = result?.userId === user?.id ? (result?.data?.totalPages ?? 0) : 0
  const pending = !current
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!user || !open) return
    const abort = new AbortController()
    let request = 0
    const load = async () => {
      const id = ++request
      try {
        const next = await getNotices(page, abort.signal)
        if (!abort.signal.aborted && id === request)
          setResult({ userId: user.id, page, data: next })
      } catch (failure) {
        if (!abort.signal.aborted && id === request) {
          setResult((old) => ({
            userId: user.id,
            page,
            data: old?.userId === user.id ? old.data : undefined,
          }))
          toast.showError({ id: 'jio-notices', error: describeError(failure) })
        }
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
    <div
      className={styles.root}
      ref={root}
      data-ai-enabled={jio.aiEnabled || undefined}
      inert={jio.open}
      aria-hidden={jio.open || undefined}
    >
      <Button
        ref={trigger}
        variant="secondary"
        shape="circle"
        className={styles.trigger}
        aria-label={unread ? t(($) => $.unreadCount, { count: unread }) : t(($) => $.notifications)}
        aria-expanded={open}
        aria-controls="jio-notifications"
        data-unread={unread > 0 || undefined}
        onClick={() => {
          if (!open) setResult(undefined)
          setOpen((old) => !old)
        }}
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
        <div className={styles.body}>
          <LoadingRegion
            pending={pending}
            label={t(($) => $.loadingNotices)}
            fallback={
              <ol className={styles.list} aria-hidden="true">
                {[0, 1, 2].map((item) => (
                  <li className={styles.item} key={item}>
                    <span className={styles.skeletonIcon}>
                      <Skeleton shape="circle" />
                    </span>
                    <div className={styles.itemBody}>
                      <div className={styles.itemHeading}>
                        <div className={styles.skeletonTitle}>
                          <Skeleton />
                        </div>
                        <div className={styles.skeletonTime}>
                          <Skeleton />
                        </div>
                      </div>
                      <div className={styles.skeletonSummary}>
                        <Skeleton />
                        <Skeleton />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            }
          >
            {data &&
              (!data.items.length ? (
                <div className={styles.empty}>
                  <svg
                    viewBox="0 0 32 32"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M14 6V5a2 2 0 0 1 4 0v1" />
                    <path d="M8.5 13a7.5 7.5 0 0 1 15 0v4.5c0 2.5 1.5 3.5 2 5H6.5c.5-1.5 2-2.5 2-5Z" />
                    <path d="M13 26a3.2 3.2 0 0 0 6 0" />
                  </svg>
                  <p>{t(($) => $.noNotifications)}</p>
                </div>
              ) : (
                <ol className={styles.list}>
                  {data.items.map((notice) => {
                    const separator = getLocale() === 'zh-CN' ? '、' : ', '
                    const completed = notice.content.completed
                      .map((name) => names[name] ?? t(($) => $.applied))
                      .join(separator)
                    const knownOutcome =
                      notice.outcome === 'COMPLETED' ||
                      notice.outcome === 'PARTIAL' ||
                      notice.outcome === 'FAILED'
                    const title = knownOutcome
                      ? t(($) => $.noticeTitles[notice.outcome])
                      : notice.content.title
                    const summary = !knownOutcome
                      ? notice.content.summary
                      : notice.outcome === 'COMPLETED'
                        ? t(($) => $.noticeSummaries.completed)
                        : notice.content.completed.length === 0
                          ? t(($) => $.noticeSummaries.noneCompleted)
                          : notice.content.remaining.length === 0
                            ? t(($) => $.noticeSummaries.replyIncomplete)
                            : t(($) => $.noticeSummaries.partial)
                    return (
                      <li
                        className={styles.item}
                        key={notice.id}
                        data-unread={!notice.readAt || undefined}
                        data-clickable={notice.taskId ? 'true' : undefined}
                        data-outcome={knownOutcome ? notice.outcome : undefined}
                        onClick={() => {
                          if (!notice.taskId) return
                          jio.openTask(notice.taskId)
                          setOpen(false)
                        }}
                      >
                        {notice.taskId && (
                          <Tooltip content={title}>
                            <button
                              type="button"
                              className={styles.itemOpen}
                              aria-labelledby={'jio-notice-title-' + notice.id}
                              aria-describedby={'jio-notice-summary-' + notice.id}
                            />
                          </Tooltip>
                        )}
                        <span className={styles.outcomeIcon} aria-hidden="true">
                          <NoticeOutcomeIcon outcome={knownOutcome ? notice.outcome : undefined} />
                        </span>
                        <div className={styles.itemBody}>
                          <div className={styles.itemHeading}>
                            {notice.taskId ? (
                              <p className={styles.title} id={'jio-notice-title-' + notice.id}>
                                {title}
                              </p>
                            ) : (
                              <Tooltip content={title}>
                                <p
                                  className={styles.title}
                                  id={'jio-notice-title-' + notice.id}
                                  tabIndex={0}
                                >
                                  {title}
                                </p>
                              </Tooltip>
                            )}
                            <time className={styles.time} dateTime={notice.createdAt}>
                              {formatDate(notice.createdAt, getLocale(), {
                                month: 'numeric',
                                day: 'numeric',
                                hour: 'numeric',
                                minute: 'numeric',
                              })}
                            </time>
                          </div>
                          <p className={styles.summary} id={'jio-notice-summary-' + notice.id}>
                            {summary}
                          </p>
                          {(completed || !notice.taskId || !notice.readAt) && (
                            <div className={styles.itemFooter}>
                              {completed && (
                                <Tooltip content={completed}>
                                  <span className={styles.completed} tabIndex={0}>
                                    {completed}
                                  </span>
                                </Tooltip>
                              )}
                              {!notice.taskId && (
                                <span className={styles.deleted}>
                                  {t(($) => $.deletedConversation)}
                                </span>
                              )}
                              {!notice.readAt && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  width="compact"
                                  className={styles.action}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    void readNotice(notice.id)
                                      .then(() => {
                                        setResult((old) =>
                                          old?.data
                                            ? {
                                                ...old,
                                                data: {
                                                  ...old.data,
                                                  items: old.data.items.map((item) =>
                                                    item.id === notice.id
                                                      ? {
                                                          ...item,
                                                          readAt: new Date().toISOString(),
                                                        }
                                                      : item,
                                                  ),
                                                },
                                              }
                                            : old,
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
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              ))}
          </LoadingRegion>
        </div>
        {totalPages > 1 && (
          <Pagination
            className={styles.pages}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            disabled={pending}
            label={t(($) => $.notifications)}
          />
        )}
      </section>
    </div>
  )
}
