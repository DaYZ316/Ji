import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import {
  type FormEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { FloatingField } from '@/shared/ui/FloatingField'
import { announceAiPlanRefresh } from '@/shared/account/aiPlan'
import { announceAiChannelsRefresh } from '@/shared/jio/aiChannels'
import type { JioContextRef } from '@/shared/jio/context'
import { useJio } from '@/shared/jio/context'
import { useToast } from '@/shared/ui/toast/toastContext'
import { ApiError, describeError } from '@/shared/api/client'
import { showAiPlanEntry } from './aiPlanEntry'
import { usePageExitWarning } from './usePageExitWarning'
import { type JioTask, mutation, taskPath, taskWrite } from './jioApi'
import { type ComposerImage, JioComposer } from './JioComposer'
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
  const [images, setImages] = useState<ComposerImage[]>([])
  const [busy, setBusy] = useState(false)
  const pending = useRef<ReturnType<typeof mutation>>(undefined)
  const lock = useRef(false)
  const created = useRef<JioTask>(undefined)
  const turn = useRef<{
    operationId: string
    version: number
    message: string
    images?: string[]
    timeZone?: string
  }>(undefined)
  const hasContent = !!message.trim() || images.length > 0
  const addImages = useCallback((added: readonly ComposerImage[]) => {
    setImages((current) => [...current, ...added].slice(0, 4))
  }, [])
  const removeImage = useCallback((imageId: string) => {
    setImages((current) => current.filter((item) => item.id !== imageId))
  }, [])
  const clearImages = useCallback(() => {
    setImages([])
  }, [])
  const [uncertain, setUncertain] = useState(false)
  const [recoverId, setRecoverId] = useState<string>()
  const controller = useRef<AbortController>(undefined)
  usePageExitWarning(
    !compact && hasContent && !busy,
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
    return () => abort.abort()
  }, [])

  function send() {
    if (lock.current || !hasContent || uncertain || !controller.current) return
    const signal = controller.current.signal
    const dataUrls = images.map((item) => item.dataUrl)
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
            workoutId: context.workoutId,
            planId: context.planId,
            parentTaskId,
          },
          signal,
        ))
      created.current = task
      setRecoverId(task.id)
      turn.current ??= {
        ...mutation(task.version),
        message: message.trim(),
        ...(dataUrls.length > 0 ? { images: dataUrls } : {}),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }
      await taskWrite<JioTask>(taskPath(task.id, 'turns'), 'POST', turn.current, signal)
      if (!signal.aborted) {
        setMessage('')
        setImages([])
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
          if (failure.code === 'AI_VISION_UNSUPPORTED') {
            announceAiPlanRefresh()
            announceAiChannelsRefresh()
          }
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

  function closeOnNavigate(event: MouseEvent<HTMLAnchorElement>) {
    if (
      !event.defaultPrevented &&
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      jio.close()
    }
  }

  const autoSent = useRef(false)
  const autoSendInitial = useEffectEvent(() => send())
  useEffect(() => {
    if (!autoSend || autoSent.current || !message.trim() || busy || uncertain) return
    autoSent.current = true
    autoSendInitial()
  }, [autoSend, message, busy, uncertain])

  if (compact)
    return (
      <section className={styles.panelStart}>
        <div className={styles.panelIntro}>
          {(context.workoutId || context.planId) && (
            <p className={styles.eyebrow}>
              {context.workoutId
                ? context.workoutName
                  ? t(($) => $.contextWorkoutNamed, { name: context.workoutName })
                  : t(($) => $.contextWorkout)
                : context.planName
                  ? t(($) => $.contextPlanNamed, { name: context.planName })
                  : t(($) => $.contextPlan)}
            </p>
          )}
          <h3>{context.workoutId ? t(($) => $.adjust) : t(($) => $.empty)}</h3>
          <p className={styles.panelDescription}>{t(($) => $.emptyDescription)}</p>
          {showAiPlanEntry && jio.aiEnabled && (
            <div className={styles.panelActions}>
              <ButtonLink
                variant="secondary"
                width="auto"
                to="/training/plans/ai"
                onClick={closeOnNavigate}
              >
                {t(($) => $.planGuideEntry)}
                <ArrowIcon direction="up-right" />
              </ButtonLink>
            </div>
          )}
        </div>
        <div className={styles.startDock}>
          <JioComposer
            id="jio-message-new"
            value={message}
            disabled={busy || uncertain}
            busy={busy}
            canSend={hasContent && !uncertain}
            images={images}
            onChange={(value) => {
              setMessage(value)
              jio.saveDraft('new', value)
            }}
            onAddImages={addImages}
            onRemoveImage={removeImage}
            onClearImages={clearImages}
            onSubmit={submit}
          />
          <p className={styles.panelHint}>{t(($) => $.composerHint)}</p>
          {uncertain && <p role="status">{t(($) => $.uncertain)}</p>}
          {uncertain && (
            <Button variant="secondary" onClick={() => setUncertain(false)}>
              {t(($) => $.continueSubmission)}
            </Button>
          )}
          {recoverId && uncertain && (
            <Link
              to={'/ai/tasks/' + recoverId}
              onClick={(event) => {
                onCreated(recoverId)
                closeOnNavigate(event)
              }}
            >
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
          ? context.workoutName
            ? t(($) => $.contextWorkoutNamed, { name: context.workoutName })
            : t(($) => $.contextWorkout)
          : context.planId
            ? context.planName
              ? t(($) => $.contextPlanNamed, { name: context.planName })
              : t(($) => $.contextPlan)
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
          disabled={!message.trim() || uncertain}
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
        <Link
          to={'/ai/tasks/' + recoverId}
          onClick={(event) => {
            onCreated(recoverId)
            closeOnNavigate(event)
          }}
        >
          {t(($) => $.openTask)} <ArrowIcon direction="up-right" />
        </Link>
      )}
      <p className={styles.privacy}>{t(($) => $.privacy)}</p>
      <Link to="/account#ai" onClick={closeOnNavigate}>
        {t(($) => $.name)}
      </Link>
    </section>
  )
}
