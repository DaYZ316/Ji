import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Button } from '@/shared/ui/Button'
import { FloatingField } from '@/shared/ui/FloatingField'
import type { JioContextRef } from '@/shared/jio/context'
import { useToast } from '@/shared/ui/toast/toastContext'
import { ApiError, describeError } from '@/shared/api/client'
import { usePageExitWarning } from './usePageExitWarning'
import { taskPath, taskWrite, mutation, type JioTask } from './jioApi'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { submitOnEnter } from './submitOnEnter'
import styles from './Jio.module.css'

export function JioStart({
  context,
  parentTaskId,
  onCreated,
  initialMessage = '',
  compact = false,
}: {
  context: JioContextRef
  compact?: boolean
  parentTaskId?: string
  onCreated: (id: string) => void
  initialMessage?: string
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const [message, setMessage] = useState(initialMessage)
  const [busy, setBusy] = useState(false)
  const pending = useRef<ReturnType<typeof mutation>>(undefined)
  const lock = useRef(false)
  const created = useRef<JioTask>(undefined)
  const turn = useRef<{ operationId: string; version: number; message: string }>(undefined)
  const [uncertain, setUncertain] = useState(false)
  const [recoverId, setRecoverId] = useState<string>()
  const controller = useRef<AbortController>(undefined)
  usePageExitWarning(
    !!message.trim() && !busy,
    t(($) => $.unsynced),
  )
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    return () => abort.abort()
  }, [])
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
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (lock.current || !message.trim() || uncertain || !controller.current) return
          const signal = controller.current.signal
          lock.current = true
          setBusy(true)
          void (async () => {
            pending.current ??= mutation()
            const task =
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
            turn.current ??= { ...mutation(task.version), message: message.trim() }
            registerAgentOrigin(turn.current.operationId)
            await taskWrite<JioTask>(taskPath(task.id, 'turns'), 'POST', turn.current, signal)
            if (!signal.aborted) {
              setMessage('')
              onCreated(task.id)
            }
          })()
            .catch((failure: unknown) => {
              if (signal.aborted) return
              const known = failure instanceof ApiError && failure.status < 500
              setUncertain(!known)
              if (known) turn.current = undefined
              toast.showError({ id: 'jio-create', error: describeError(failure) })
            })
            .finally(() => {
              lock.current = false
              if (!signal.aborted) setBusy(false)
            })
        }}
      >
        <FloatingField label={t(($) => $.message)}>
          <textarea
            required
            maxLength={4000}
            value={message}
            disabled={busy || uncertain}
            placeholder={t(($) => $.placeholder)}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={compact ? submitOnEnter : undefined}
          />
        </FloatingField>
        <LoadingButton
          className={styles.sendButton}
          busy={busy}
          busyLabel={t(($) => $.sending)}
          disabled={!message.trim() || uncertain}
        >
          {t(($) => $.start)}
        </LoadingButton>
      </form>
      {uncertain && <p role="status">{t(($) => $.uncertain)}</p>}
      {uncertain && (
        <Button onClick={() => setUncertain(false)}>{t(($) => $.continueSubmission)}</Button>
      )}
      {recoverId && uncertain && (
        <Link to={'/ai/tasks/' + recoverId} onClick={() => onCreated(recoverId)}>
          {t(($) => $.openTask)} ↗
        </Link>
      )}
      <p className={styles.privacy}>{t(($) => $.privacy)}</p>
      <Link to="/account#ai">{t(($) => $.name)} · AI</Link>
    </section>
  )
}
