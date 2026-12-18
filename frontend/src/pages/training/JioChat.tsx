import {
  type FormEvent,
  type MouseEvent,
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { TextButton } from '@/shared/ui/TextButton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Skeleton } from '@/shared/ui/Skeleton'
import { EditIconButton } from '@/shared/ui/EditIconButton'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { useJio } from '@/shared/jio/context'
import { getNotices, readNotice } from '@/shared/jio/chatApi'
import { registerActiveNoticeHandler } from '@/shared/jio/unread'
import { describeError } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'
import { type Entry, type UserImageAttachment, loadChatImageUrl, readUserEntry } from './jioApi'
import {
  type AgentTurnBlock,
  type TurnProcessSummary,
  type TurnStep,
  buildChatBlocks,
} from './chatTurns'
import { useChatSession } from './useChatSession'
import { JioChatComposer } from './JioChatComposer'
import { JioMarkdown } from '@/shared/jio/JioMarkdown'
import { JioMessageActions } from './JioMessageActions'
import { JioProcess } from './JioProcess'
import { JioReasoning } from './JioReasoning'
import { JioCopyButton } from '@/shared/jio/JioCopyButton'
import { ChatToolGroup } from './ChatToolGroup'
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
  const { t, i18n } = useTranslation('jio')
  const toast = useToast()
  const { setActivity, close } = useJio()
  const session = useChatSession(id, active, i18n.resolvedLanguage ?? i18n.language)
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

  const blocks = useMemo(
    () =>
      buildChatBlocks(entries, tools, {
        processing: !!task?.processing,
        activeOperationId: task?.operationId ?? null,
        stoppedOperationId:
          task?.displayState === 'STOPPED' ? (task.lastTurnOperationId ?? null) : null,
      }),
    [
      entries,
      tools,
      task?.processing,
      task?.operationId,
      task?.displayState,
      task?.lastTurnOperationId,
    ],
  )

  const requests = useMemo(() => entries.filter((entry) => entry.kind === 'USER'), [entries])

  const latest = entries.at(-1)
  useEffect(() => {
    followReply()
  }, [latest, tools, task?.version, followReply])

  useEffect(() => {
    if (!active) return
    return registerActiveNoticeHandler(
      (event) =>
        event.kind === 'NOTIFICATION' &&
        !event.data.read &&
        event.taskId === id &&
        Boolean(pinned.current),
    )
  }, [active, id])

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
            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
              if (
                !event.defaultPrevented &&
                event.button === 0 &&
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                !event.altKey
              ) {
                close()
              }
            }}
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
          {blocks.map((block) => (
            <li key={block.id}>
              {block.kind === 'user' ? (
                <div className={styles.entry} data-kind="USER" data-entry-id={block.entry.id}>
                  <UserMessage
                    taskId={id}
                    entry={block.entry}
                    canEdit={task.agent && task.status === 'OPEN' && !task.processing}
                    disabled={busy}
                    onResubmit={resubmit}
                  />
                </div>
              ) : (
                <AgentTurn block={block} taskId={id} onProgress={followReply} />
              )}
            </li>
          ))}
        </ol>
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
        <div
          className={styles.newMessagesHost}
          data-visible={hasNew}
          inert={!hasNew}
          aria-hidden={!hasNew}
        >
          <Tooltip content={t(($) => $.newMessages)}>
            <Button
              className={styles.newMessages}
              variant="outline"
              size="sm"
              shape="circle"
              motion="rise"
              tabIndex={hasNew ? 0 : -1}
              aria-label={t(($) => $.newMessages)}
              onClick={() => {
                pinned.current = true
                followReply()
                setHasNew(false)
              }}
            >
              <JioActionIcon name="down" />
            </Button>
          </Tooltip>
        </div>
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

function TurnProcessIcon({ hasFailure }: { hasFailure: boolean }) {
  if (hasFailure) {
    return (
      <span className={styles.turnProcessIcon} data-tone="negative">
        <svg viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 5v3.5m0 2.5h.01"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
    )
  }
  return (
    <span className={styles.turnProcessIcon} data-tone="muted">
      <svg viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="m5.5 8.2 1.8 1.8 3.2-3.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

function formatProcessTitle(summary: TurnProcessSummary, t: TFunction<'jio'>): string {
  const parts: string[] = [t(($) => $.turnProcess)]
  if (summary.failedToolCount > 0 && summary.completedToolCount > 0) {
    parts.push(
      t(($) => $.toolStepsPartial, {
        done: summary.completedToolCount,
        failed: summary.failedToolCount,
      }),
    )
  } else if (summary.failedToolCount > 0) {
    parts.push(t(($) => $.toolStepsFailed, { count: summary.failedToolCount }))
  } else if (summary.completedToolCount > 0) {
    parts.push(t(($) => $.toolStepsDone, { count: summary.completedToolCount }))
  } else if (summary.thoughtCount > 0) {
    parts.push(t(($) => $.turnProcessThoughts, { count: summary.thoughtCount }))
  }
  if (summary.durationMs !== undefined && summary.durationMs >= 1000) {
    const totalSeconds = Math.max(1, Math.round(summary.durationMs / 1000))
    const duration =
      totalSeconds < 60
        ? t(($) => $.turnTimingSeconds, { seconds: totalSeconds })
        : t(($) => $.turnTimingMinutes, {
            minutes: Math.floor(totalSeconds / 60),
            seconds: totalSeconds % 60,
          })
    parts.push(duration)
  }
  return parts.join(' · ')
}

const AgentTurn = memo(function AgentTurn({
  block,
  taskId,
  onProgress,
}: {
  block: AgentTurnBlock
  taskId: string
  onProgress: () => void
}) {
  const { t } = useTranslation('jio')
  const [historical] = useState(!block.running)

  const renderStep = (step: TurnStep, insideCompletedProcess: boolean) => {
    if (step.kind === 'thought') {
      return (
        <JioReasoning
          key={step.id}
          reasoning={step.reasoning}
          interrupted={step.interrupted}
          settled={step.settled}
          onProgress={onProgress}
        />
      )
    }
    if (step.kind === 'narration') {
      return (
        <div
          key={step.id}
          className={styles.narration}
          data-interrupted={step.interrupted || undefined}
        >
          <JioMarkdown
            text={step.text}
            streaming={step.streaming}
            animate={step.streaming}
            compact
            tone="secondary"
            onRendered={onProgress}
          />
          {step.interrupted && <span className={styles.caption}>{t(($) => $.partialReply)}</span>}
        </div>
      )
    }
    if (step.kind === 'tools') {
      const allRecovered =
        step.tools.length > 0 && step.recoveredToolIds.length === step.tools.length
      return (
        <ChatToolGroup
          key={step.id}
          tools={step.tools}
          running={step.running}
          recoveredToolIds={step.recoveredToolIds}
          defaultOpen={insideCompletedProcess ? !allRecovered : undefined}
          onProgress={onProgress}
        />
      )
    }
    if (step.kind === 'notice') {
      const content = typeof step.entry.content === 'string' ? undefined : step.entry.content
      if (!content?.message) return null
      return (
        <p key={step.id} className={styles.caption}>
          {content.code === 'STOPPED' || content.message === '已停止本轮，已完成的修改保留'
            ? t(($) => $.turnStoppedNotice)
            : content.message}
        </p>
      )
    }
    return (
      <p key={step.id} className={styles.caption} data-tone="negative">
        {t(($) => $.chatFailed)}
      </p>
    )
  }

  const processSteps = block.wrapProcess
    ? block.steps.filter((step) => step.kind !== 'notice' && step.kind !== 'error')
    : block.steps
  const outcomeSteps = block.wrapProcess
    ? block.steps.filter((step) => step.kind === 'notice' || step.kind === 'error')
    : []

  return (
    <div className={styles.turn} data-turn="" data-entry-id={block.anchorEntryId}>
      {block.wrapProcess ? (
        <>
          <JioProcess
            key={`${block.id}:process`}
            variant="turn"
            running={false}
            expand
            historical={historical}
            icon={<TurnProcessIcon hasFailure={block.processSummary.failedToolCount > 0} />}
            title={formatProcessTitle(block.processSummary, t)}
            onProgress={onProgress}
          >
            <div className={styles.turnProcessBody}>
              {processSteps.map((step) => renderStep(step, true))}
            </div>
          </JioProcess>
          {outcomeSteps.map((step) => renderStep(step, false))}
        </>
      ) : (
        block.steps.map((step) => renderStep(step, false))
      )}
      {block.finalReply && (
        <div
          className={styles.assistantBody}
          data-interrupted={block.finalReply.interrupted || undefined}
        >
          <JioMarkdown
            text={block.finalReply.text}
            streaming={block.finalReply.streaming}
            animate={block.finalReply.streaming}
            onRendered={onProgress}
          />
          {typeof block.finalReply.entry.content !== 'string' &&
            block.finalReply.entry.content.streamState === 'INTERRUPTED' && (
              <span className={styles.caption}>{t(($) => $.partialReply)}</span>
            )}
        </div>
      )}
      {block.showWorkingPlaceholder && (
        <div className={styles.workingRow} role="status" aria-live="polite">
          <svg className={styles.workingSpinner} viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle
              cx="8"
              cy="8"
              r="5.5"
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.6"
            />
            <path
              d="M8 2.5a5.5 5.5 0 0 1 5.5 5.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className={styles.workingText}>
            {t(($) => (block.hasCompletedTools ? $.workingDrafting : $.thinking))}
          </span>
        </div>
      )}
      <ChatToolActions tools={block.navTools} />
      {block.footerEntry && block.footerText && (
        <JioMessageActions
          key={block.footerEntry.id}
          taskId={taskId}
          entry={block.footerEntry}
          text={block.footerText}
        />
      )}
    </div>
  )
})

function ChatAttachmentImage({
  taskId,
  image,
  onPreview,
}: {
  taskId: string
  image: UserImageAttachment
  onPreview: (src: string) => void
}) {
  const { t } = useTranslation('jio')
  const key = `${taskId}:${image.id}`
  const [loaded, setLoaded] = useState<{ key: string; src?: string; failed: boolean }>({
    key,
    failed: false,
  })

  useEffect(() => {
    const controller = new AbortController()
    void loadChatImageUrl(taskId, image.id, controller.signal)
      .then((url) => {
        if (!controller.signal.aborted) setLoaded({ key, src: url, failed: false })
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, failed: true })
      })
    return () => controller.abort()
  }, [image.id, key, taskId])

  const failed = loaded.key === key && loaded.failed
  const src = loaded.key === key ? loaded.src : undefined

  if (failed) {
    return <span className={styles.userImageFallback}>{t(($) => $.imageLoadFailed)}</span>
  }
  if (!src) {
    return (
      <span className={styles.userImageSkeleton} aria-hidden="true">
        <Skeleton shape="rectangle" />
      </span>
    )
  }
  return (
    <button
      type="button"
      className={styles.userImageButton}
      aria-label={t(($) => $.previewAttachedImage)}
      onClick={() => onPreview(src)}
    >
      <img src={src} alt={t(($) => $.attachedImages)} />
    </button>
  )
}

function UserMessage({
  taskId,
  entry,
  canEdit,
  disabled,
  onResubmit,
}: {
  taskId: string
  entry: Entry
  canEdit: boolean
  disabled: boolean
  onResubmit: (entry: Entry, message: string) => Promise<boolean>
}) {
  const { t } = useTranslation('jio')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [preview, setPreview] = useState<string>()
  const sending = useRef(false)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const editHost = useRef<HTMLSpanElement>(null)
  const viewerRef = useRef<HTMLDialogElement>(null)
  const restoreFocus = useRef(false)
  const inputId = useId()
  const { text, images } = readUserEntry(entry)

  useEffect(() => {
    if (preview) viewerRef.current?.showModal()
  }, [preview])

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
      {images.length > 0 && (
        <div className={styles.userImages} data-count={images.length}>
          {images.map((image) => (
            <ChatAttachmentImage
              key={image.id}
              taskId={taskId}
              image={image}
              onPreview={(src) => setPreview(src)}
            />
          ))}
        </div>
      )}
      {text && <p className={styles.user}>{text}</p>}
      {(text || canEdit) && (
        <div className={styles.userActions}>
          {text && <JioCopyButton text={text} />}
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
      )}
      {preview && (
        <ImageViewer
          ref={viewerRef}
          src={preview}
          alt={t(($) => $.attachedImages)}
          closeLabel={t(($) => $.closeImage)}
          onClose={() => setPreview(undefined)}
          contained
        />
      )}
    </div>
  )
}
