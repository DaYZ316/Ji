import {
  type FormEvent,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { TextButton } from '@/shared/ui/TextButton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Skeleton } from '@/shared/ui/Skeleton'
import { EditIconButton } from '@/shared/ui/EditIconButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { useJio } from '@/shared/jio/context'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import { getNotices, readNotice } from '@/shared/jio/chatApi'
import { describeError, requestJson } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'
import { AgentFailureNotice, AgentToolPanel } from './AgentToolPanel'
import { useJioTask } from './useJioTask'
import { useJioLive } from './useJioLive'
import { flushLiveOperation } from './liveReplies'
import { LiveReply } from './LiveReply'
import {
  type AgentTool,
  type Entry,
  agentToolFailureOutcome,
  mutation,
  readAgentQuestions,
  type Slice,
  taskPath,
} from './jioApi'
import { JioChatComposer } from './JioChatComposer'
import { JioReply } from './JioReply'
import { JioReasoning } from './JioReasoning'
import { JioCopyButton } from './JioCopyButton'
import { JioProcess } from './JioProcess'
import { JioSavedPlanCard } from './JioSavedPlanCard'
import { JioTurnTimer } from './JioTurnTimer'
import { JioRequestNavigation } from './JioRequestNavigation'
import { smoothChatScroll } from './smoothChatScroll'
import styles from './JioChat.module.css'

type RenderTools = (
  entryId?: string | null,
  operationId?: string | null,
  settled?: boolean,
) => ReactNode

export function JioChat({
  id,
  active,
  onTitle,
}: {
  id: string
  active: boolean
  onTitle: (title: string | undefined, pending: boolean) => void
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const { setActivity } = useJio()
  const turnReveal = useReveal<HTMLLIElement>()
  const { entries: live, acceptSaved, liveConnected } = useJioLive(id, active)
  const data = useJioTask(id, active, true, acceptSaved, liveConnected)
  const { task, run: writeTask } = data
  const streaming =
    !!task?.processing &&
    live.some(
      (reply) =>
        reply.operationId === task.operationId &&
        reply.state === 'STREAMING' &&
        !!reply.text.length,
    )
  const activity = !active
    ? 'idle'
    : streaming
      ? 'streaming'
      : task?.processing || data.busy
        ? 'thinking'
        : 'idle'
  useEffect(() => {
    setActivity(activity)
    return () => setActivity('idle')
  }, [activity, setActivity])
  const run = useCallback(
    async (action: string, method: string, body: unknown) => {
      if (action === 'stop') flushLiveOperation(task?.operationId)
      const next = await writeTask(action, method, body)
      if (next && action.endsWith('/resubmit')) acceptSaved(next, [])
      return next
    },
    [writeTask, task?.operationId, acceptSaved],
  )
  const [history, setHistory] = useState<{
    operationId?: string | null
    entries: Entry[]
    page: number
  }>({ entries: [], page: 0 })
  const historyOperation = useRef(task?.lastTurnOperationId)
  useEffect(() => {
    historyOperation.current = task?.lastTurnOperationId
  }, [task?.lastTurnOperationId])
  const older = useMemo(
    () => (history.operationId === task?.lastTurnOperationId ? history.entries : []),
    [history, task?.lastTurnOperationId],
  )
  const olderPage = history.operationId === task?.lastTurnOperationId ? history.page : 0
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
  const scrollTop = useRef(0)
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
      scrollTop.current = node.scrollTop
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
      scrollFrame.current = undefined
    },
    [],
  )
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    return () => abort.abort()
  }, [id])
  const title = data.task?.title
  const titlePending = !!data.task?.titlePending
  useEffect(() => {
    const node = scroller.current
    if (!node || !active) return
    return smoothChatScroll(node, () => {
      pinned.current = false
    })
  }, [active, task?.id])
  useEffect(() => {
    const node = timeline.current
    if (!node || !active) return
    const observer = new ResizeObserver(followReply)
    observer.observe(node)
    if (scroller.current) observer.observe(scroller.current)
    followReply()
    return () => observer.disconnect()
  }, [active, task?.id, followReply])
  useEffect(() => {
    onTitle(title, titlePending)
  }, [title, titlePending, onTitle])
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
  const turns = useMemo(() => {
    const failures = new Map(
      entries
        .filter((entry) => entry.kind === 'ERROR' && entry.operationId)
        .map((entry) => [entry.operationId, entry.id]),
    )
    const result: { id: string; operationId?: string | null; entries: Entry[] }[] = []
    for (const entry of entries) {
      if (!['USER', 'ASSISTANT', 'TOOL', 'ERROR'].includes(entry.kind)) continue
      if (entry.kind === 'TOOL' && (typeof entry.content === 'string' || !entry.content.message))
        continue
      if (
        entry.kind === 'ERROR' &&
        entry.operationId &&
        failures.get(entry.operationId) !== entry.id
      )
        continue
      const previous = result.at(-1)
      if (
        entry.kind !== 'USER' &&
        entry.operationId &&
        previous &&
        previous.entries[0].kind !== 'USER' &&
        previous.operationId === entry.operationId
      )
        previous.entries.push(entry)
      else result.push({ id: entry.id, operationId: entry.operationId, entries: [entry] })
    }
    return result
  }, [entries])
  const latest = data.entries[0]
  const requests = useMemo(() => entries.filter((entry) => entry.kind === 'USER'), [entries])
  const resubmit = useCallback(
    async (entry: Entry, message: string) => {
      if (!task || task.status !== 'OPEN' || !task.agent || task.processing) return false
      const text = message.trim()
      if (!text || text.length > 4000) return false
      const input = { ...mutation(task.version), message: text }
      registerAgentOrigin(input.operationId)
      if (!(await run('entries/' + encodeURIComponent(entry.id) + '/resubmit', 'POST', input)))
        return false
      onSent()
      return true
    },
    [task, run, onSent],
  )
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
    const operationId = task?.lastTurnOperationId
    olderLock.current = true
    setLoadingOlder(true)
    try {
      const page = await requestJson<Slice<Entry>>(
        taskPath(id, 'entries') + '?page=' + (olderPage + 1),
        { signal },
      )
      if (signal.aborted || historyOperation.current !== operationId) return
      const node = scroller.current
      if (node) anchor.current = { height: node.scrollHeight, top: node.scrollTop }
      setHistory((old) => ({
        operationId,
        entries: [...(old.operationId === operationId ? old.entries : []), ...page.items],
        page: olderPage + 1,
      }))
    } catch (failure) {
      if (!signal.aborted) toast.showError({ id: 'jio-older', error: describeError(failure) })
    } finally {
      olderLock.current = false
      if (!signal.aborted) setLoadingOlder(false)
    }
  }

  if (!task)
    return !data.loaded ? (
      <div className={styles.chat} role="status" aria-busy="true">
        <span className={styles.loadingLabel}>{t(($) => $.loadingChat)}</span>
        <div className={`${styles.messages} ${styles.loadingMessages}`} aria-hidden="true">
          <div className={styles.loadingUser}>
            <Skeleton />
          </div>
          <div className={styles.loadingReply}>
            <Skeleton />
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
        </div>
        <div className={`${styles.dock} ${styles.composerHost}`} aria-hidden="true">
          <div className={styles.loadingComposer}>
            <Skeleton shape="rectangle" />
          </div>
        </div>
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
            data-scrollbar="custom"
            onScroll={() => {
              const node = scroller.current
              if (!node) return
              const atBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 2
              // Content growth must not detach following; only scrolling upward does.
              pinned.current = atBottom || (pinned.current && node.scrollTop >= scrollTop.current)
              scrollTop.current = node.scrollTop
              if (pinned.current) setHasNew(false)
              const top = node.getBoundingClientRect().top
              const entry = Array.from(node.querySelectorAll<HTMLElement>('[data-entry-id]')).find(
                (item) => !item.closest('[inert]') && item.getBoundingClientRect().bottom > top,
              )
              const element =
                entry &&
                (Array.from(
                  entry.querySelectorAll<HTMLElement>(
                    'p, pre, table, h1, h2, h3, [aria-busy="true"]',
                  ),
                ).find(
                  (item) => !item.closest('[inert]') && item.getBoundingClientRect().bottom > top,
                ) ??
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
                variant="secondary"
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
              {turns.map((turn) => (
                <li key={turn.id} ref={turnReveal}>
                  {turn.entries[0].kind === 'USER' ? (
                    <ChatEntry
                      entry={turn.entries[0]}
                      answers={readQuestionAnswers(turn.entries[0], tools)}
                      taskId={id}
                      live={false}
                      stopped={false}
                      canEdit={task.agent && task.status === 'OPEN' && !task.processing}
                      disabled={data.busy || !!data.blocked}
                      onResubmit={resubmit}
                      renderTools={renderTools}
                      onProgress={followReply}
                    />
                  ) : (
                    <ChatTurn
                      entries={turn.entries}
                      startedAt={
                        turn.operationId
                          ? entries.find((entry) => entry.operationId === turn.operationId)
                              ?.createdAt
                          : turn.entries[0].createdAt
                      }
                      finishedAt={
                        turn.operationId &&
                        turn.operationId === task.lastTurnOperationId &&
                        !task.processing
                          ? task.updatedAt
                          : undefined
                      }
                      taskId={id}
                      liveIds={liveIds}
                      running={task.processing && turn.operationId === task.operationId}
                      stopped={
                        task.displayState === 'STOPPED' &&
                        turn.operationId === task.lastTurnOperationId
                      }
                      tools={tools.filter((tool) => tool.operationId === turn.operationId)}
                      renderTools={renderTools}
                      onProgress={followReply}
                    />
                  )}
                </li>
              ))}
            </ol>
            {[
              ...new Set(
                tools
                  .filter(
                    (tool) =>
                      !turns.some(
                        (turn) =>
                          turn.operationId === tool.operationId && turn.entries[0].kind !== 'USER',
                      ),
                  )
                  .map((tool) => tool.operationId)
                  .concat(
                    task.processing &&
                      task.operationId &&
                      !turns.some(
                        (turn) =>
                          turn.operationId === task.operationId && turn.entries[0].kind !== 'USER',
                      )
                      ? [task.operationId]
                      : [],
                  ),
              ),
            ].map((operationId) => (
              <JioProcess
                key={operationId}
                appearance="reading"
                title={
                  <JioTurnTimer
                    startedAt={
                      entries.find((entry) => entry.operationId === operationId)?.createdAt ??
                      tools.find((tool) => tool.operationId === operationId)?.createdAt
                    }
                    finishedAt={
                      operationId === task.lastTurnOperationId && !task.processing
                        ? task.updatedAt
                        : undefined
                    }
                    running={task.processing && operationId === task.operationId}
                  />
                }
                running={task.processing && operationId === task.operationId}
                expand={false}
              >
                {renderTools(undefined, operationId)}
              </JioProcess>
            ))}
            <AgentFailureNotice task={task} tools={tools} />
            {task.displayState === 'FAILED' && !data.blocked && (
              <Button
                className={styles.inlineAction}
                variant="secondary"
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
              <div className={styles.savedPlanHost}>
                <JioSavedPlanCard
                  planId={task.savedPlanId}
                  active={active}
                  tools={tools}
                  preview={task.preview}
                />
              </div>
            )}
            {data.blocked && (
              <Button
                className={styles.inlineAction}
                variant="secondary"
                motion="rise"
                onClick={() => {
                  void data.reconcile()
                }}
              >
                {t(($) => $.refresh)}
              </Button>
            )}
          </div>
          <JioRequestNavigation
            requests={requests}
            scrollerRef={scroller}
            timelineRef={timeline}
            active={active}
            onNavigate={() => {
              pinned.current = false
              readingAnchor.current = undefined
            }}
          />
          <div className={styles.dock}>
            {hasNew && (
              <TextButton
                className={styles.newMessages}
                onClick={() => {
                  pinned.current = true
                  followReply()
                  setHasNew(false)
                }}
              >
                {t(($) => $.newMessages)}
                <JioActionIcon name="down" />
              </TextButton>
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
                {!(task.displayState === 'WAITING' && task.questions.length > 0) && (
                  <p className={styles.composerHint}>{t(($) => $.composerHint)}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </AgentToolPanel>
  )
}

function ChatTurn({
  entries,
  startedAt,
  finishedAt,
  taskId,
  liveIds,
  running,
  stopped,
  tools,
  renderTools,
  onProgress,
}: {
  entries: Entry[]
  startedAt?: string
  finishedAt?: string
  taskId: string
  liveIds: Set<string>
  running: boolean
  stopped: boolean
  tools: AgentTool[]
  renderTools: RenderTools
  onProgress: () => void
}) {
  const { t } = useTranslation('jio')
  const { expandReasoning, expandTools } = useOutputPreferences()
  const final = entries.findLast((entry) => entry.kind === 'ASSISTANT')
  const failure = tools.some((tool) => ['WAITING', 'CLIENT'].includes(tool.state))
    ? undefined
    : agentToolFailureOutcome(tools, {
        processing: false,
        lastTurnOperationId: tools[0]?.operationId,
      })
  return (
    <>
      <JioProcess
        appearance="reading"
        title={
          <JioTurnTimer
            startedAt={startedAt ?? entries[0]?.createdAt}
            finishedAt={finishedAt}
            running={running}
            status={
              running
                ? undefined
                : tools.some((tool) => tool.state === 'WAITING')
                  ? t(($) => $.toolStates.WAITING)
                  : tools.some((tool) => tool.state === 'CLIENT')
                    ? t(($) => $.toolStates.CLIENT)
                    : stopped
                      ? t(($) => $.states.STOPPED)
                      : failure || entries.some((entry) => entry.kind === 'ERROR')
                        ? t(($) => $.toolGroupFailed)
                        : undefined
            }
          />
        }
        running={running}
        expand={expandReasoning || expandTools}
        onProgress={onProgress}
      >
        <div className={styles.turnProcess}>
          {entries.map((entry, index) => {
            const hasFollowingEntry = index < entries.length - 1
            const hasEntryTools = tools.some((tool) => tool.assistantEntryId === entry.id)
            const hasEntryReply =
              entry.kind === 'ASSISTANT' &&
              typeof entry.content !== 'string' &&
              !!entry.content.rationale?.length
            const reasoningSettled =
              !running ||
              hasFollowingEntry ||
              hasEntryReply ||
              hasEntryTools ||
              (entry.kind === 'ASSISTANT' &&
                typeof entry.content !== 'string' &&
                entry.content.streamState !== 'STREAMING')
            const toolsSettled = !running || hasFollowingEntry
            return (
              <ChatEntry
                key={entry.id}
                entry={entry}
                taskId={taskId}
                live={liveIds.has(entry.id)}
                stopped={stopped}
                hideReply={entry === final}
                reasoningSettled={reasoningSettled}
                toolsSettled={toolsSettled}
                renderTools={renderTools}
                onProgress={onProgress}
              />
            )
          })}
          {[
            ...new Set(
              tools
                .filter((tool) => !entries.some((entry) => entry.id === tool.assistantEntryId))
                .map((tool) => tool.assistantEntryId ?? null),
            ),
          ].map((entryId) => (
            <div key={entryId ?? 'unlinked'}>{renderTools(entryId, tools[0]?.operationId)}</div>
          ))}
        </div>
      </JioProcess>
      {final && (
        <ChatReply
          entry={final}
          taskId={taskId}
          live={liveIds.has(final.id)}
          stopped={stopped}
          onProgress={onProgress}
        />
      )}
    </>
  )
}

function readQuestionAnswers(entry: Entry, tools: AgentTool[]) {
  if (typeof entry.content !== 'string') return
  for (const tool of tools) {
    if (tool.name !== 'ask_user' || tool.state !== 'SUCCEEDED') continue
    const questions = readAgentQuestions(tool.arguments)
    if (!questions) continue
    let remaining = entry.content
    const answers: { title: string; answer: string }[] = []
    for (const [index, question] of questions.entries()) {
      const prefix = question.text + '\n'
      if (!remaining.startsWith(prefix)) break
      remaining = remaining.slice(prefix.length)
      const next = questions[index + 1]
      const boundary = next ? remaining.indexOf('\n\n' + next.text + '\n') : remaining.length
      if (boundary < 0) break
      const answer = remaining.slice(0, boundary).trim()
      if (!answer) break
      answers.push({ title: question.text, answer })
      remaining = next ? remaining.slice(boundary + 2) : ''
    }
    if (answers.length === questions.length) return answers
  }
}

const ChatEntry = memo(function ChatEntry({
  entry,
  answers,
  taskId,
  live,
  stopped,
  hideReply = false,
  reasoningSettled = false,
  toolsSettled = false,
  canEdit = false,
  disabled = false,
  onResubmit,
  renderTools,
  onProgress,
}: {
  entry: Entry
  answers?: { title: string; answer: string }[]
  taskId: string
  live: boolean
  stopped: boolean
  hideReply?: boolean
  reasoningSettled?: boolean
  toolsSettled?: boolean
  canEdit?: boolean
  disabled?: boolean
  onResubmit?: (entry: Entry, message: string) => Promise<boolean>
  renderTools: RenderTools
  onProgress: () => void
}) {
  const { t } = useTranslation('jio')
  return (
    <div className={styles.entry} data-kind={entry.kind} data-entry-id={entry.id}>
      {entry.kind === 'USER' ? (
        <UserMessage
          entry={entry}
          answers={answers}
          canEdit={canEdit}
          disabled={disabled}
          onResubmit={onResubmit}
        />
      ) : entry.kind === 'ASSISTANT' && typeof entry.content !== 'string' ? (
        <>
          <JioReasoning
            taskId={taskId}
            entryId={entry.id}
            reasoning={entry.content.reasoning}
            interrupted={entry.content.streamState === 'INTERRUPTED' || stopped}
            settled={reasoningSettled}
            onProgress={onProgress}
          />
          {!hideReply && (
            <ChatReply
              taskId={taskId}
              entry={entry}
              live={live}
              stopped={stopped}
              onProgress={onProgress}
            />
          )}
          <ChatTools entryId={entry.id} settled={toolsSettled} renderTools={renderTools} />
        </>
      ) : entry.kind === 'TOOL' && typeof entry.content !== 'string' && entry.content.message ? (
        <p className={styles.caption}>
          {entry.content.code === 'STOPPED' ||
          entry.content.message === '已停止本轮，已完成的修改保留'
            ? t(($) => $.turnStoppedNotice)
            : entry.content.message}
        </p>
      ) : entry.kind === 'ERROR' ? (
        <p className={styles.caption} data-tone="negative">
          {t(($) => $.chatFailed)}
        </p>
      ) : null}
    </div>
  )
})

function UserMessage({
  entry,
  answers,
  canEdit,
  disabled,
  onResubmit,
}: {
  entry: Entry
  answers?: { title: string; answer: string }[]
  canEdit: boolean
  disabled: boolean
  onResubmit?: (entry: Entry, message: string) => Promise<boolean>
}) {
  const { t } = useTranslation('jio')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const sending = useRef(false)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const editHost = useRef<HTMLSpanElement>(null)
  const restoreFocus = useRef(false)
  const inputId = useId()
  const text = typeof entry.content === 'string' ? entry.content : ''
  const edit = canEdit && !!onResubmit

  useEffect(() => {
    if (!editing) return
    const node = textarea.current
    if (!node) return
    node.focus()
    node.setSelectionRange(node.value.length, node.value.length)
  }, [editing])

  useEffect(() => {
    if (editing || !restoreFocus.current) return
    restoreFocus.current = false
    editHost.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }, [editing])

  function cancel() {
    if (sending.current) return
    restoreFocus.current = true
    setEditing(false)
    setDraft('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = draft.trim()
    if (sending.current || disabled || !message || message.length > 4000 || !onResubmit) return
    sending.current = true
    setSubmitting(true)
    try {
      if (await onResubmit(entry, message)) {
        restoreFocus.current = true
        setEditing(false)
        setDraft('')
      }
    } catch {
      // Request failures already surface through the shared notification; keep the edit draft.
    } finally {
      sending.current = false
      setSubmitting(false)
    }
  }

  if (editing && canEdit)
    return (
      <div className={styles.userMessage} data-editing="true">
        <form
          className={styles.userEditor}
          aria-label={t(($) => $.editMessage)}
          onSubmit={(event) => {
            void submit(event)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || sending.current) return
            event.preventDefault()
            event.stopPropagation()
            cancel()
          }}
        >
          <label className={styles.srOnly} htmlFor={inputId}>
            {t(($) => $.editInput)}
          </label>
          <textarea
            id={inputId}
            ref={textarea}
            rows={3}
            maxLength={4000}
            value={draft}
            disabled={disabled || submitting}
            placeholder={t(($) => $.editResendHint)}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className={styles.editActions}>
            <TextButton disabled={disabled || submitting} onClick={cancel}>
              {t(($) => $.editCancel)}
            </TextButton>
            <LoadingButton
              type="submit"
              busy={submitting}
              busyLabel={t(($) => $.editResending)}
              disabled={disabled || !draft.trim()}
            >
              {t(($) => $.editResend)}
            </LoadingButton>
          </div>
        </form>
      </div>
    )

  return (
    <div className={styles.userMessage}>
      {answers ? (
        <dl className={`${styles.user} ${styles.userAnswers}`}>
          {answers.map(({ title, answer }, index) => (
            <div key={index}>
              <dt>
                {answers.length > 1 && `${index + 1}. `}
                {title}
              </dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={styles.user}>{text}</p>
      )}
      <div className={styles.userActions}>
        <JioCopyButton text={text} />
        {edit && (
          <span ref={editHost} className={styles.editHost}>
            <Tooltip content={t(($) => $.editMessage)}>
              <EditIconButton
                className={styles.editAction}
                shape="pill"
                width="compact"
                motion="fade"
                aria-label={t(($) => $.editMessage)}
                onClick={() => {
                  setDraft(text)
                  setEditing(true)
                }}
              />
            </Tooltip>
          </span>
        )}
      </div>
    </div>
  )
}

function ChatReply({
  entry,
  taskId,
  live,
  stopped,
  onProgress,
}: {
  entry: Entry
  taskId: string
  live: boolean
  stopped: boolean
  onProgress: () => void
}) {
  const { t } = useTranslation('jio')
  if (typeof entry.content === 'string') return null
  const hasText = live ? !!entry.content.rationale : !!entry.content.rationale?.trim()
  if (!hasText && entry.content.streamState !== 'INTERRUPTED') return null
  return (
    <div data-entry-id={entry.id}>
      {live ? (
        <LiveReply entryId={entry.id} onGrow={onProgress} />
      ) : (
        <JioReply
          taskId={taskId}
          entry={entry}
          text={entry.content.rationale ?? ''}
          interrupted={entry.content.streamState === 'INTERRUPTED' || stopped}
        />
      )}
      {entry.content.streamState === 'INTERRUPTED' && (
        <span className={styles.caption}>{t(($) => $.partialReply)}</span>
      )}
    </div>
  )
}

const ChatTools = memo(function ChatTools({
  entryId,
  settled = false,
  renderTools,
}: {
  entryId: string
  settled?: boolean
  renderTools: RenderTools
}) {
  return renderTools(entryId, undefined, settled)
})
