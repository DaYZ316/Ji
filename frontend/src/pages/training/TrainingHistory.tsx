import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, requestJson } from '@/shared/api/client'
import { getLocale } from '@/shared/i18n/i18n'
import { formatDate } from '@/shared/i18n/format'
import { workoutRoute } from '@/shared/training/currentWorkout'
import { Button } from '@/shared/ui/Button'
import buttonMotion from '@/shared/ui/Button.module.css'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { Pagination } from '@/shared/ui/Pagination'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useTrainingMutation } from './useTrainingResource'
import { useHistoryResource } from './useHistoryResource'
import {
  type History,
  type HistoryCalendar,
  type Session,
  stamp,
  type Stamp,
  workoutPath,
  write,
} from './api'
import {
  calendarDate,
  historyLocation,
  initialHistoryDay,
  localDay,
  monthCells,
  monthTotals,
  readHistorySelection,
  shiftMonth,
  trainingHistoryAnchor,
} from './historyCalendar'
import { exerciseName } from './exerciseName'
import { ValuesText } from './ValuesFields'
import styles from './TrainingHistory.module.css'

type Entry = History['items'][number]
const statuses = ['COMPLETED', 'ENDED_EARLY', 'ABANDONED'] as const
const statusFields = ['completed', 'endedEarly', 'abandoned'] as const

export function TrainingHistory({
  headingRef,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  const { t } = useTranslation('training')
  const calendarReveal = useReveal<HTMLElement>()
  const dayPlaceholderReveal = useReveal<HTMLElement>()
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  const today = localDay()
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const selection = readHistorySelection(new URLSearchParams(search))
  const month = selection.month ?? today.slice(0, 7)
  const page = selection.page
  const [revision, setRevision] = useState(0)
  const [details] = useState(() => new Map<string, Session>())
  const transition = useRef<ReturnType<Document['startViewTransition']> | null>(null)
  const calendar = useHistoryResource<HistoryCalendar>(
    workoutPath() + '/calendar?' + new URLSearchParams({ month, timeZone }).toString(),
    revision,
  )
  const date =
    selection.date ?? (calendar.data && initialHistoryDay(month, today, calendar.data.days))
  const totals = calendar.data ? monthTotals(calendar.data.days) : undefined
  const cells = monthCells(month)
  const navigateHistory = useCallback(
    (selection: Record<string, string>, replace = false) => {
      void navigate(
        { search: new URLSearchParams(selection).toString(), hash },
        { preventScrollReset: true, replace },
      )
    },
    [hash, navigate],
  )

  useEffect(() => {
    if (!date) return
    const params = new URLSearchParams(search)
    if (
      params.get('month') === month &&
      params.get('date') === date &&
      params.get('page') === String(page)
    )
      return
    navigateHistory({ month, date, page: String(page) }, true)
  }, [date, month, page, search, navigateHistory])

  useEffect(() => {
    const refresh = () => {
      details.clear()
      setRevision((value) => value + 1)
    }
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => window.removeEventListener('ji:agent-data-updated', refresh)
  }, [details])

  useEffect(
    () => () => {
      transition.current?.skipTransition()
      transition.current = null
      document.documentElement.removeAttribute('data-history-turn')
    },
    [],
  )

  function selectDate(value: string) {
    navigateHistory({ month, date: value, page: '0' })
  }

  function turnMonth(value: string) {
    const apply = () => navigateHistory({ month: value })
    transition.current?.skipTransition()
    const root = document.documentElement
    if (
      !document.startViewTransition ||
      root.matches('[data-startup], [data-theme-transition], [data-route-transition]') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      transition.current = null
      root.removeAttribute('data-history-turn')
      apply()
      return
    }
    root.setAttribute('data-history-turn', value < month ? 'back' : 'forward')
    const motion = document.startViewTransition(() => {
      if (transition.current === motion) flushSync(apply)
    })
    transition.current = motion
    const cleanup = () => {
      if (transition.current !== motion) return
      transition.current = null
      root.removeAttribute('data-history-turn')
    }
    void motion.ready.catch(() => motion.skipTransition())
    void motion.finished.then(cleanup, cleanup)
  }

  return (
    <section className={styles.history} aria-labelledby={trainingHistoryAnchor} lang="zh-CN">
      <h2 ref={headingRef} id={trainingHistoryAnchor} tabIndex={-1} className={styles.heading}>
        {t(($) => $.history)}
      </h2>
      <div className={styles.workspace}>
        <section
          ref={calendarReveal}
          className={styles.calendarPanel}
          aria-label={t(($) => $.calendar.month)}
        >
          <div className={styles.monthHeading}>
            <h3 aria-live="polite">
              {formatDate(calendarDate(month).toISOString(), getLocale(), {
                year: 'numeric',
                month: 'long',
              })}
            </h3>
            <div className={styles.monthActions}>
              <Button
                className={styles.monthArrow}
                disabled={month === '0001-01'}
                aria-label={t(($) => $.calendar.previousMonth)}
                onClick={() => turnMonth(shiftMonth(month, -1))}
              >
                <HistoryIcon kind="previous" />
              </Button>
              <Button
                className={styles.monthArrow}
                disabled={month === '9999-12'}
                aria-label={t(($) => $.calendar.nextMonth)}
                onClick={() => turnMonth(shiftMonth(month, 1))}
              >
                <HistoryIcon kind="next" />
              </Button>
            </div>
          </div>
          <Button
            className={styles.thisMonth}
            motion="rise"
            onClick={() => {
              if (month === today.slice(0, 7) && calendar.data)
                selectDate(initialHistoryDay(month, today, calendar.data.days))
              else turnMonth(today.slice(0, 7))
            }}
          >
            <HistoryIcon kind="calendar" />
            {t(($) => $.calendar.thisMonth)}
          </Button>
          <LoadingRegion
            pending={!calendar.loaded}
            label={t(($) => $.loadingHistory)}
            fallback={<CalendarSkeleton />}
          >
            {calendar.data && (
              <>
                <dl className={styles.monthStats} aria-describedby="history-month-summary-note">
                  {[
                    [t(($) => $.calendar.recordDays), totals?.days],
                    [t(($) => $.calendar.records), totals?.records],
                    [t(($) => $.calendar.monthSets), totals?.sets],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <p id="history-month-summary-note" className={styles.srOnly}>
                  {t(($) => $.calendar.monthNote)}
                </p>
                <table className={styles.calendar}>
                  <caption className={styles.srOnly}>{t(($) => $.calendar.month)}</caption>
                  <thead>
                    <tr>
                      {Array.from({ length: 7 }, (_, index) => (
                        <th key={index} scope="col">
                          {formatDate(new Date(2026, 10, 2 + index).toISOString(), getLocale(), {
                            weekday: 'short',
                          })}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: cells.length / 7 }, (_, week) => (
                      <tr key={week}>
                        {cells.slice(week * 7, week * 7 + 7).map((day, column) => {
                          const entry = calendar.data?.days.find((item) => item.date === day)
                          const stateText = entry
                            ? statuses
                                .filter((_, i) => entry[statusFields[i]] > 0)
                                .map((status) => t(($) => $.statuses[status]))
                                .join('、')
                            : ''
                          return (
                            <td key={day ?? column}>
                              {day && (
                                <Button
                                  className={styles.day}
                                  data-recorded={!!entry || undefined}
                                  aria-pressed={day === date}
                                  aria-current={day === today ? 'date' : undefined}
                                  aria-label={t(($) => $.calendar.dayLabel, {
                                    date: formatDate(calendarDate(day).toISOString(), getLocale(), {
                                      year: 'numeric',
                                      month: 'long',
                                      day: 'numeric',
                                    }),
                                    count: entry?.recordCount ?? 0,
                                    states: stateText ? '，' + stateText : '',
                                    today: day === today ? '，' + t(($) => $.calendar.today) : '',
                                    selected:
                                      day === date ? '，' + t(($) => $.calendar.selected) : '',
                                  })}
                                  onClick={() => selectDate(day)}
                                >
                                  <span className={styles.dayNumber}>{Number(day.slice(-2))}</span>
                                  <span className={styles.dayMarks} aria-hidden="true">
                                    {statuses.map(
                                      (status, i) =>
                                        entry &&
                                        entry[statusFields[i]] > 0 && (
                                          <span
                                            key={status}
                                            className={styles.mark}
                                            data-status={status}
                                          />
                                        ),
                                    )}
                                    {entry && entry.recordCount > 1 && (
                                      <span className={styles.dayCount}>
                                        {entry.recordCount > 9 ? '9+' : entry.recordCount}
                                      </span>
                                    )}
                                  </span>
                                </Button>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className={styles.legend} aria-label={t(($) => $.calendar.legend)}>
                  {statuses.map((status) => (
                    <span key={status}>
                      <span className={styles.mark} data-status={status} aria-hidden="true" />
                      {t(($) => $.statuses[status])}
                    </span>
                  ))}
                </div>
              </>
            )}
          </LoadingRegion>
        </section>
        {date ? (
          <DayRecords
            key={date + ':' + page}
            month={month}
            date={date}
            page={page}
            timeZone={timeZone}
            revision={revision}
            cache={details}
            onRefresh={() => {
              details.clear()
              setRevision((value) => value + 1)
            }}
            onPageChange={(next, replace = false) =>
              navigateHistory({ month, date, page: String(next) }, replace)
            }
          />
        ) : (
          <section
            ref={dayPlaceholderReveal}
            className={styles.dayPanel}
            aria-label={t(($) => $.calendar.dayRecords)}
          >
            {!calendar.loaded && <HistorySkeleton />}
          </section>
        )}
      </div>
    </section>
  )
}

function DayRecords({
  month,
  date,
  page,
  timeZone,
  revision,
  cache,
  onRefresh,
  onPageChange,
}: {
  month: string
  date: string
  page: number
  timeZone: string
  revision: number
  cache: Map<string, Session>
  onRefresh: () => void
  onPageChange: (page: number, replace?: boolean) => void
}) {
  const { t } = useTranslation('training')
  const dayReveal = useReveal<HTMLElement>()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const history = useHistoryResource<History>(
    workoutPath() +
      '?' +
      new URLSearchParams({ date, timeZone, page: String(page), size: '10' }).toString(),
    revision,
  )
  const [expanded, setExpanded] = useState<{ id: string; revision: number }>()
  const expandedId = expanded?.revision === revision ? expanded.id : undefined
  const detail = useHistoryResource<Session>(
    expandedId ? workoutPath(expandedId) : undefined,
    revision,
    cache,
  )
  const [target, setTarget] = useState<Entry>()
  const [deleting, setDeleting] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusAfterDelete = useRef(false)
  useEffect(() => {
    if (!deleting && focusAfterDelete.current) {
      focusAfterDelete.current = false
      heading.current?.focus({ preventScroll: true })
    }
  }, [deleting])
  const lastPage = history.data ? Math.max(0, history.data.totalPages - 1) : undefined
  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) onPageChange(lastPage, true)
  }, [lastPage, page, onPageChange])
  const returnTo = historyLocation(month, date, page)
  const recordQuery = new URLSearchParams({ returnTo }).toString()
  return (
    <section ref={dayReveal} className={styles.dayPanel} aria-labelledby="history-day-title">
      <header className={styles.dayHeading}>
        <div>
          <p className={styles.eyebrow}>{t(($) => $.calendar.dayRecords)}</p>
          <h3 id="history-day-title" ref={heading} tabIndex={-1} aria-live="polite">
            {formatDate(calendarDate(date).toISOString(), getLocale(), {
              month: 'long',
              day: 'numeric',
              weekday: 'short',
            })}
          </h3>
        </div>
        {history.data && (
          <span className={styles.dayTotal}>
            {t(($) => $.calendar.dayCount, { count: history.data.totalElements })}
          </span>
        )}
      </header>
      <LoadingRegion
        pending={!history.loaded}
        label={t(($) => $.loadingHistory)}
        fallback={<HistorySkeleton />}
      >
        {history.data?.totalElements === 0 && (
          <div className={styles.empty}>
            <span className={styles.emptyMark} aria-hidden="true">
              <HistoryIcon kind="calendar" />
            </span>
            <h4>{t(($) => $.calendar.noRecords)}</h4>
            <p>{t(($) => $.calendar.noRecordsHint)}</p>
          </div>
        )}
        <ol className={styles.records}>
          {history.data?.items.map((item) => {
            const open = expandedId === item.id
            const session = cache.get(workoutPath(item.id))
            const recordUrl = workoutRoute(item.id) + '?' + recordQuery
            return (
              <li key={item.id} className={styles.record}>
                <details className={styles.recordDisclosure} open={open}>
                  <summary
                    className={styles.recordSummary}
                    aria-label={t(($) => (open ? $.calendar.closeRecord : $.calendar.openRecord), {
                      name: item.name,
                    })}
                    onClick={(event) => {
                      event.preventDefault()
                      setExpanded(open ? undefined : { id: item.id, revision })
                    }}
                  >
                    <span className={styles.recordMain}>
                      <span className={styles.status}>
                        <span
                          className={styles.mark}
                          data-status={item.status}
                          aria-hidden="true"
                        />
                        {t(($) => $.statuses[item.status])}
                      </span>
                      <strong className={styles.recordName}>{item.name}</strong>
                      <span className={styles.recordTime}>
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
                      </span>
                    </span>
                    <span className={styles.score}>
                      <span>
                        <strong>{item.completedSets}</strong>
                        <span> / {item.totalSets}</span>
                      </span>
                      <span>{t(($) => $.historySetsLabel)}</span>
                    </span>
                    <span className={styles.chevron} aria-hidden="true">
                      <HistoryIcon kind="expand" />
                    </span>
                  </summary>
                  <div className={styles.recordBody}>
                    <LoadingRegion
                      pending={open && !detail.loaded}
                      label={t(($) => $.loadingWorkout)}
                      fallback={<HistorySkeleton />}
                    >
                      {session && (
                        <ol className={styles.exercises}>
                          {session.exercises.map((exercise) => (
                            <li key={exercise.id}>
                              <h4>{exerciseName(exercise, getLocale())}</h4>
                              <ol className={styles.sets}>
                                {exercise.sets.map((set) => (
                                  <li key={set.id} className={styles.setRow}>
                                    <div>
                                      <strong>
                                        {t(($) => $.set, { number: set.position + 1 })}
                                      </strong>
                                      <span>{t(($) => $.setStatuses[set.status])}</span>
                                    </div>
                                    <div>
                                      <span>{t(($) => $.target)}</span>
                                      <ValuesText type={exercise.recordType} value={set.target} />
                                    </div>
                                    <div>
                                      <span>{t(($) => $.actual)}</span>
                                      <ValuesText type={exercise.recordType} value={set.actual} />
                                    </div>
                                  </li>
                                ))}
                              </ol>
                            </li>
                          ))}
                        </ol>
                      )}
                    </LoadingRegion>
                  </div>
                </details>
                <div className={styles.recordActions}>
                  <Link
                    className={'button ' + buttonMotion.button + ' ' + styles.detailLink}
                    data-button-motion="rise"
                    to={recordUrl}
                    onClick={(event) => {
                      if (
                        hash === '#' + trainingHistoryAnchor ||
                        event.button !== 0 ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                      )
                        return
                      event.preventDefault()
                      // Preserve the calendar anchor for browser Back as well as the in-page link.
                      void navigate(returnTo, { replace: true })
                      void navigate(recordUrl)
                    }}
                  >
                    {t(($) => $.historyDetail)}
                    <ArrowIcon direction="up-right" className={styles.actionArrow} />
                  </Link>
                  <Tooltip content={t(($) => $.deleteHistoryLabel, { name: item.name })}>
                    <Button
                      className={styles.deleteButton}
                      motion="rise"
                      aria-label={t(($) => $.deleteHistoryLabel, { name: item.name })}
                      aria-haspopup="dialog"
                      disabled={deleting}
                      onClick={() => {
                        setTarget(item)
                        setDeleting(true)
                      }}
                    >
                      <HistoryIcon kind="delete" />
                    </Button>
                  </Tooltip>
                </div>
              </li>
            )
          })}
        </ol>
        {history.data && history.data.totalElements > 0 && (
          <Pagination
            page={page}
            totalPages={history.data.totalPages}
            disabled={deleting}
            onPageChange={onPageChange}
            label={t(($) => $.history)}
          />
        )}
      </LoadingRegion>
      <HistoryDeleteDialog
        target={target}
        open={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          focusAfterDelete.current = true
          setDeleting(false)
          setExpanded(undefined)
          onRefresh()
        }}
      />
    </section>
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
        <Button
          className={styles.quietButton}
          motion="rise"
          autoFocus
          disabled={busy}
          onClick={onClose}
        >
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

function HistoryIcon({
  kind,
}: {
  kind: 'previous' | 'next' | 'calendar' | 'expand' | 'open' | 'delete'
}) {
  if (kind === 'previous' || kind === 'next') {
    return (
      <ArrowIcon
        direction={kind === 'previous' ? 'left' : 'right'}
        className={styles.icon}
        strokeWidth="1.8"
      />
    )
  }
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === 'calendar' && (
        <>
          <rect x="4" y="5.5" width="16" height="15" rx="4" />
          <path d="M8 3.5v4M16 3.5v4M4.5 10.5h15" />
          <rect
            className={styles.iconAccent}
            x="9.5"
            y="13.5"
            width="5"
            height="4"
            rx="1.5"
            fill="currentColor"
            stroke="none"
          />
        </>
      )}
      {kind === 'expand' && <path d="m7 9.5 5 5 5-5" />}
      {kind === 'open' && <path d="M6.5 17.5 17 7M7.5 7H17v9.5" />}
      {kind === 'delete' && (
        <>
          <path className={styles.binLid} d="M4.5 7h15M9 7V4.5h6V7" />
          <path d="m6.5 7 .7 11a2 2 0 0 0 2 2h5.6a2 2 0 0 0 2-2l.7-11M14 11v5" />
          <path className={styles.iconAccent} d="M10 11v5" />
        </>
      )}
    </svg>
  )
}

function CalendarSkeleton() {
  return (
    <div className={styles.calendarSkeleton} aria-hidden="true">
      <Skeleton shape="rectangle" />
      <div>
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} shape="rectangle" />
        ))}
      </div>
    </div>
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
