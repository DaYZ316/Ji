import {useEffect, useId, useRef, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {LoadingRegion, Skeleton} from '@/shared/ui/Skeleton'
import {Button} from '@/shared/ui/Button'
import {LoadingButton} from '@/shared/ui/LoadingButton'
import {Tooltip} from '@/shared/ui/tooltip/Tooltip'
import {describeError, requestJson} from '@/shared/api/client'
import {formatDate} from '@/shared/i18n/format'
import {getLocale} from '@/shared/i18n/i18n'
import {useToast} from '@/shared/ui/toast/toastContext'
import {type JioTask, mutation, type Slice, type TaskCard, taskPath, taskWrite} from './jioApi'
import styles from './Jio.module.css'

export function JioHistory({
                             active,
                             current,
                             onSelect,
                             onDeleted,
                           }: {
  active: boolean
  current?: string
  onSelect: (id: string) => void
  onDeleted: (id: string) => void
}) {
  const {t} = useTranslation('jio')
  const toast = useToast()
  const listRef = useRef<HTMLElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Slice<TaskCard>>()
  const [removing, setRemoving] = useState<TaskCard>()
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    void requestJson<Slice<TaskCard>>(taskPath() + '?page=' + page, {signal: abort.signal})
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
          toast.showError({id: 'jio-history', error: describeError(failure)})
      })
    return () => abort.abort()
  }, [page, active, toast])
  const headingId = useId()
  // The list remounts each time history opens, so its day boundaries are fixed per visit.
  const [now] = useState(() => new Date())
  const groups = groupByDay(data?.items ?? [], now)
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
      {root, rootMargin: '0px 0px 160px'},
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
          fallback={<HistorySkeleton rows={6}/>}
        />
      ) : (
        <>
          {!data.items.length && <p className={styles.historyEmpty}>{t(($) => $.noTasks)}</p>}
          {groups.map((group) => (
            <section
              key={group.key}
              className={styles.historyGroup}
              aria-labelledby={headingId + group.key}
            >
              <h3 id={headingId + group.key} className={styles.historyGroupTitle}>
                {t(($) => $.historyGroups[group.key])}
              </h3>
              <ol>
                {group.items.map((task) => (
                  <li key={task.id} className={styles.historyRow}>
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
                          {t(($) => $.historyStates[task.displayState])}
                        </span>
                        <time dateTime={task.updatedAt}>
                          {formatDate(
                            task.updatedAt,
                            getLocale(),
                            timeFormat(group.key, task, now),
                          )}
                        </time>
                      </span>
                    </button>
                    <Tooltip content={t(($) => $.deleteConversation)}>
                      <Button
                        className={styles.historyDelete}
                        aria-label={t(($) => $.deleteConversationNamed, {title: task.title})}
                        onClick={() => {
                          setRemoving(task)
                          setConfirming(true)
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 11v5M13.5 11v5"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </Button>
                    </Tooltip>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {hasMore && (
            <div ref={sentinelRef} className={styles.historyMore}>
              {loadingMore && (
                <LoadingRegion
                  pending
                  label={t(($) => $.loadingMoreTasks)}
                  fallback={<HistorySkeleton rows={2}/>}
                />
              )}
            </div>
          )}
        </>
      )}
      <DeleteDialog
        task={removing}
        open={confirming}
        onClose={() => setConfirming(false)}
        onDeleted={(id) => {
          setConfirming(false)
          setData(
            (previous) =>
              previous && {
                ...previous,
                items: previous.items.filter((task) => task.id !== id),
                totalElements: Math.max(0, previous.totalElements - 1),
              },
          )
          onDeleted(id)
        }}
      />
    </section>
  )
}

// The list card has no version, so the dialog reads the task right before deleting it.
// The last task stays rendered while the dialog plays its closing transition.
function DeleteDialog({
                        task,
                        open,
                        onClose,
                        onDeleted,
                      }: {
  task?: TaskCard
  open: boolean
  onClose: () => void
  onDeleted: (id: string) => void
}) {
  const {t} = useTranslation('jio')
  const {t: common} = useTranslation('common')
  const toast = useToast()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [memoriesFor, setMemoriesFor] = useState<string>()
  const withMemories = !!task && memoriesFor === task.id
  const [busy, setBusy] = useState(false)
  const abort = useRef<AbortController>(undefined)
  useEffect(() => {
    const node = dialog.current
    if (!open || !node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    node.showModal()
    return () => {
      abort.current?.abort()
      node.close()
      if (trigger?.isConnected) trigger.focus({preventScroll: true})
    }
  }, [open])

  async function confirm() {
    if (!task || !open || busy) return
    const controller = new AbortController()
    abort.current = controller
    setBusy(true)
    try {
      const latest = await requestJson<JioTask>(taskPath(task.id), {signal: controller.signal})
      await taskWrite<void>(
        taskPath(task.id),
        'DELETE',
        {...mutation(latest.version), deleteMemories: withMemories},
        controller.signal,
      )
      if (!controller.signal.aborted) onDeleted(task.id)
    } catch (failure) {
      if (!controller.signal.aborted)
        toast.showError({id: 'jio-history-delete', error: describeError(failure)})
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      className={styles.historyDialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <h2 id={titleId}>{t(($) => $.deleteConversationTitle)}</h2>
      <p className={styles.historyDialogName}>{task?.title}</p>
      <p id={descriptionId}>{t(($) => $.deleteConfirm)}</p>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={withMemories}
          disabled={busy}
          onChange={(event) => setMemoriesFor(event.target.checked ? task?.id : undefined)}
        />
        {t(($) => $.deleteMemories)}
      </label>
      <div className={styles.historyDialogActions}>
        <Button className="secondary" disabled={busy} autoFocus onClick={onClose}>
          {common(($) => $.picker.cancel)}
        </Button>
        <LoadingButton
          type="button"
          className={styles.historyDialogConfirm}
          busy={busy}
          busyLabel={t(($) => $.deleting)}
          onClick={() => void confirm()}
        >
          {t(($) => $.deleteConversation)}
        </LoadingButton>
      </div>
    </dialog>
  )
}

type HistoryGroup = 'today' | 'yesterday' | 'week' | 'earlier'

const dayMs = 24 * 60 * 60 * 1000

function dayStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

// Groups keep a fixed order; within a group rows keep the server order.
function groupByDay(items: TaskCard[], now: Date) {
  const today = dayStart(now)
  const groups = new Map<HistoryGroup, TaskCard[]>(
    (['today', 'yesterday', 'week', 'earlier'] as const).map((key) => [key, []]),
  )
  for (const task of items) {
    const days = Math.round((today - dayStart(new Date(task.updatedAt))) / dayMs)
    const key: HistoryGroup =
      days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? 'week' : 'earlier'
    groups.get(key)!.push(task)
  }
  return [...groups].filter(([, list]) => list.length).map(([key, list]) => ({key, items: list}))
}

// The group label already names the day, so rows only add what it leaves out.
function timeFormat(group: HistoryGroup, task: TaskCard, now: Date): Intl.DateTimeFormatOptions {
  if (group === 'today' || group === 'yesterday') return {hour: '2-digit', minute: '2-digit'}
  if (group === 'week') return {weekday: 'short'}
  return new Date(task.updatedAt).getFullYear() === now.getFullYear()
    ? {month: 'numeric', day: 'numeric'}
    : {year: 'numeric', month: 'numeric', day: 'numeric'}
}

// Mirrors one-line history rows: title on the left, state and time on the right.
function HistorySkeleton({rows}: { rows: number }) {
  return (
    <ol className={styles.historySkeleton} aria-hidden="true">
      {Array.from({length: rows}, (_, row) => (
        <li key={row}>
          <Skeleton/>
          <Skeleton/>
        </li>
      ))}
    </ol>
  )
}
