import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { getLocale } from '@/shared/i18n/i18n'
import { formatDate } from '@/shared/i18n/format'
import { Shell } from '@/shared/layout/Shell'
import { BackLink } from '@/shared/ui/BackLink'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { Pagination } from '@/shared/ui/Pagination'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useTrainingMutation } from './useTrainingResource'
import { workoutPath, stamp, write, type History, type Session, type Stamp } from './api'
import styles from './TrainingHistoryPage.module.css'

type Entry = History['items'][number]

export function TrainingHistoryPage() {
  const { t } = useTranslation('training')
  const [params, setParams] = useSearchParams()
  const parsed = Number(params.get('page') ?? 0)
  const page = Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1000000 ? parsed : 0
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{
    page: number
    revision: number
    data?: History
    error?: ErrorDescription
  }>()
  const received = useRef<History>(undefined)
  const transition = useRef<ReturnType<Document['startViewTransition']> | null>(null)
  const retire = useRef<Animation | null>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [target, setTarget] = useState<Entry>()
  const [deleting, setDeleting] = useState(false)
  const [retiringId, setRetiringId] = useState<string>()
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set())
  const restoreFocus = useRef(false)
  const loaded = result?.page === page && result.revision === revision
  const data = result?.data
  const items = data?.items.filter((item) => !deletedIds.has(item.id)) ?? []
  const total = data
    ? data.totalElements - data.items.filter((item) => deletedIds.has(item.id)).length
    : 0
  const waiting = !loaded || !!retiringId
  useStartupTask('training-history', !!result)
  useErrorNotification('training-history', result?.error)

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => window.removeEventListener('ji:agent-data-updated', refresh)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    requestJson<History>(workoutPath() + '?page=' + page + '&size=10', {
      signal: controller.signal,
    })
      .then((next) => {
        if (controller.signal.aborted) return
        const lastPage = Math.max(0, next.totalPages - 1)
        if (page > lastPage) {
          setParams(
            (current) => {
              current.set('page', String(lastPage))
              return current
            },
            { replace: true, preventScrollReset: true },
          )
          return
        }
        const previous = received.current
        const apply = () => {
          if (controller.signal.aborted) return
          flushSync(() => setResult({ page, revision, data: next }))
          if (restoreFocus.current) {
            restoreFocus.current = false
            if (document.activeElement === document.body)
              heading.current?.focus({ preventScroll: true })
          }
        }
        received.current = next
        const root = document.documentElement
        if (
          !previous ||
          !document.startViewTransition ||
          root.hasAttribute('data-theme-transition') ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          apply()
          return
        }
        root.setAttribute('data-history-turn', next.page < previous.page ? 'back' : 'forward')
        const motion = document.startViewTransition(() => {
          if (transition.current === motion) apply()
        })
        transition.current = motion
        const cleanup = () => {
          if (transition.current !== motion) return
          transition.current = null
          root.removeAttribute('data-history-turn')
        }
        void motion.ready.catch(() => motion.skipTransition())
        void motion.finished.then(cleanup, cleanup)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setResult({ page, revision, data: received.current, error: describeError(error) })
      })
    return () => {
      controller.abort()
      transition.current?.skipTransition()
      transition.current = null
      document.documentElement.removeAttribute('data-history-turn')
    }
  }, [page, revision, setParams])

  useEffect(() => () => retire.current?.cancel(), [])

  function turn(value: number) {
    if (waiting || deleting) return
    restoreFocus.current = true
    setParams(
      (next) => {
        next.set('page', String(value))
        return next
      },
      { preventScrollReset: true },
    )
    if (value === page) setRevision((current) => current + 1)
  }

  function deleted(id: string) {
    setDeleting(false)
    setRetiringId(id)
    const row = viewport.current?.querySelector<HTMLElement>('[data-history-id="' + id + '"]')
    const finish = () => {
      if (!viewport.current?.isConnected) return
      retire.current = null
      setDeletedIds((old) => new Set([...old, id]))
      setRetiringId(undefined)
      restoreFocus.current = true
      const lastPage = Math.max(0, Math.ceil((total - 1) / 10) - 1)
      if (page > lastPage)
        setParams(
          (next) => {
            next.set('page', String(lastPage))
            return next
          },
          { replace: true, preventScrollReset: true },
        )
      else setRevision((value) => value + 1)
    }
    if (!row || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    const tokens = getComputedStyle(row)
    const time = tokens.getPropertyValue('--motion-move').trim()
    const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
    const motion = row.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateX(16px)' },
      ],
      { duration, easing: tokens.getPropertyValue('--ease-out').trim(), fill: 'forwards' },
    )
    retire.current = motion
    void motion.finished.then(finish, finish)
  }

  const groups = new Map<string, Entry[]>()
  for (const item of items) {
    const date = formatDate(item.startedAt, getLocale(), {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    })
    groups.set(date, [...(groups.get(date) ?? []), item])
  }

  return (
    <Shell wide contentLang="zh-CN">
      <BackLink className={styles.back} to="/training" label={t(($) => $.back)} />
      <header className={styles.heading}>
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {t(($) => $.history)}
          </h1>
          <p>{t(($) => $.historyDescription)}</p>
        </div>
        {data && (
          <p className={styles.total}>
            <strong>{total}</strong>
            <span>{t(($) => $.historyCountUnit)}</span>
          </p>
        )}
      </header>
      <LoadingRegion
        pending={!data && !loaded}
        refreshing={!!data && !loaded}
        label={t(($) => $.loadingHistory)}
        fallback={<HistorySkeleton />}
      >
        {data && total === 0 && (
          <section className={styles.empty}>
            <span className={styles.emptyMark} aria-hidden="true">
              —
            </span>
            <h2>{t(($) => $.emptyHistoryTitle)}</h2>
            <p>{t(($) => $.emptyHistory)}</p>
            <Link className={styles.emptyLink} to="/training">
              {t(($) => $.back)}
              <span aria-hidden="true">↗</span>
            </Link>
          </section>
        )}
        <div
          ref={viewport}
          className={styles.timeline}
          data-loading={!loaded || undefined}
          inert={waiting}
        >
          {[...groups].map(([date, entries], group) => (
            <section
              key={date}
              className={styles.dayGroup}
              aria-labelledby={'history-date-' + group}
            >
              <h2 id={'history-date-' + group} className={styles.dateHeading}>
                <span className={styles.dateDot} aria-hidden="true" />
                {date}
              </h2>
              <ol className={styles.records}>
                {entries.map((item) => (
                  <li
                    key={item.id}
                    className={styles.record}
                    data-history-id={item.id}
                    inert={retiringId === item.id}
                  >
                    <div className={styles.recordMain}>
                      <span className={styles.status} data-status={item.status}>
                        {t(($) => $.statuses[item.status])}
                      </span>
                      <h3>
                        <Link to={'/training/workouts/' + item.id}>
                          {item.name}
                          <span className={styles.openArrow} aria-hidden="true">
                            <span>↗</span>
                            <span>↗</span>
                          </span>
                        </Link>
                      </h3>
                      <p className={styles.recordTime}>
                        <time dateTime={item.startedAt}>
                          {formatDate(item.startedAt, getLocale(), {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </time>
                        {item.endedAt && (
                          <>
                            {' '}
                            —{' '}
                            <time dateTime={item.endedAt}>
                              {formatDate(item.endedAt, getLocale(), {
                                month: 'numeric',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </time>
                          </>
                        )}
                      </p>
                    </div>
                    <div className={styles.score}>
                      <p>
                        <strong>{item.completedSets}</strong>
                        <span> / {item.totalSets}</span>
                      </p>
                      <span>{t(($) => $.historySetsLabel)}</span>
                      <progress
                        max={item.totalSets || 1}
                        value={item.completedSets}
                        aria-label={t(($) => $.completed, {
                          count: item.completedSets,
                          total: item.totalSets,
                        })}
                      />
                    </div>
                    <div className={styles.recordActions}>
                      <Link className={styles.detailLink} to={'/training/workouts/' + item.id}>
                        {t(($) => $.historyDetail)}
                        <span aria-hidden="true">↗</span>
                      </Link>
                      <Tooltip content={t(($) => $.deleteHistoryLabel, { name: item.name })}>
                        <Button
                          className={styles.deleteButton}
                          motion="rise"
                          aria-label={t(($) => $.deleteHistoryLabel, { name: item.name })}
                          aria-haspopup="dialog"
                          disabled={waiting || deleting}
                          onClick={() => {
                            setTarget(item)
                            setDeleting(true)
                          }}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path className={styles.binLid} d="M4 7h16M9 7V4h6v3" />
                            <path d="m6 7 1 13h10l1-13M10 10v7m4-7v7" />
                          </svg>
                        </Button>
                      </Tooltip>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
        {data && total > 0 && (
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            disabled={waiting || deleting}
            onPageChange={turn}
            label={t(($) => $.history)}
          />
        )}
      </LoadingRegion>
      <HistoryDeleteDialog
        target={target}
        open={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={deleted}
      />
    </Shell>
  )
}

function HistoryDeleteDialog({
  target,
  open,
  onClose,
  onDeleted,
}: {
  target?: Entry
  open: boolean
  onClose: () => void
  onDeleted: (id: string) => void
}) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const dialog = useRef<HTMLDialogElement>(null)
  const attempt = useRef<{ id: string; stamp: Stamp }>(undefined)
  const { busy, run } = useTrainingMutation()
  useEffect(() => {
    const node = dialog.current
    if (!open || !node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = overflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])
  function remove() {
    if (!target || !open || busy) return
    void run(
      async (signal) => {
        if (attempt.current?.id !== target.id) {
          const latest = await requestJson<Session>(workoutPath(target.id), { signal })
          attempt.current = {
            id: target.id,
            stamp: stamp(latest.version, Date.parse(latest.serverNow)),
          }
        }
        return write<void>(workoutPath(target.id), 'DELETE', attempt.current.stamp, signal)
      },
      () => {
        attempt.current = undefined
        toast.show({
          id: 'training-history-deleted',
          tone: 'success',
          title: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.deletedHistory, { name: target.name })}
            </LocalizedText>
          ),
        })
        onDeleted(target.id)
      },
      (error) => {
        if (error instanceof ApiError && error.status === 409) attempt.current = undefined
      },
    )
  }
  return (
    <dialog
      ref={dialog}
      className={styles.deleteDialog}
      aria-labelledby="history-delete-title"
      aria-describedby="history-delete-description history-delete-name"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <h2 id="history-delete-title">{t(($) => $.deleteHistoryTitle)}</h2>
      <p id="history-delete-name" className={styles.deleteName}>
        {target?.name}
      </p>
      <p id="history-delete-description">{t(($) => $.deleteHistoryDescription)}</p>
      <div className={styles.dialogActions}>
        <Button className="secondary" autoFocus disabled={busy} onClick={onClose}>
          {common(($) => $.picker.cancel)}
        </Button>
        <LoadingButton
          className={styles.dangerConfirm}
          busy={busy}
          busyLabel={t(($) => $.deletingHistory)}
          onClick={remove}
        >
          {t(($) => $.delete)}
        </LoadingButton>
      </div>
    </dialog>
  )
}

function HistorySkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <div key={row}>
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
      ))}
    </div>
  )
}
