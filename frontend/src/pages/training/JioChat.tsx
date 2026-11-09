import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { PageTransitionDots } from '@/shared/ui/PageTransition'
import { useJio } from '@/shared/jio/context'
import { JioIcon } from '@/shared/jio/JioIcon'
import { AgentTrustSelect } from '@/shared/jio/AgentTrustSelect'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { getNotices, readNotice } from '@/shared/jio/chatApi'
import { requestJson, describeError } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'
import { AgentToolPanel } from './AgentToolPanel'
import { useJioTask } from './useJioTask'
import { mutation, taskPath, type Entry, type Slice, type AgentTool } from './jioApi'
import { JioComposer } from './JioComposer'
import { JioReply } from './JioReply'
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
  const jio = useJio()
  const toast = useToast()
  const data = useJioTask(id, active, true)
  const { task, run } = data
  const [message, setMessage] = useState(() => jio.getDraft(id))
  const [older, setOlder] = useState<Entry[]>([])
  const [olderPage, setOlderPage] = useState(0)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [hasNew, setHasNew] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const anchor = useRef<{ height: number; top: number }>(undefined)
  const sending = useRef(false)
  const olderLock = useRef(false)
  const controller = useRef<AbortController>(undefined)
  const previous = useRef('')
  const followReply = useCallback(() => {
    const node = scroller.current
    if (!node) return
    if (pinned.current) node.scrollTop = node.scrollHeight
    else setHasNew(true)
  }, [])
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    return () => abort.abort()
  }, [id])
  const title = data.task?.title
  useEffect(() => {
    onTitle(title)
  }, [title, onTitle])
  const entries = [
    ...new Map([...older, ...data.entries].map((entry) => [entry.id, entry])).values(),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
  const latestFailures = new Map(
    entries
      .filter((entry) => entry.kind === 'ERROR' && entry.operationId)
      .map((entry) => [entry.operationId, entry.id]),
  )
  const latest = data.entries[0]
  const signature = (latest?.id ?? '') + JSON.stringify(latest?.content) + task?.version
  useLayoutEffect(() => {
    const node = scroller.current
    if (!node) return
    if (anchor.current) {
      node.scrollTop = anchor.current.top + node.scrollHeight - anchor.current.height
      anchor.current = undefined
    } else if (pinned.current) node.scrollTop = node.scrollHeight
    else if (previous.current && previous.current !== signature) setHasNew(true)
    previous.current = signature
  }, [signature, older])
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
  async function send(event: FormEvent, tools: AgentTool[], ready: boolean) {
    event.preventDefault()
    if (
      !task ||
      !ready ||
      sending.current ||
      task.processing ||
      data.busy ||
      data.blocked ||
      !message.trim()
    )
      return
    sending.current = true
    const waiting = tools.find((tool) => tool.state === 'WAITING')
    const input = {
      ...mutation(task.version),
      message: message.trim(),
      ...(waiting
        ? { pendingConfirmation: { toolCallId: waiting.id, previewVersion: waiting.revision } }
        : {}),
    }
    registerAgentOrigin(input.operationId)
    try {
      if (await run('turns', 'POST', input)) {
        setMessage('')
        jio.saveDraft(id, '')
        pinned.current = true
        setHasNew(false)
      }
    } finally {
      sending.current = false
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
              >
                {task.workoutId ? t(($) => $.currentWorkout) : t(($) => $.currentPlan)} ↗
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
            <ol className={styles.timeline}>
              {entries
                .filter(
                  (entry) =>
                    entry.kind !== 'ERROR' ||
                    !entry.operationId ||
                    latestFailures.get(entry.operationId) === entry.id,
                )
                .map((entry) => (
                  <li key={entry.id} data-kind={entry.kind}>
                    {entry.kind === 'USER' ? (
                      <p className={styles.user}>
                        {typeof entry.content === 'string' ? entry.content : ''}
                      </p>
                    ) : entry.kind === 'ASSISTANT' && typeof entry.content !== 'string' ? (
                      <>
                        {entry.content.rationale && (
                          <JioReply
                            text={entry.content.rationale}
                            streaming={entry.content.streamState === 'STREAMING' && task.processing}
                            active={active}
                            interrupted={
                              entry.content.streamState === 'INTERRUPTED' ||
                              task.displayState === 'STOPPED'
                            }
                            onProgress={followReply}
                          />
                        )}
                        {entry.content.streamState === 'INTERRUPTED' && (
                          <span className={styles.caption}>{t(($) => $.partialReply)}</span>
                        )}
                        {renderTools(entry.id)}
                      </>
                    ) : entry.kind === 'TOOL' &&
                      typeof entry.content !== 'string' &&
                      entry.content.message ? (
                      <p className={styles.caption}>{entry.content.message}</p>
                    ) : entry.kind === 'ERROR' ? (
                      <p className={styles.caption} data-tone="negative">
                        {t(($) => $.chatFailed)}
                      </p>
                    ) : null}
                  </li>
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
                {t(($) => $.currentPlan)} ↗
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
                  if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
                  setHasNew(false)
                }}
              >
                {t(($) => $.newMessages)}
              </Button>
            )}
            {task.status === 'OPEN' && (
              <div className={styles.composerHost}>
                <JioComposer
                  id={'jio-message-' + id}
                  value={message}
                  disabled={data.busy || !!data.blocked}
                  canSend={!data.busy && !data.blocked && toolsReady && !!message.trim()}
                  onChange={(value) => {
                    setMessage(value)
                    jio.saveDraft(id, value)
                  }}
                  onSubmit={(event) => {
                    void send(event, tools, toolsReady)
                  }}
                  stopping={
                    task.processing
                      ? {
                          disabled: data.busy || !!data.blocked,
                          onStop: () => {
                            void run('stop', 'POST', mutation(task.version))
                          },
                        }
                      : undefined
                  }
                  options={
                    <AgentTrustSelect
                      pill
                      value={task.trustLevel ?? 'CONFIRM'}
                      disabled={data.busy}
                      onChange={(trustLevel) => {
                        void run('permission', 'PUT', { ...mutation(task.version), trustLevel })
                      }}
                    />
                  }
                />
              </div>
            )}
          </div>
        </div>
      )}
    </AgentToolPanel>
  )
}
