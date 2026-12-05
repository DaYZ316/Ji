import {
  type FormEvent,
  memo,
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
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import { getNotices, readNotice } from '@/shared/jio/chatApi'
import { describeError } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'
import { type AgentTool, type Entry } from './jioApi'
import { useChatSession } from './useChatSession'
import { JioChatComposer } from './JioChatComposer'
import { JioMarkdown } from './JioMarkdown'
import { JioMessageActions } from './JioMessageActions'
import { JioReasoning } from './JioReasoning'
import { JioCopyButton } from './JioCopyButton'
import { JioProcess } from './JioProcess'
import { ChatToolActions } from './ChatToolActions'
import { JioRequestNavigation } from './JioRequestNavigation'
import { smoothChatScroll } from './smoothChatScroll'
import styles from './JioChat.module.css'

export function JioChat({
  id,
  active,
  onTitle,
}: {
  id: string
  active: boolean
  onTitle?: (title: string | undefined, pending: boolean) => void
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const { setActivity } = useJio()
  const turnReveal = useReveal<HTMLLIElement>()
  const session = useChatSession(id, active)
  const { task, entries, tools, loaded, olderPage, totalPages, loadingOlder, busy } = session

  const streaming =
    !!task?.processing &&
    entries.some(
      (entry) =>
        entry.kind === 'ASSISTANT' &&
        typeof entry.content !== 'string' &&
        entry.content.streamState === 'STREAMING' &&
        !!entry.content.rationale?.length,
    )
  const activity = !active
    ? 'idle'
    : streaming
      ? 'streaming'
      : task?.processing || busy
        ? 'thinking'
        : 'idle'

  useEffect(() => {
    setActivity(activity)
    return () => setActivity('idle')
  }, [activity, setActivity])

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
      } else if (pinned.current) {
        node.scrollTop = node.scrollHeight
      } else {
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

  const title = task?.title
  const titlePending = !!task?.titlePending
  useEffect(() => {
    onTitle?.(title, titlePending)
  }, [title, titlePending, onTitle])

  const visibleEntries = useMemo(() => {
    const failures = new Map(
      entries
        .filter((entry) => entry.kind === 'ERROR' && entry.operationId)
        .map((entry) => [entry.operationId, entry.id]),
    )
    return entries.filter((entry) => {
      if (!['USER', 'ASSISTANT', 'TOOL', 'ERROR'].includes(entry.kind)) return false
      if (entry.kind === 'TOOL' && (typeof entry.content === 'string' || !entry.content.message))
        return false
      if (
        entry.kind === 'ERROR' &&
        entry.operationId &&
        failures.get(entry.operationId) !== entry.id
      )
        return false
      return true
    })
  }, [entries])

  const toolsByEntry = useMemo(() => {
    const map = new Map<string, AgentTool[]>()
    for (const tool of [...tools].reverse()) {
      if (!tool.assistantEntryId) continue
      const list = map.get(tool.assistantEntryId) ?? []
      list.push(tool)
      map.set(tool.assistantEntryId, list)
    }
    return map
  }, [tools])

  const requests = useMemo(
    () => visibleEntries.filter((entry) => entry.kind === 'USER'),
    [visibleEntries],
  )

  const latest = visibleEntries.at(-1)
  useEffect(() => {
    followReply()
  }, [latest, task?.version, followReply])

  useEffect(() => {
    if (
      !active ||
      !loaded ||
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
            entries.some((entry) => entry.operationId === notice.operationId)
          )
            await readNotice(notice.id, abort.signal)
        }
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          toast.showError({ id: 'jio-read-notice', error: describeError(failure) })
      })
    return () => abort.abort()
  }, [active, loaded, entries, task?.processing, id, toast, hasNew])

  async function handleLoadOlder() {
    const node = scroller.current
    if (node) anchor.current = { height: node.scrollHeight, top: node.scrollTop }
    await session.loadOlder()
  }

  const resubmit = useCallback(
    async (entry: Entry, message: string) => {
      const ok = await session.editAndResend(entry.id, message)
      if (ok) onSent()
      return ok
    },
    [session, onSent],
  )

  if (!task)
    return !loaded ? (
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

  const currentOpTools = task.operationId
    ? tools.filter((tool) => tool.operationId === task.operationId)
    : []
  const hasCurrentAssistantOutput =
    !!task.operationId &&
    (visibleEntries.some(
      (entry) => entry.operationId === task.operationId && entry.kind === 'ASSISTANT',
    ) ||
      currentOpTools.length > 0)

  return (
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
            {task.workoutId
              ? task.workoutName || t(($) => $.currentWorkout)
              : task.planName || t(($) => $.currentPlan)}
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
              entry.querySelectorAll<HTMLElement>('p, pre, table, h1, h2, h3, [aria-busy="true"]'),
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
        {olderPage + 1 < totalPages && (
          <Button
            className={styles.older}
            variant="secondary"
            motion="rise"
            disabled={loadingOlder}
            aria-busy={loadingOlder}
            onClick={() => {
              void handleLoadOlder()
            }}
          >
            {t(($) => $.older)}
          </Button>
        )}
        <ol className={styles.timeline} ref={timeline}>
          {visibleEntries.map((entry, index) => (
            <li key={entry.id} ref={turnReveal}>
              <ChatEntry
                entry={entry}
                taskId={id}
                tools={toolsByEntry.get(entry.id) ?? []}
                running={!!task.processing && entry.operationId === task.operationId}
                hasFollowingEntry={index < visibleEntries.length - 1}
                stopped={
                  task.displayState === 'STOPPED' && entry.operationId === task.lastTurnOperationId
                }
                canEdit={task.agent && task.status === 'OPEN' && !task.processing}
                disabled={busy}
                onResubmit={resubmit}
                onProgress={followReply}
              />
            </li>
          ))}
        </ol>
        {task.processing && !hasCurrentAssistantOutput && (
          <div className={styles.thinkingRow} role="status" aria-live="polite">
            <span className={styles.thinkingDot} aria-hidden="true" />
            <span>{t(($) => $.thinking)}</span>
          </div>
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
              busy={busy}
              onSend={session.sendMessage}
              onStop={session.stop}
              onSent={onSent}
            />
            <p className={styles.composerHint}>{t(($) => $.composerHint)}</p>
          </div>
        )}
      </div>
    </div>
  )
}

const ChatToolSteps = memo(function ChatToolSteps({
  tools,
  running,
  onProgress,
}: {
  tools: AgentTool[]
  running: boolean
  onProgress: () => void
}) {
  const { t } = useTranslation('jio')
  const { expandTools } = useOutputPreferences()
  const names = useMemo(
    () => t(($) => $.toolNames, { returnObjects: true }) as Record<string, string>,
    [t],
  )
  const steps = tools.filter((tool) => tool.name !== 'navigate')
  if (!steps.length) return null

  const activeStep = steps.find((tool) => tool.state === 'NEW')
  const stepRunning = running && !!activeStep
  const title = stepRunning
    ? (names[activeStep.name] ?? t(($) => $.toolUnknown))
    : t(($) => $.toolStepCount, { count: steps.length })

  return (
    <JioProcess
      appearance="reading"
      title={title}
      running={stepRunning}
      expand={expandTools}
      onProgress={onProgress}
    >
      <ul className={styles.toolStepList}>
        {steps.map((tool) => (
          <li key={tool.id} className={styles.toolStepRow} data-state={tool.state}>
            <span>{names[tool.name] ?? t(($) => $.toolUnknown)}</span>
            <span className={styles.toolStepState}>{t(($) => $.toolStates[tool.state])}</span>
          </li>
        ))}
      </ul>
    </JioProcess>
  )
})

const ChatEntry = memo(function ChatEntry({
  entry,
  taskId,
  tools,
  running,
  hasFollowingEntry,
  stopped,
  canEdit,
  disabled,
  onResubmit,
  onProgress,
}: {
  entry: Entry
  taskId: string
  tools: AgentTool[]
  running: boolean
  hasFollowingEntry: boolean
  stopped: boolean
  canEdit: boolean
  disabled: boolean
  onResubmit: (entry: Entry, message: string) => Promise<boolean>
  onProgress: () => void
}) {
  const { t } = useTranslation('jio')

  if (entry.kind === 'USER') {
    return (
      <div className={styles.entry} data-kind="USER" data-entry-id={entry.id}>
        <UserMessage entry={entry} canEdit={canEdit} disabled={disabled} onResubmit={onResubmit} />
      </div>
    )
  }

  if (entry.kind === 'TOOL' && typeof entry.content !== 'string' && entry.content.message) {
    return (
      <div className={styles.entry} data-kind="TOOL" data-entry-id={entry.id}>
        <p className={styles.caption}>
          {entry.content.code === 'STOPPED' ||
          entry.content.message === '已停止本轮，已完成的修改保留'
            ? t(($) => $.turnStoppedNotice)
            : entry.content.message}
        </p>
      </div>
    )
  }

  if (entry.kind === 'ERROR') {
    return (
      <div className={styles.entry} data-kind="ERROR" data-entry-id={entry.id}>
        <p className={styles.caption} data-tone="negative">
          {t(($) => $.chatFailed)}
        </p>
      </div>
    )
  }

  if (entry.kind !== 'ASSISTANT' || typeof entry.content === 'string') return null

  const text = entry.content.rationale ?? ''
  const isStreaming = running && entry.content.streamState === 'STREAMING'
  const interrupted = entry.content.streamState === 'INTERRUPTED' || (stopped && !text)
  const reasoningSettled =
    !running ||
    hasFollowingEntry ||
    !!text.length ||
    tools.length > 0 ||
    entry.content.streamState !== 'STREAMING'
  const navTools = tools.filter((tool) => tool.name === 'navigate')

  return (
    <div className={styles.entry} data-kind="ASSISTANT" data-entry-id={entry.id}>
      <JioReasoning
        reasoning={entry.content.reasoning}
        interrupted={interrupted}
        settled={reasoningSettled}
        onProgress={onProgress}
      />
      <ChatToolSteps tools={tools} running={running} onProgress={onProgress} />
      {(text || entry.content.streamState === 'INTERRUPTED') && (
        <div className={styles.assistantBody} data-interrupted={interrupted || undefined}>
          <JioMarkdown
            text={text}
            streaming={isStreaming}
            animate={isStreaming}
            onRendered={onProgress}
          />
          {entry.content.streamState === 'INTERRUPTED' && (
            <span className={styles.caption}>{t(($) => $.partialReply)}</span>
          )}
        </div>
      )}
      <ChatToolActions tools={navTools} />
      {!isStreaming && text && (
        <JioMessageActions key={entry.id} taskId={taskId} entry={entry} text={text} />
      )}
    </div>
  )
})

function UserMessage({
  entry,
  canEdit,
  disabled,
  onResubmit,
}: {
  entry: Entry
  canEdit: boolean
  disabled: boolean
  onResubmit: (entry: Entry, message: string) => Promise<boolean>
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
    if (sending.current || disabled || !message || message.length > 4000) return
    sending.current = true
    setSubmitting(true)
    try {
      if (await onResubmit(entry, message)) {
        restoreFocus.current = true
        setEditing(false)
        setDraft('')
      }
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
      <p className={styles.user}>{text}</p>
      <div className={styles.userActions}>
        <JioCopyButton text={text} />
        {canEdit && (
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
