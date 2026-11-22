import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { type FormEvent, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Button } from '@/shared/ui/Button'
import { FloatingField } from '@/shared/ui/FloatingField'
import type { JioContextRef } from '@/shared/jio/context'
import { useJio } from '@/shared/jio/context'
import { useToast } from '@/shared/ui/toast/toastContext'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import { usePageExitWarning } from './usePageExitWarning'
import { type JioTask, mutation, taskPath, taskWrite } from './jioApi'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { JioComposer } from './JioComposer'
import type { AgentTrust } from '@/shared/jio/AgentTrustSelect'
import { JioTrustMenu } from './JioTrustMenu'
import styles from './Jio.module.css'

export function JioStart({
  context,
  parentTaskId,
  onCreated,
  initialMessage = '',
  autoSend = false,
  compact = false,
  active = true,
}: {
  context: JioContextRef
  compact?: boolean
  active?: boolean
  parentTaskId?: string
  onCreated: (id: string) => void
  initialMessage?: string
  autoSend?: boolean
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const jio = useJio()
  const { setActivity } = jio
  const [message, setMessage] = useState(
    () => initialMessage || (compact ? jio.getDraft('new') : ''),
  )
  const [busy, setBusy] = useState(false)
  const [trust, setTrust] = useState<AgentTrust>('CONFIRM')
  const [trustReady, setTrustReady] = useState(!compact)
  const trustWrite = useRef<{ operationId: string; version: number; trustLevel: AgentTrust }>(
    undefined,
  )
  const pending = useRef<ReturnType<typeof mutation>>(undefined)
  const lock = useRef(false)
  const created = useRef<JioTask>(undefined)
  const turn = useRef<{ operationId: string; version: number; message: string }>(undefined)
  const [uncertain, setUncertain] = useState(false)
  const [recoverId, setRecoverId] = useState<string>()
  const controller = useRef<AbortController>(undefined)
  usePageExitWarning(
    !compact && !!message.trim() && !busy,
    t(($) => $.unsynced),
  )
  useEffect(() => {
    if (!compact) return
    setActivity(active && busy ? 'thinking' : 'idle')
    return () => setActivity('idle')
  }, [active, busy, compact, setActivity])
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    if (compact)
      void requestJson<{ trustLevel: AgentTrust }>('/api/v1/ai/agent-preferences', {
        signal: abort.signal,
      })
        .then((next) => {
          if (!abort.signal.aborted) {
            setTrust(next.trustLevel)
            setTrustReady(true)
          }
        })
        .catch((failure: unknown) => {
          if (!abort.signal.aborted)
            toast.showError({ id: 'jio-default-trust', error: describeError(failure) })
        })
    return () => abort.abort()
  }, [compact, toast])

  function send() {
    if (lock.current || !trustReady || !message.trim() || uncertain || !controller.current) return
    const signal = controller.current.signal
    lock.current = true
    setBusy(true)
    void (async () => {
      pending.current ??= mutation()
      let task =
        created.current ??
        (await taskWrite<JioTask>(
          taskPath(),
          'POST',
          {
            ...pending.current,
            type: 'AGENT',
            ...context,
            parentTaskId,
          },
          signal,
        ))
      created.current = task
      setRecoverId(task.id)
      if (compact && task.trustLevel !== trust) {
        trustWrite.current ??= { ...mutation(task.version), trustLevel: trust }
        task = await taskWrite<JioTask>(
          taskPath(task.id, 'permission'),
          'PUT',
          trustWrite.current,
          signal,
        )
        created.current = task
        trustWrite.current = undefined
      }
      turn.current ??= { ...mutation(task.version), message: message.trim() }
      registerAgentOrigin(turn.current.operationId)
      await taskWrite<JioTask>(taskPath(task.id, 'turns'), 'POST', turn.current, signal)
      if (!signal.aborted) {
        setMessage('')
        if (compact) jio.saveDraft('new', '')
        onCreated(task.id)
      }
    })()
      .catch((failure: unknown) => {
        if (signal.aborted) return
        const known = failure instanceof ApiError && failure.status < 500
        setUncertain(!known)
        if (known) {
          turn.current = undefined
          trustWrite.current = undefined
        }
        toast.showError({ id: 'jio-create', error: describeError(failure) })
      })
      .finally(() => {
        lock.current = false
        if (!signal.aborted) setBusy(false)
      })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    send()
  }

  const autoSent = useRef(false)
  const autoSendInitial = useEffectEvent(() => send())
  useEffect(() => {
    if (!autoSend || autoSent.current || !trustReady || !message.trim() || busy || uncertain) return
    autoSent.current = true
    autoSendInitial()
  }, [autoSend, trustReady, message, busy, uncertain])

  if (compact)
    return (
      <section className={styles.panelStart}>
        <div className={styles.panelIntro}>
          {(context.workoutId || context.planId) && (
            <p className={styles.eyebrow}>
              {context.workoutId ? t(($) => $.contextWorkout) : t(($) => $.contextPlan)}
            </p>
          )}
          <h3>{context.workoutId ? t(($) => $.adjust) : t(($) => $.empty)}</h3>
          <p className={styles.panelDescription}>{t(($) => $.emptyDescription)}</p>
        </div>
        <div className={styles.startDock}>
          <JioComposer
            id="jio-message-new"
            value={message}
            disabled={busy || uncertain}
            busy={busy}
            canSend={!!message.trim() && !uncertain && trustReady}
            onChange={(value) => {
              setMessage(value)
              jio.saveDraft('new', value)
            }}
            onSubmit={submit}
            options={
              <JioTrustMenu
                value={trust}
                disabled={busy || uncertain || !trustReady}
                onChange={setTrust}
              />
            }
          />
          <p className={styles.panelHint}>{t(($) => $.composerHint)}</p>
          {uncertain && <p role="status">{t(($) => $.uncertain)}</p>}
          {uncertain && (
            <Button variant="secondary" onClick={() => setUncertain(false)}>
              {t(($) => $.continueSubmission)}
            </Button>
          )}
          {recoverId && uncertain && (
            <Link to={'/ai/tasks/' + recoverId} onClick={() => onCreated(recoverId)}>
              {t(($) => $.openTask)} <ArrowIcon direction="up-right" />
            </Link>
          )}
        </div>
      </section>
    )
  return (
    <section className={styles.start}>
      <p className={styles.eyebrow}>
        {context.workoutId
          ? t(($) => $.contextWorkout)
          : context.planId
            ? t(($) => $.contextPlan)
            : t(($) => $.contextNone)}
      </p>
      <h2>{context.workoutId ? t(($) => $.adjust) : t(($) => $.empty)}</h2>
      <p>{t(($) => $.emptyDescription)}</p>
      <form onSubmit={submit}>
        <FloatingField label={t(($) => $.message)}>
          <textarea
            required
            maxLength={4000}
            value={message}
            disabled={busy || uncertain}
            placeholder={t(($) => $.placeholder)}
            onChange={(event) => setMessage(event.target.value)}
          />
        </FloatingField>
        <LoadingButton
          busy={busy}
          busyLabel={t(($) => $.sending)}
          disabled={!message.trim() || uncertain || !trustReady}
        >
          {t(($) => $.start)}
        </LoadingButton>
      </form>
      {uncertain && <p role="status">{t(($) => $.uncertain)}</p>}
      {uncertain && (
        <Button variant="secondary" onClick={() => setUncertain(false)}>
          {t(($) => $.continueSubmission)}
        </Button>
      )}
      {recoverId && uncertain && (
        <Link to={'/ai/tasks/' + recoverId} onClick={() => onCreated(recoverId)}>
          {t(($) => $.openTask)} <ArrowIcon direction="up-right" />
        </Link>
      )}
      <p className={styles.privacy}>{t(($) => $.privacy)}</p>
      <Link to="/account#ai">{t(($) => $.name)}</Link>
    </section>
  )
}
