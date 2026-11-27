import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { Checkbox } from '@/shared/ui/Checkbox'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useJio } from '@/shared/jio/context'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { PlanEditor } from './PlanEditor'
import { planningDraft } from './planningApi'
import { usePageExitWarning } from './usePageExitWarning'
import { useJioTask } from './useJioTask'
import { JioArtifact } from './JioArtifact'
import { JioReply } from './JioReply'
import { JioReasoning } from './JioReasoning'
import { JioAdjustmentEditor } from './JioAdjustmentEditor'
import { AgentTrustSelect } from '@/shared/jio/AgentTrustSelect'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { AgentToolPanel } from './AgentToolPanel'
import {
  type AdjustmentPreview,
  type AgentTool,
  type Artifact,
  type Entry,
  type JioTask as Task,
  mutation,
  type Slice,
  taskPath,
} from './jioApi'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { submitOnEnter } from './submitOnEnter'
import styles from './Jio.module.css'

export function JioTask({
  id,
  compact = false,
  active = true,
}: {
  id: string
  compact?: boolean
  active?: boolean
}) {
  const { t } = useTranslation('jio')
  const data = useJioTask(id, active)
  const { task, run } = data
  const jio = useJio()
  const toast = useToast()
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const [working, setWorking] = useState(false)
  const [editorRevision, setEditorRevision] = useState(0)
  const [deleteMemories, setDeleteMemories] = useState(false)
  const draft = useRef<Task['draft']>(null)
  const pipeline = useRef(false)
  const wasProcessing = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const reveal = useReveal<HTMLDivElement>()
  const setRoot = useCallback(
    (node: HTMLDivElement | null) => {
      root.current = node
      reveal(node)
    },
    [reveal],
  )
  const pinned = useRef(true)
  const scrollFrame = useRef<number>(undefined)
  const followReply = useCallback(() => {
    if (!compact || scrollFrame.current !== undefined) return
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = undefined
      const scroller = root.current?.parentElement
      if (scroller && pinned.current) scroller.scrollTop = scroller.scrollHeight
    })
  }, [compact])
  useEffect(() => {
    const scroller = compact ? root.current?.parentElement : undefined
    const onScroll = () => {
      if (scroller)
        pinned.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 72
    }
    scroller?.addEventListener('scroll', onScroll)
    return () => {
      scroller?.removeEventListener('scroll', onScroll)
      if (scrollFrame.current !== undefined) cancelAnimationFrame(scrollFrame.current)
      scrollFrame.current = undefined
    }
  }, [compact, data.loaded])
  const busy = data.busy || working || !!task?.processing
  usePageExitWarning(
    dirty || !!message.trim() || Object.values(answers).some(Boolean),
    t(($) => $.unsynced),
  )
  useEffect(() => {
    if (task?.processing) wasProcessing.current = true
    else if (wasProcessing.current) {
      wasProcessing.current = false
      draft.current = null
      setEditorRevision((old) => old + 1)
    }
  }, [task?.processing])
  const latestEntry = data.entries[0]?.id
  useEffect(() => {
    followReply()
  }, [latestEntry, task?.processing, followReply])
  useEffect(() => {
    if (!dirty || !task || busy || data.blocked || !draft.current || compact) return
    const timer = setTimeout(() => {
      const value = draft.current
      void run('draft', 'PUT', {
        ...mutation(task.version),
        ...(task.type === 'TRAINING_PLAN' ? { plan: value } : { adjustment: value }),
      }).then((next) => {
        if (next && draft.current === value) setDirty(false)
      })
    }, 600)
    return () => clearTimeout(timer)
  }, [dirty, task, busy, data.blocked, run, compact])

  async function flush(): Promise<Task | undefined> {
    if (!task) return undefined
    if (!dirty || !draft.current) return task
    const value = draft.current
    const next = await run('draft', 'PUT', {
      ...mutation(task.version),
      ...(task.type === 'TRAINING_PLAN' ? { plan: value } : { adjustment: value }),
    })
    if (next && draft.current === value) setDirty(false)
    return next
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    if (pipeline.current || !task) return
    const selected = task.questions
      .filter((q) => answers[q.id])
      .map((q) => q.text + '\n' + answers[q.id])
      .join('\n\n')
    const text = [selected, message.trim()].filter(Boolean).join('\n\n')
    if (!text || text.length > 4000) return
    pipeline.current = true
    setWorking(true)
    try {
      const row = await flush()
      const waiting =
        row?.agent && row.displayState === 'WAITING'
          ? (await requestJson<AgentTool[]>(taskPath(id, 'tools'))).find(
              (tool) => tool.state === 'WAITING',
            )
          : undefined
      const input = row
        ? {
            ...mutation(row.version),
            message: text,
            ...(waiting
              ? {
                  pendingConfirmation: { toolCallId: waiting.id, previewVersion: waiting.revision },
                }
              : {}),
          }
        : undefined
      if (input) registerAgentOrigin(input.operationId)
      if (input && (await run('turns', 'POST', input))) {
        setMessage('')
        setAnswers({})
      }
    } catch (failure) {
      toast.showError({ id: 'jio-send', error: describeError(failure) })
    } finally {
      pipeline.current = false
      setWorking(false)
    }
  }

  async function apply() {
    if (pipeline.current) return
    pipeline.current = true
    setWorking(true)
    try {
      const row = await flush()
      if (!row) return
      const next = await run('apply', 'POST', {
        ...mutation(row.version),
        artifactRevisionId: row.artifactRevisionId,
      })
      if (next) {
        toast.show({ tone: 'success', title: t(($) => $.appliedToast) })
        if (next.workoutId)
          window.dispatchEvent(new CustomEvent('ji:workout-updated', { detail: next.workoutId }))
      }
    } finally {
      pipeline.current = false
      setWorking(false)
    }
  }

  function changed(value: Task['draft']) {
    draft.current = value
    setDirty(JSON.stringify(value) !== JSON.stringify(task?.draft))
  }

  if (!task) return !data.loaded ? <LoadingState label={t(($) => $.loading)} /> : null
  const locked = busy || !!data.blocked || task.status !== 'OPEN'
  const trust = task.status === 'OPEN' && (
    <AgentTrustSelect
      value={task.trustLevel ?? 'CONFIRM'}
      disabled={data.busy || working}
      onChange={(trustLevel) => {
        void run('permission', 'PUT', { ...mutation(task.version), trustLevel })
      }}
    />
  )
  return (
    <div ref={setRoot} className={styles.task}>
      <header className={styles.taskHeading}>
        <p className={styles.eyebrow} role="status">
          {t(($) => $.states[task.displayState])}
        </p>
        <h2>{task.title}</h2>
        <div className={styles.context}>
          {task.workoutId ? (
            <Link to={'/training/workouts/' + task.workoutId} onClick={jio.close}>
              {t(($) => $.currentWorkout)}
            </Link>
          ) : task.planId ? (
            <Link to={'/training/plans/' + task.planId} onClick={jio.close}>
              {t(($) => $.currentPlan)}
            </Link>
          ) : (
            <span>{t(($) => $.contextNone)}</span>
          )}
        </div>
      </header>
      {!compact && trust}
      {task.agent && (
        <AgentToolPanel
          task={task}
          active={active}
          disabled={data.busy || working || !!data.blocked}
          run={run}
        />
      )}
      <ol className={styles.timeline}>
        {[...data.entries].reverse().map((entry, index, ordered) => (
          <li key={entry.id} data-kind={entry.kind}>
            <EntryBody
              entry={entry}
              taskId={id}
              entries={data.entries}
              stopped={task.displayState === 'STOPPED'}
              settled={!task.processing || index < ordered.length - 1}
              onProgress={followReply}
              disabled={busy || !!data.blocked}
              onDecision={(proposalId, accept) => {
                void run('memory-decisions', 'POST', {
                  ...mutation(task.version),
                  entryId: entry.id,
                  proposalId,
                  accept,
                })
              }}
            />
          </li>
        ))}
      </ol>
      {data.pages > 1 && (
        <div className={styles.actions}>
          <Button
            variant="secondary"
            size="sm"
            disabled={data.page + 1 >= data.pages || busy}
            onClick={() => data.setPage(data.page + 1)}
          >
            {t(($) => $.older)}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={data.page === 0 || busy}
            onClick={() => data.setPage(data.page - 1)}
          >
            {t(($) => $.newer)}
          </Button>
        </div>
      )}
      {task.status === 'OPEN' && (
        <form
          className={styles.composer}
          onSubmit={(event) => {
            void send(event)
          }}
        >
          {!task.agent &&
            task.questions.map((question) => (
              <fieldset key={question.id} disabled={locked} className={styles.question}>
                <legend>{question.text}</legend>
                <div className={styles.actions}>
                  {question.options.map((option) => (
                    <Button
                      key={option}
                      variant={answers[question.id] === option ? 'accent' : 'secondary'}
                      width="auto"
                      aria-pressed={answers[question.id] === option}
                      onClick={() =>
                        setAnswers((old) => ({
                          ...old,
                          [question.id]: old[question.id] === option ? '' : option,
                        }))
                      }
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              </fieldset>
            ))}
          <FloatingField label={t(($) => $.message)}>
            <textarea
              maxLength={4000}
              value={message}
              disabled={locked}
              placeholder={t(($) => $.placeholder)}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={compact ? submitOnEnter : undefined}
            />
          </FloatingField>
          <div className={styles.actions}>
            {compact && <div className={styles.trust}>{trust}</div>}
            <LoadingButton
              busy={busy}
              busyLabel={task.processing ? t(($) => $.thinking) : t(($) => $.sending)}
              disabled={locked || (!message.trim() && !Object.values(answers).some(Boolean))}
            >
              {t(($) => $.send)}
            </LoadingButton>
            {dirty && <span role="status">{t(($) => $.unsynced)}</span>}
          </div>
        </form>
      )}
      {data.blocked && (
        <div className={styles.notice}>
          <p>{t(($) => $[data.blocked === 'conflict' ? 'conflict' : 'uncertain'])}</p>
          <Button
            size="sm"
            onClick={() => {
              void data.reconcile().then((result) => {
                if (!result) return
                if (result.turnAccepted) {
                  setMessage('')
                  setAnswers({})
                }
                if (JSON.stringify(draft.current) === JSON.stringify(result.task?.draft))
                  setDirty(false)
              })
            }}
          >
            {t(($) => $.refresh)}
          </Button>
          {dirty && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void data.reconcile().then((result) => {
                  if (result) {
                    draft.current = null
                    setDirty(false)
                    setEditorRevision((old) => old + 1)
                  }
                })
              }}
            >
              {t(($) => $.useSynced)}
            </Button>
          )}
        </div>
      )}
      {task.preview && (
        <section className={styles.result}>
          <h2>{t(($) => $.draft)}</h2>
          {task.rationale && <p>{task.rationale}</p>}
          {!compact &&
          task.type === 'TRAINING_PLAN' &&
          !('before' in task.preview) &&
          task.status === 'OPEN' ? (
            <PlanEditor
              key={id + ':' + editorRevision}
              initial={{ ...task.preview, id: '', version: 0 }}
              planning={{
                onChange: (value) => changed(planningDraft(value)),
                onSave: () => {
                  void apply()
                },
                disabled: locked || !task.canApply,
                canSave: task.canApply && !data.blocked,
              }}
            />
          ) : (
            <JioArtifact value={task.preview} compact={compact} />
          )}
          {!compact &&
            task.type === 'WORKOUT_ADJUSTMENT' &&
            task.status === 'OPEN' &&
            task.draft &&
            'workoutVersion' in task.draft && (
              <JioAdjustmentEditor
                key={id + ':' + editorRevision}
                initial={task.draft}
                preview={task.preview as AdjustmentPreview}
                disabled={locked || !task.canApply}
                onChange={changed}
              />
            )}
          {task.canApply && (compact || task.type === 'WORKOUT_ADJUSTMENT') && (
            <LoadingButton
              type="button"
              busy={busy}
              busyLabel={t(($) => $.applying)}
              disabled={locked}
              onClick={() => {
                void apply()
              }}
            >
              {t(($) => (task.type === 'TRAINING_PLAN' ? $.savePlan : $.apply))}
            </LoadingButton>
          )}
          {task.savedPlanId && (
            <Link to={'/training/plans/' + task.savedPlanId} onClick={jio.close}>
              {t(($) => $.currentPlan)} <ArrowIcon direction="up-right" />
            </Link>
          )}
        </section>
      )}
      {!task.agent &&
        task.type === 'WORKOUT_ADJUSTMENT' &&
        task.status === 'OPEN' &&
        !data.blocked && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              draft.current = null
              setDirty(false)
              void run('turns', 'POST', {
                ...mutation(task.version),
                message: t(($) => $.repreviewMessage),
              })
            }}
          >
            {t(($) => $.repreview)}
          </Button>
        )}
      {compact ? (
        <Link className={styles.detailLink} to={'/ai/tasks/' + id} onClick={jio.close}>
          {t(($) => $.openTask)} <ArrowIcon direction="up-right" />
        </Link>
      ) : (
        <ArtifactHistory id={id} version={task.version} />
      )}
      <div className={styles.actions}>
        {task.status === 'OPEN' && (
          <Button
            variant="danger-soft"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t(($) => $.cancelConfirm)))
                void run('cancel', 'POST', mutation(task.version))
            }}
          >
            {t(($) => $.cancel)}
          </Button>
        )}
        {task.status !== 'OPEN' && (
          <Link
            to={
              '/ai?parentTaskId=' +
              task.id +
              (task.savedPlanId ? '&planId=' + task.savedPlanId : '')
            }
            onClick={jio.close}
          >
            {t(($) => $.derive)} <ArrowIcon direction="up-right" />
          </Link>
        )}
        <details>
          <summary>{t(($) => $.delete)}</summary>
          <Checkbox
            className={styles.check}
            checked={deleteMemories}
            onChange={(event) => setDeleteMemories(event.target.checked)}
          >
            {t(($) => $.deleteMemories)}
          </Checkbox>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              if (!window.confirm(t(($) => $.deleteConfirm))) return
              void run('', 'DELETE', { ...mutation(task.version), deleteMemories }).then((next) => {
                if (next) {
                  jio.newTask({})
                  jio.close()
                  void navigate('/ai')
                }
              })
            }}
          >
            {t(($) => $.delete)}
          </Button>
        </details>
      </div>
      {task.status !== 'OPEN' && <p className={styles.muted}>{t(($) => $.retained)}</p>}
    </div>
  )
}

function EntryBody({
  entry,
  taskId,
  entries,
  stopped,
  settled = false,
  onProgress,
  disabled,
  onDecision,
}: {
  entry: Entry
  taskId: string
  entries: Entry[]
  stopped: boolean
  settled?: boolean
  onProgress: () => void
  disabled: boolean
  onDecision: (id: string, accept: boolean) => void
}) {
  const { t } = useTranslation('jio')
  if (entry.kind === 'USER')
    return (
      <>
        <span className={styles.speaker}>{t(($) => $.you)}</span>
        <p>{typeof entry.content === 'string' ? entry.content : ''}</p>
      </>
    )
  if (entry.kind === 'ASSISTANT' && typeof entry.content !== 'string')
    return (
      <>
        <span className={styles.speaker}>{t(($) => $.assistant)}</span>
        <JioReasoning
          taskId={taskId}
          entryId={entry.id}
          reasoning={entry.content.reasoning}
          interrupted={entry.content.streamState === 'INTERRUPTED' || stopped}
          settled={
            settled ||
            entry.content.streamState !== 'STREAMING' ||
            !!entry.content.rationale?.length
          }
          onProgress={onProgress}
        />
        <JioReply
          taskId={taskId}
          entry={entry}
          text={entry.content.rationale ?? ''}
          interrupted={entry.content.streamState === 'INTERRUPTED' || stopped}
        />
        {entry.content.questions?.map((question) => (
          <p key={question.id}>{question.text}</p>
        ))}
        {entry.content.memories?.map((offer) => {
          const decision = entries.find(
            (e) =>
              e.kind === 'MEMORY' &&
              typeof e.content !== 'string' &&
              e.content.entryId === entry.id &&
              e.content.proposalId === offer.id,
          )
          return (
            <section key={offer.id} className={styles.memoryOffer}>
              <h3>{t(($) => $.memoryOffer)}</h3>
              <p>{offer.value}</p>
              <blockquote>{offer.evidence}</blockquote>
              {offer.previousValue && <p>{t(($) => $.previous, { value: offer.previousValue })}</p>}
              {decision || offer.decision !== undefined ? (
                <p>
                  {offer.decision === true ||
                  (decision && typeof decision.content !== 'string' && decision.content.accepted)
                    ? t(($) => $.memorySaved)
                    : t(($) => $.memoryRejected)}
                </p>
              ) : (
                <div className={styles.actions}>
                  <Button disabled={disabled} onClick={() => onDecision(offer.id, true)}>
                    {t(($) => $.remember)}
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={disabled}
                    onClick={() => onDecision(offer.id, false)}
                  >
                    {t(($) => $.reject)}
                  </Button>
                </div>
              )}
            </section>
          )
        })}
      </>
    )
  if (entry.kind === 'MEMORY') return null
  if (entry.kind === 'TOOL')
    return typeof entry.content !== 'string' && entry.content.message ? (
      <p>
        {entry.content.code === 'STOPPED' ||
        entry.content.message === '已停止本轮，已完成的修改保留'
          ? t(($) => $.turnStoppedNotice)
          : entry.content.message}
      </p>
    ) : null
  return (
    <p className={styles.muted}>
      {t(
        ($) =>
          $[
            entry.kind === 'EDIT'
              ? 'edited'
              : entry.kind === 'APPLY'
                ? 'applied'
                : entry.kind === 'CANCEL'
                  ? 'cancelled'
                  : 'failed'
          ],
      )}
    </p>
  )
}

function ArtifactHistory({ id, version }: { id: string; version: number }) {
  const { t } = useTranslation('jio')
  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<Slice<Artifact>>()
  const [error, setError] = useState<ErrorDescription>()
  useErrorNotification('jio-artifacts-' + id, error)
  useEffect(() => {
    const abort = new AbortController()
    void requestJson<Slice<Artifact>>(taskPath(id, 'artifacts') + '?page=' + page, {
      signal: abort.signal,
    })
      .then((next) => {
        if (!abort.signal.aborted) setHistory(next)
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) setError(describeError(failure))
      })
    return () => abort.abort()
  }, [id, version, page])
  return (
    <section className={styles.history}>
      <h2>{t(($) => $.versions)}</h2>
      {history?.items.map((artifact, index) => (
        <details key={artifact.id}>
          <summary>
            {t(($) => $.revision, { number: artifact.revision })} ·{' '}
            {t(
              ($) =>
                $[
                  artifact.source === 'MODEL'
                    ? 'modelVersion'
                    : artifact.source === 'USER'
                      ? 'userVersion'
                      : 'migratedVersion'
                ],
            )}
          </summary>
          {history.items[index + 1] &&
          !('before' in artifact.payload) &&
          !('before' in history.items[index + 1].payload) ? (
            <div className={styles.comparison}>
              <section>
                <h3>{t(($) => $.before)}</h3>
                <JioArtifact value={history.items[index + 1].payload} />
              </section>
              <section>
                <h3>{t(($) => $.after)}</h3>
                <JioArtifact value={artifact.payload} />
              </section>
            </div>
          ) : (
            <JioArtifact value={artifact.payload} />
          )}
        </details>
      ))}
      {history && history.totalPages > 1 && (
        <div className={styles.actions}>
          <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
            {t(($) => $.previousPage)}
          </Button>
          <Button disabled={page + 1 >= history.totalPages} onClick={() => setPage(page + 1)}>
            {t(($) => $.nextPage)}
          </Button>
        </div>
      )}
    </section>
  )
}
