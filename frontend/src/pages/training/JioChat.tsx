import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { PageTransitionDots } from '@/shared/ui/PageTransition'
import { JioIcon } from '@/shared/jio/JioIcon'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { getNotices, readNotice } from '@/shared/jio/chatApi'
import { requestJson, describeError } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'
import { AgentToolPanel } from './AgentToolPanel'
import { useJioTask } from './useJioTask'
import { useJioLive } from './useJioLive'
import { flushLiveOperation } from './liveReplies'
import { LiveReply } from './LiveReply'
import { mutation, taskPath, type Entry, type Slice } from './jioApi'
import { JioChatComposer } from './JioChatComposer'
import { JioReply } from './JioReply'
import { JioReasoning } from './JioReasoning'
import { JioCopyButton } from './JioCopyButton'
import styles from './JioChat.module.css'

export function JioChat({
  id,
  active,
  onTitle,
}: {
  id: string
  active: boolean
  onTitle: (title: string | undefined) => void
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const { entries: live, acceptSaved } = useJioLive(id, active)
  const data = useJioTask(id, active, true, acceptSaved)
  const { task, run: writeTask } = data
  const run = useCallback(
    (action: string, method: string, body: unknown) => {
      if (action === 'stop') flushLiveOperation(task?.operationId)
      return writeTask(action, method, body)
    },
    [writeTask, task?.operationId],
  )
  const [older, setOlder] = useState<Entry[]>([])
  const [olderPage, setOlderPage] = useState(0)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [hasNew, setHasNew] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const timeline = useRef<HTMLOListElement>(null)
  const readingAnchor = useRef<{
    entry: HTMLElement
    element: HTMLElement
    offset: number
    entryOffset: number
  }>(undefined)
  const pinned = useRef(true)
  const anchor = useRef<{ height: number; top: number }>(undefined)
  const olderLock = useRef(false)
  const controller = useRef<AbortController>(undefined)
  const scrollFrame = useRef<number>(undefined)
  const followReply = useCallback(() => {
    if (scrollFrame.current !== undefined) return
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = undefined
      const node = scroller.current
      if (!node || !node.clientHeight) return
      if (anchor.current) {
        node.scrollTop = anchor.current.top + node.scrollHeight - anchor.current.height
        anchor.current = undefined
      } else if (pinned.current) node.scrollTop = node.scrollHeight
      else {
        const saved = readingAnchor.current
        const item = saved?.element.isConnected ? saved.element : saved?.entry
        if (saved && item && node.contains(item))
          node.scrollTop +=
            item.getBoundingClientRect().top -
            node.getBoundingClientRect().top -
            (item === saved.element ? saved.offset : saved.entryOffset)
        setHasNew(true)
      }
    })
  }, [])
  const onSent = useCallback(() => {
    pinned.current = true
    setHasNew(false)
    followReply()
  }, [followReply])
  useEffect(
    () => () => {
      if (scrollFrame.current !== undefined) cancelAnimationFrame(scrollFrame.current)
    },
    [],
  )
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    return () => abort.abort()
  }, [id])
  const title = data.task?.title
  useEffect(() => {
    const node = timeline.current
    if (!node || !active) return
    const observer = new ResizeObserver(followReply)
    observer.observe(node)
    followReply()
    return () => observer.disconnect()
  }, [active, task?.id, followReply])
  useEffect(() => {
    onTitle(title)
  }, [title, onTitle])
  const entries = useMemo(
    () =>
      [
        ...new Map(
          [
            ...older,
            ...data.entries,
            ...live.map((reply): Entry => ({
              id: reply.entryId,
              operationId: reply.operationId,
              createdAt: reply.createdAt,
              kind: 'ASSISTANT',
              content: { rationale: reply.text, streamState: reply.state },
            })),
          ].map((entry) => [entry.id, entry]),
        ).values(),
      ].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)),
    [older, data.entries, live],
  )
  const liveIds = useMemo(() => new Set(live.map((reply) => reply.entryId)), [live])
  const latestFailures = new Map(
    entries
      .filter((entry) => entry.kind === 'ERROR' && entry.operationId)
      .map((entry) => [entry.operationId, entry.id]),
  )
  const latest = data.entries[0]
  useEffect(() => {
    followReply()
  }, [latest, task?.version, older, followReply])
  useEffect(() => {
    if (
      !active ||
      !data.loaded ||
      !pinned.current ||
      task?.processing ||
      document.visibilityState !== 'visible'
    )
      return
    const abort = new AbortController()
    void getNotices(0, abort.signal)
      .then(async (page) => {
        for (const notice of page.items) {
          if (
            notice.taskId === id &&
            !notice.readAt &&
            data.entries.some((entry) => entry.operationId === notice.operationId)
          )
            await readNotice(notice.id, abort.signal)
        }
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          toast.showError({ id: 'jio-read-notice', error: describeError(failure) })
      })
    return () => abort.abort()
  }, [active, data.loaded, data.entries, task?.processing, id, toast, hasNew])
  async function loadOlder() {
    const signal = controller.current?.signal
    if (!signal || olderLock.current) return
    olderLock.current = true
    setLoadingOlder(true)
    try {
      const page = await requestJson<Slice<Entry>>(
        taskPath(id, 'entries') + '?page=' + (olderPage + 1),
        { signal },
      )
      if (signal.aborted) return
      const node = scroller.current
      if (node) anchor.current = { height: node.scrollHeight, top: node.scrollTop }
      setOlder((old) => [...old, ...page.items])
      setOlderPage((old) => old + 1)
    } catch (failure) {
      if (!signal.aborted) toast.showError({ id: 'jio-older', error: describeError(failure) })
    } finally {
      olderLock.current = false
      if (!signal.aborted) setLoadingOlder(false)
    }
  }
  if (!task)
    return !data.loaded ? (
      <div className={styles.loading} role="status">
        <PageTransitionDots size="md" />
        <span className={styles.loadingLabel}>{t(($) => $.loadingChat)}</span>
      </div>
    ) : null
  return (
    <AgentToolPanel task={task} active={active} disabled={data.busy || !!data.blocked} run={run}>
      {(renderTools, tools, toolsReady) => (
        <div className={styles.chat}>
          {(task.workoutId || task.planId) && (
            <p className={styles.context}>
              <span>{t(($) => (task.workoutId ? $.contextWorkout : $.contextPlan))}</span>
              <Link
                to={
                  task.workoutId
                    ? '/training/workouts/' + task.workoutId
                    : '/training/plans/' + task.planId
                }
                className={styles.contextLink}
              >
                {task.workoutId ? t(($) => $.currentWorkout) : t(($) => $.currentPlan)}
                <JioActionIcon name="external" />
              </Link>
            </p>
          )}
          <div
            className={styles.messages}
            ref={scroller}
            onScroll={() => {
              const node = scroller.current
              if (!node) return
              pinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < 72
              if (pinned.current) setHasNew(false)
              const top = node.getBoundingClientRect().top
              const entry = Array.from(node.querySelectorAll<HTMLElement>('[data-entry-id]')).find(
                (item) => item.getBoundingClientRect().bottom > top,
              )
              const element =
                entry &&
                (Array.from(
                  entry.querySelectorAll<HTMLElement>(
                    'p, pre, table, h1, h2, h3, [aria-busy="true"]',
                  ),
                ).find((item) => item.getBoundingClientRect().bottom > top) ??
                  entry)
              readingAnchor.current =
                !pinned.current && entry && element
                  ? {
                      entry,
                      element,
                      offset: element.getBoundingClientRect().top - top,
                      entryOffset: entry.getBoundingClientRect().top - top,
                    }
                  : undefined
            }}
          >
            {olderPage + 1 < data.pages && (
              <Button
                className={styles.older}
                motion="rise"
                disabled={loadingOlder}
                aria-busy={loadingOlder}
                onClick={() => {
                  void loadOlder()
                }}
              >
                {t(($) => $.older)}
              </Button>
            )}
            <ol className={styles.timeline} ref={timeline}>
              {entries
                .filter(
                  (entry) =>
                    entry.kind !== 'ERROR' ||
                    !entry.operationId ||
                    latestFailures.get(entry.operationId) === entry.id,
                )
                .map((entry) => (
                  <ChatEntry
                    key={entry.id}
                    entry={entry}
                    taskId={id}
                    live={liveIds.has(entry.id)}
                    stopped={task.displayState === 'STOPPED'}
                    renderTools={renderTools}
                    onProgress={followReply}
                  />
                ))}
            </ol>
            {tools.some((tool) => !tool.assistantEntryId) && renderTools(null)}
            {[
              ...new Set(
                tools
                  .filter(
                    (tool) =>
                      ['WAITING', 'CLIENT'].includes(tool.state) &&
                      tool.assistantEntryId &&
                      !entries.some((entry) => entry.id === tool.assistantEntryId),
                  )
                  .map((tool) => tool.assistantEntryId!),
              ),
            ].map((entryId) => (
              <div key={entryId}>{renderTools(entryId)}</div>
            ))}
            {task.displayState === 'FAILED' && !data.blocked && (
              <Button
                className={styles.inlineAction}
                motion="rise"
                disabled={data.busy}
                onClick={() => {
                  void run('continue', 'POST', mutation(task.version))
                }}
              >
                {t(($) => $.toolContinue)}
              </Button>
            )}
            {task.savedPlanId && (
              <Link className={styles.inlineLink} to={'/training/plans/' + task.savedPlanId}>
                {t(($) => $.currentPlan)}
                <JioActionIcon name="external" />
              </Link>
            )}
            {data.blocked && (
              <Button
                className={styles.inlineAction}
                motion="rise"
                onClick={() => {
                  void data.reconcile()
                }}
              >
                {t(($) => $.refresh)}
              </Button>
            )}
          </div>
          <div className={styles.dock}>
            <p className={styles.status} role="status" aria-live="polite">
              <JioIcon
                state={
                  task.processing
                    ? 'thinking'
                    : ['ANSWERED', 'READY', 'COMPLETED'].includes(task.displayState)
                      ? 'success'
                      : 'idle'
                }
                active={active}
              />
              <span>{t(($) => $.states[task.displayState])}</span>
            </p>
            {hasNew && (
              <Button
                className={styles.newMessages}
                motion="rise"
                onClick={() => {
                  pinned.current = true
                  followReply()
                  setHasNew(false)
                }}
              >
                {t(($) => $.newMessages)}
                <JioActionIcon name="down" />
              </Button>
            )}
            {task.status === 'OPEN' && (
              <div className={styles.composerHost}>
                <JioChatComposer
                  key={id}
                  task={task}
                  busy={data.busy}
                  blocked={!!data.blocked}
                  tools={tools}
                  ready={toolsReady}
                  run={run}
                  onSent={onSent}
                />
                <p className={styles.composerHint}>{t(($) => $.composerHint)}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </AgentToolPanel>
  )
}

const ChatEntry = memo(function ChatEntry({
  entry,
  taskId,
  live,
  stopped,
  renderTools,
  onProgress,
}: {
  entry: Entry
  taskId: string
  live: boolean
  stopped: boolean
  renderTools: (id?: string | null) => ReactNode
  onProgress: () => void
}) {
  const { t } = useTranslation('jio')
  return (
    <li data-kind={entry.kind} data-entry-id={entry.id}>
      {entry.kind === 'USER' ? (
        <div className={styles.userMessage}>
          <p className={styles.user}>{typeof entry.content === 'string' ? entry.content : ''}</p>
          <JioCopyButton text={typeof entry.content === 'string' ? entry.content : ''} />
        </div>
      ) : entry.kind === 'ASSISTANT' && typeof entry.content !== 'string' ? (
        <>
          <JioReasoning
            taskId={taskId}
            entryId={entry.id}
            reasoning={entry.content.reasoning}
            interrupted={entry.content.streamState === 'INTERRUPTED' || stopped}
            onProgress={onProgress}
          />
          {live ? (
            <LiveReply entryId={entry.id} onGrow={onProgress} />
          ) : (
            <JioReply
              text={entry.content.rationale ?? ''}
              interrupted={entry.content.streamState === 'INTERRUPTED' || stopped}
            />
          )}
          {entry.content.streamState === 'INTERRUPTED' && (
            <span className={styles.caption}>{t(($) => $.partialReply)}</span>
          )}
          <ChatTools entryId={entry.id} renderTools={renderTools} />
        </>
      ) : entry.kind === 'TOOL' && typeof entry.content !== 'string' && entry.content.message ? (
        <p className={styles.caption}>{entry.content.message}</p>
      ) : entry.kind === 'ERROR' ? (
        <p className={styles.caption} data-tone="negative">
          {t(($) => $.chatFailed)}
        </p>
      ) : null}
    </li>
  )
})

const ChatTools = memo(function ChatTools({
  entryId,
  renderTools,
}: {
  entryId: string
  renderTools: (id?: string | null) => ReactNode
}) {
  return renderTools(entryId)
})
