import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import { Shell } from '@/shared/layout/Shell'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { FloatingField } from '@/shared/ui/FloatingField'
import { ExercisePicker } from '@/shared/exercises/ExercisePicker'
import type { ExerciseChoice } from '@/shared/exercises/catalog'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useTrainingResource } from './useTrainingResource'
import { usePageExitWarning } from './usePageExitWarning'
import {
  defaultTarget,
  stamp,
  workoutPath,
  write,
  type Command,
  type Session,
  type Values,
  type WorkoutItem,
  type WorkoutSet,
} from './api'
import { activeSeconds, timerLabel } from './timing'
import { exerciseName } from './exerciseName'
import { historyReturnTo } from './historyCalendar'
import { ValuesText } from './ValuesFields'
import { WorkoutSetValues } from './WorkoutSetValues'
import { BackLink } from '@/shared/ui/BackLink'
import styles from './WorkoutPage.module.css'
import { Button } from '@/shared/ui/Button'
import { useJio } from '@/shared/jio/context'

export function WorkoutPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation('training')
  const resource = useTrainingResource<Session>(workoutPath(id))
  return (
    <Shell wide contentLang="zh-CN">
      {resource.data ? (
        <Workout key={id} initial={resource.data} />
      ) : !resource.loaded ? (
        <LoadingState label={t(($) => $.loadingWorkout)} />
      ) : null}
    </Shell>
  )
}

function Workout({ initial }: { initial: Session }) {
  const [params] = useSearchParams()
  const jio = useJio()
  const { t: jioText } = useTranslation('jio')
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const [live, setLive] = useState(() => ({ session: initial, receivedAt: Date.now() }))
  const session = live.session
  const open = session.status === 'IN_PROGRESS' || session.status === 'PAUSED'
  const paused = session.status === 'PAUSED'
  const [now, setNow] = useState(() => Date.now())
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const [pending, setPending] = useState<Command>()
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Values>>({})
  const [notes, setNotes] = useState(initial.notes)
  const [sound, setSound] = useState(false)
  const [finishAction, setFinishAction] = useState<'FINISH' | 'END_EARLY' | 'ABANDON'>('FINISH')
  const [finishOpen, setFinishOpen] = useState(false)
  const finishDialog = useRef<HTMLDialogElement>(null)
  const focusPanel = useRef<HTMLElement>(null)
  const stepTransition = useRef<ReturnType<Document['startViewTransition']> | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const alerted = useRef(new Set<string>())
  const request = useRef<AbortController | null>(null)
  const effectiveNow = Date.parse(session.serverNow) + now - live.receivedAt
  const all = session.exercises.flatMap((exercise) =>
    exercise.sets.map((set) => ({ exercise, set })),
  )
  const current =
    all.find(({ set }) => set.status === 'RUNNING') ??
    all.find(({ set }) => set.status === 'PENDING')
  const completing =
    pending?.action === 'COMPLETE_SET' ? all.find(({ set }) => set.id === pending.setId) : undefined
  const pendingRest =
    completing && pending && all.some(({ set }) => set.status === 'PENDING')
      ? {
          id: pending.operationId,
          afterSetId: completing.set.id,
          beforeSetId: null,
          targetSeconds: completing.set.restSeconds,
          startedAt: pending.occurredAt,
          endedAt: null,
          actualSeconds: null,
        }
      : undefined
  const rest = session.rests.find((item) => !item.endedAt) ?? pendingRest
  const restSeconds = rest
    ? rest.targetSeconds - activeSeconds(rest.startedAt, effectiveNow, session.pauses)
    : undefined
  const completed = all.filter(({ set }) => set.status === 'COMPLETED').length
  const settled = all.filter(({ set }) => !['PENDING', 'RUNNING'].includes(set.status)).length
  const skipped = all.filter(({ set }) => set.status === 'SKIPPED').length
  const elapsed = activeSeconds(
    session.startedAt,
    session.endedAt ? Date.parse(session.endedAt) : effectiveNow,
    session.pauses,
  )
  const frozen = busy || !!pending || paused
  const restExpired = restSeconds !== undefined && restSeconds <= 0
  const unsavedInput =
    open && all.some(({ set }) => set.status === 'RUNNING' && drafts[set.id] !== undefined)
  usePageExitWarning(
    !!pending || unsavedInput || (open && notes !== session.notes),
    t(($) => $.notSavedWarning),
  )

  useEffect(() => {
    if (!open) return
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [open])
  useEffect(() => {
    const online = () => setOffline(!navigator.onLine)
    window.addEventListener('online', online)
    window.addEventListener('offline', online)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', online)
    }
  }, [])
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const synchronize = () => {
      if (document.visibilityState === 'hidden' || request.current) return
      requestJson<Session>(workoutPath(initial.id), { signal: controller.signal })
        .then((next) => {
          if (!controller.signal.aborted) {
            setLive((old) =>
              next.version >= old.session.version ? { session: next, receivedAt: Date.now() } : old,
            )
            setNow(Date.now())
          }
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            toast.showError({ id: 'training-sync', error: describeError(error) })
        })
    }
    window.addEventListener('focus', synchronize)
    window.addEventListener('ji:workout-updated', synchronize)
    document.addEventListener('visibilitychange', synchronize)
    return () => {
      controller.abort()
      window.removeEventListener('focus', synchronize)
      window.removeEventListener('ji:workout-updated', synchronize)
      document.removeEventListener('visibilitychange', synchronize)
    }
  }, [initial.id, open, toast])
  useEffect(
    () => () => {
      request.current?.abort()
      stepTransition.current?.skipTransition()
      stepTransition.current = null
      document.documentElement.removeAttribute('data-workout-step')
      void audio.current?.close().catch(() => undefined)
    },
    [],
  )
  useEffect(() => {
    if (!rest || !restExpired || paused || !open || pending || alerted.current.has(rest.id)) return
    alerted.current.add(rest.id)
    toast.show({ id: 'rest:' + rest.id, tone: 'info', title: t(($) => $.restReady) })
    const context = audio.current
    if (sound && context?.state === 'running' && document.visibilityState === 'visible') {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = 880
      gain.gain.setValueAtTime(0.12, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.35)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.onended = () => {
        oscillator.disconnect()
        gain.disconnect()
      }
      oscillator.start()
      oscillator.stop(context.currentTime + 0.35)
    }
  }, [rest, restExpired, paused, open, pending, sound, t, toast])

  useEffect(() => {
    const node = finishDialog.current
    const panel = focusPanel.current
    if (!finishOpen || !node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
      else if (panel?.isConnected)
        panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    }
  }, [finishOpen])

  function showSession(next: Session, command: Command) {
    const phaseChanged = [
      'START_SET',
      'COMPLETE_SET',
      'SKIP_SET',
      'SKIP_EXERCISE',
      'PAUSE',
      'RESUME',
      'FINISH',
      'END_EARLY',
      'ABANDON',
    ].includes(command.action)
    const apply = () => {
      flushSync(() => {
        setLive({ session: next, receivedAt: Date.now() })
        setNow(Date.now())
        setPending(undefined)
        setBusy(false)
        if (['FINISH', 'END_EARLY', 'ABANDON'].includes(command.action)) setFinishOpen(false)
      })
      if (phaseChanged && !finishOpen) {
        const heading = focusPanel.current?.querySelector<HTMLElement>('h2')
        const field = focusPanel.current?.querySelector<HTMLInputElement>(
          'form input:not(:disabled)',
        )
        const target =
          command.action === 'START_SET' || command.action === 'RESUME'
            ? (field ?? heading)
            : heading
        target?.focus({ preventScroll: true })
      }
    }
    stepTransition.current?.skipTransition()
    stepTransition.current = null
    const root = document.documentElement
    if (
      !phaseChanged ||
      finishOpen ||
      !document.startViewTransition ||
      root.hasAttribute('data-theme-transition') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      root.removeAttribute('data-workout-step')
      apply()
      return
    }
    root.setAttribute('data-workout-step', '')
    const transition = document.startViewTransition(() => {
      if (stepTransition.current === transition) apply()
    })
    stepTransition.current = transition
    const cleanup = () => {
      if (stepTransition.current !== transition) return
      stepTransition.current = null
      root.removeAttribute('data-workout-step')
    }
    void transition.ready.catch(() => transition.skipTransition())
    void transition.finished.then(cleanup, cleanup)
  }

  async function enableSound(enabled: boolean) {
    setSound(enabled)
    if (!enabled) return
    try {
      audio.current ??= new AudioContext()
      await audio.current.resume()
    } catch {
      setSound(false)
      toast.show({ tone: 'info', title: t(($) => $.soundUnavailable) })
    }
  }
  async function perform(command: Command) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setPending(command)
    setConflict(false)
    let confirmed = false
    try {
      const next = await write<Session>(
        workoutPath(session.id) + '/commands',
        'POST',
        command,
        controller.signal,
      )
      if (!controller.signal.aborted) {
        showSession(next, command)
        confirmed = true
      }
    } catch (error: unknown) {
      if (controller.signal.aborted) return
      toast.showError({ id: 'training-command', error: describeError(error), context: 'save' })
      if (error instanceof ApiError && error.status < 500) {
        setPending(undefined)
        if (error.status === 409) {
          try {
            const latest = await requestJson<Session>(workoutPath(session.id), {
              signal: controller.signal,
            })
            if (!controller.signal.aborted) {
              setLive({ session: latest, receivedAt: Date.now() })
              setNow(Date.now())
              setConflict(true)
              if (!['IN_PROGRESS', 'PAUSED'].includes(latest.status)) setFinishOpen(false)
            }
          } catch (loadError: unknown) {
            if (!controller.signal.aborted)
              toast.showError({ id: 'training-sync', error: describeError(loadError) })
          }
        }
      }
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted && !confirmed) setBusy(false)
    }
  }
  function act(fields: Omit<Command, 'version' | 'operationId' | 'occurredAt'>) {
    if (pending || request.current) return
    void perform({
      ...stamp(session.version, Date.parse(session.serverNow) + Date.now() - live.receivedAt),
      ...fields,
    })
  }
  function finish(action: 'FINISH' | 'END_EARLY' | 'ABANDON') {
    if (busy || pending) return
    setFinishAction(action)
    setFinishOpen(true)
  }
  function addExercise(choice: ExerciseChoice) {
    act({
      action: 'ADD_EXERCISE',
      exercise: {
        exerciseId: choice.id,
        recordType: choice.recordType,
        restSeconds: 90,
        notes: '',
        sets: Array.from({ length: 3 }, defaultTarget),
      },
    })
  }
  function submitSet(event: FormEvent<HTMLFormElement>, set: WorkoutSet) {
    event.preventDefault()
    if (event.currentTarget.reportValidity())
      act({ action: 'COMPLETE_SET', setId: set.id, values: drafts[set.id] ?? set.target })
  }
  const phaseLabel = !open
    ? t(($) => $.statuses[session.status])
    : pendingRest
      ? busy
        ? t(($) => $.saving)
        : t(($) => $.pendingLocked)
      : paused
        ? t(($) => $.paused)
        : rest
          ? restExpired
            ? t(($) => $.overtime)
            : t(($) => $.resting)
          : current?.set.status === 'RUNNING'
            ? t(($) => $.working)
            : t(($) => $.readySet)
  const finishLabel =
    finishAction === 'FINISH'
      ? t(($) => $.finish)
      : finishAction === 'END_EARLY'
        ? t(($) => $.endEarly)
        : t(($) => $.abandon)

  return (
    <>
      <div className={styles.topBack}>
        <BackLink
          to={open ? '/training' : historyReturnTo(params.get('returnTo'))}
          label={open ? t(($) => $.back) : t(($) => $.history)}
        />
      </div>
      <header className={styles.heading}>
        <div>
          <h1>{session.name}</h1>
          <p>{t(($) => $.statuses[session.status])}</p>
        </div>
        {open && (
          <Button
            className={styles.quietButton}
            motion="rise"
            disabled={busy || !!pending}
            onClick={() => jio.newTask({ workoutId: session.id })}
          >
            {jioText(($) => $.adjust)}
          </Button>
        )}
      </header>

      <section className={styles.overview} aria-label={t(($) => $.workoutProgress)}>
        <dl>
          <div>
            <dt>{t(($) => $.elapsed)}</dt>
            <dd>{timerLabel(elapsed)}</dd>
          </div>
          <div>
            <dt>{t(($) => $.completedSets)}</dt>
            <dd>
              {completed}
              <span> / {all.length}</span>
            </dd>
          </div>
          <div>
            <dt>{t(($) => $.remainingSets)}</dt>
            <dd>{all.length - settled}</dd>
          </div>
        </dl>
        <progress
          className={styles.sessionProgress}
          max={all.length || 1}
          value={settled}
          aria-label={t(($) => $.processedSets, { count: settled, total: all.length })}
        />
        <p>
          {t(($) => $.processedSets, { count: settled, total: all.length })}
          {skipped > 0 && ' · ' + t(($) => $.skippedSets, { count: skipped })}
        </p>
      </section>
      {offline && open && (
        <p className={styles.notice} role="status">
          {t(($) => $.offline)}
        </p>
      )}
      {pending && !busy && !finishOpen && (
        <div className={styles.notice} role="status">
          <p>{t(($) => $.unsaved)}</p>
          <LoadingButton
            busy={busy}
            busyLabel={t(($) => $.saving)}
            onClick={() => void perform(pending)}
          >
            {t(($) => $.retrySave)}
          </LoadingButton>
        </div>
      )}
      {conflict && (
        <p className={styles.notice} role="status">
          {t(($) => $.conflict)}
        </p>
      )}

      <div className={styles.executionGrid}>
        <section
          ref={focusPanel}
          className={styles.focusPanel}
          aria-labelledby="workout-focus-title"
          data-paused={paused || undefined}
        >
          <div className={styles.phaseHead}>
            <span className={styles.phaseLabel} data-active={(open && !paused) || undefined}>
              {phaseLabel}
            </span>
            {current && open && (
              <span>
                {t(($) => $.setOf, {
                  number: current.set.position + 1,
                  total: current.exercise.sets.length,
                })}
              </span>
            )}
          </div>
          <div className={styles.timerBlock} data-overtime={restExpired || undefined}>
            <strong role="timer" aria-live="off">
              {timerLabel(
                !open
                  ? elapsed
                  : rest
                    ? (restSeconds ?? 0)
                    : current?.set.startedAt
                      ? activeSeconds(current.set.startedAt, effectiveNow, session.pauses)
                      : 0,
              )}
            </strong>
            <p>
              {pendingRest
                ? t(($) => $.restPreviewHint)
                : !open
                  ? t(($) => $.sessionRecorded)
                  : paused
                    ? t(($) => $.pausedHint)
                    : rest
                      ? t(($) => $.restTarget, { seconds: rest.targetSeconds })
                      : current?.set.status === 'RUNNING'
                        ? t(($) => $.recordActualHint)
                        : t(($) => $.readySetHint)}
            </p>
            {rest && open && (
              <progress
                className={styles.restProgress}
                max={rest.targetSeconds || 1}
                value={Math.max(0, Math.min(rest.targetSeconds, restSeconds ?? 0))}
                aria-label={t(($) => $.plannedRest)}
              />
            )}
          </div>

          <div className={styles.currentSet}>
            <h2 id="workout-focus-title" tabIndex={-1}>
              {open && current
                ? exerciseName(current.exercise, getLocale())
                : open
                  ? t(($) => $.allSetsHandled)
                  : t(($) => $.statuses[session.status])}
            </h2>
            {open && paused && (
              <LoadingButton
                className={styles.primaryAction}
                busy={busy && pending?.action === 'RESUME'}
                busyLabel={t(($) => $.saving)}
                disabled={busy || !!pending}
                onClick={() => act({ action: 'RESUME' })}
              >
                {t(($) => $.resume)}
              </LoadingButton>
            )}
            {open && current ? (
              <>
                <ol className={styles.setRail} aria-label={t(($) => $.exerciseSetProgress)}>
                  {current.exercise.sets.map((set) => (
                    <li
                      key={set.id}
                      data-state={set.status}
                      aria-current={set.id === current.set.id ? 'step' : undefined}
                      aria-label={
                        t(($) => $.set, { number: set.position + 1 }) +
                        '，' +
                        t(($) => $.setStatuses[set.status])
                      }
                    >
                      {String(set.position + 1).padStart(2, '0')}
                    </li>
                  ))}
                </ol>
                <div className={styles.targetReadout}>
                  <span>{t(($) => $.target)}</span>
                  <strong>
                    <ValuesText type={current.exercise.recordType} value={current.set.target} />
                  </strong>
                </div>
                {current.set.status === 'RUNNING' ? (
                  <form
                    className={styles.actualForm}
                    onSubmit={(event) => submitSet(event, current.set)}
                  >
                    <fieldset className={styles.formFields} disabled={frozen}>
                      <legend>{t(($) => $.actual)}</legend>
                      <WorkoutSetValues
                        key={current.set.id}
                        type={current.exercise.recordType}
                        value={drafts[current.set.id] ?? current.set.target}
                        disabled={frozen}
                        onChange={(values) =>
                          setDrafts((old) => ({ ...old, [current.set.id]: values }))
                        }
                      />
                    </fieldset>
                    {!paused && (
                      <LoadingButton
                        type="submit"
                        className={styles.primaryAction}
                        busy={busy && pending?.action === 'COMPLETE_SET'}
                        busyLabel={t(($) => $.saving)}
                        disabled={frozen}
                      >
                        {t(($) => $.completeSet)}
                        <span className={styles.actionArrow} aria-hidden="true">
                          <span>→</span>
                          <span>→</span>
                        </span>
                      </LoadingButton>
                    )}
                  </form>
                ) : (
                  !paused && (
                    <LoadingButton
                      type="button"
                      className={styles.primaryAction}
                      busy={busy && pending?.action === 'START_SET'}
                      busyLabel={t(($) => $.saving)}
                      disabled={frozen}
                      onClick={() => act({ action: 'START_SET', setId: current.set.id })}
                    >
                      {rest ? t(($) => $.nextSet) : t(($) => $.startSet)}
                      <span className={styles.actionArrow} aria-hidden="true">
                        <span>→</span>
                        <span>→</span>
                      </span>
                    </LoadingButton>
                  )
                )}
                <div className={styles.secondaryActions}>
                  <Button
                    className={styles.skipButton}
                    motion="rise"
                    disabled={frozen}
                    onClick={() => act({ action: 'SKIP_SET', setId: current.set.id })}
                  >
                    {t(($) => $.skipSet)}
                  </Button>
                  <Button
                    className={styles.skipButton}
                    motion="rise"
                    disabled={frozen}
                    onClick={() =>
                      act({ action: 'SKIP_EXERCISE', exerciseId: current.exercise.id })
                    }
                  >
                    {t(($) => $.skipExercise)}
                  </Button>
                </div>
                <Teaching exercise={current.exercise} />
              </>
            ) : (
              <p className={styles.muted}>
                {open ? t(($) => $.allSetsHandledHint) : t(($) => $.readOnlyHint)}
              </p>
            )}
            {open && !current && !paused && (
              <LoadingButton
                className={styles.primaryAction}
                busy={busy && pending?.action === 'FINISH'}
                busyLabel={t(($) => $.saving)}
                disabled={frozen}
                onClick={() => finish('FINISH')}
              >
                {t(($) => $.finish)}
              </LoadingButton>
            )}
          </div>
          {open && (
            <footer className={styles.focusControls}>
              {!paused && (
                <LoadingButton
                  className={styles.quietButton}
                  busy={busy && pending?.action === 'PAUSE'}
                  busyLabel={t(($) => $.saving)}
                  disabled={busy || !!pending}
                  onClick={() => act({ action: 'PAUSE' })}
                >
                  {t(($) => $.pause)}
                </LoadingButton>
              )}
              <label className={styles.sound}>
                <input
                  type="checkbox"
                  checked={sound}
                  onChange={(event) => void enableSound(event.target.checked)}
                />
                {t(($) => $.sound)}
              </label>
            </footer>
          )}
        </section>

        <section className={styles.sessionOutline} aria-labelledby="workout-lineup-title">
          <div className={styles.sectionHeading}>
            <h2 id="workout-lineup-title">{t(($) => $.workoutLineup)}</h2>
            <span>{t(($) => $.workoutExerciseCount, { count: session.exercises.length })}</span>
          </div>
          <ol className={styles.exerciseList}>
            {session.exercises.map((exercise, index) => (
              <li key={exercise.id}>
                <details
                  className={styles.exerciseBlock}
                  open={current?.exercise.id === exercise.id || !open}
                  data-active={(open && current?.exercise.id === exercise.id) || undefined}
                >
                  <summary className={styles.exerciseSummary}>
                    <span className={styles.exerciseIndex} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className={styles.exerciseName}>
                      {exerciseName(exercise, getLocale())}
                    </span>
                    <span className={styles.exerciseCount}>
                      {
                        exercise.sets.filter((set) => !['PENDING', 'RUNNING'].includes(set.status))
                          .length
                      }{' '}
                      / {exercise.sets.length}
                    </span>
                    <span className={styles.chevron} aria-hidden="true">
                      ⌄
                    </span>
                  </summary>
                  <div className={styles.exerciseBody}>
                    <div className={styles.exerciseTools}>
                      {exercise.snapshot.provenance && (
                        <Link to={'/exercises/' + exercise.exerciseId + '/source'}>
                          {t(($) => $.copiedFrom, {
                            name: exercise.snapshot.provenance.copiedFromName,
                          })}
                        </Link>
                      )}
                      {open && exercise.sets.every((set) => set.status === 'PENDING') && (
                        <Button
                          className={styles.quietButton}
                          motion="rise"
                          disabled={frozen}
                          onClick={() =>
                            act({ action: 'REMOVE_EXERCISE', exerciseId: exercise.id })
                          }
                        >
                          {t(($) => $.removeExercise)}
                        </Button>
                      )}
                    </div>
                    {exercise.notes && <p className={styles.muted}>{exercise.notes}</p>}
                    <ol className={styles.setList}>
                      {exercise.sets.map((set) => (
                        <li
                          className={styles.logRow}
                          key={set.id}
                          data-current={(open && current?.set.id === set.id) || undefined}
                          data-state={set.status}
                        >
                          <div className={styles.setIdentity}>
                            <strong>{t(($) => $.set, { number: set.position + 1 })}</strong>
                            <span>{t(($) => $.setStatuses[set.status])}</span>
                          </div>
                          <div className={styles.setReadings}>
                            <span>
                              {t(($) => $.target)}{' '}
                              <ValuesText type={exercise.recordType} value={set.target} />
                            </span>
                            <span>
                              {t(($) => $.actual)}{' '}
                              <ValuesText type={exercise.recordType} value={set.actual} />
                            </span>
                          </div>
                          {open && set.status === 'PENDING' && (
                            <Button
                              className={styles.removeSet}
                              motion="rise"
                              disabled={frozen || exercise.sets.length <= 1}
                              aria-label={t(($) => $.removeSetLabel, { number: set.position + 1 })}
                              onClick={() => act({ action: 'REMOVE_SET', setId: set.id })}
                            >
                              −
                            </Button>
                          )}
                        </li>
                      ))}
                    </ol>
                    {open && (
                      <Button
                        className={styles.quietButton}
                        motion="rise"
                        disabled={frozen || exercise.sets.length >= 30}
                        onClick={() =>
                          act({
                            action: 'ADD_SET',
                            exerciseId: exercise.id,
                            target: defaultTarget(),
                          })
                        }
                      >
                        {t(($) => $.addSet)}
                      </Button>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ol>
          {open && (
            <details className={styles.disclosure}>
              <summary>
                <DisclosureLabel>{t(($) => $.addExercise)}</DisclosureLabel>
              </summary>
              <ExercisePicker
                onSelect={addExercise}
                disabled={frozen || session.exercises.length >= 50}
              />
            </details>
          )}
          {open && (
            <details className={styles.disclosure}>
              <summary>
                <DisclosureLabel>{t(($) => $.workoutOptions)}</DisclosureLabel>
              </summary>
              <div className={styles.secondaryActions}>
                <Button
                  className={styles.quietButton}
                  motion="rise"
                  disabled={busy || !!pending}
                  onClick={() => finish('END_EARLY')}
                >
                  {t(($) => $.endEarly)}
                </Button>
                <Button
                  className={styles.dangerButton}
                  motion="rise"
                  disabled={busy || !!pending}
                  onClick={() => finish('ABANDON')}
                >
                  {t(($) => $.abandon)}
                </Button>
              </div>
            </details>
          )}
        </section>
      </div>

      <div className={styles.records}>
        <details className={styles.disclosure}>
          <summary>
            <DisclosureLabel>{t(($) => $.workoutNotes)}</DisclosureLabel>
          </summary>
          {open ? (
            <form
              className={styles.notesForm}
              onSubmit={(event) => {
                event.preventDefault()
                act({ action: 'NOTES', notes })
              }}
            >
              <fieldset className={styles.formFields} disabled={busy || !!pending}>
                <FloatingField label={t(($) => $.notes)}>
                  <textarea
                    value={notes}
                    maxLength={2000}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                </FloatingField>
              </fieldset>
              <LoadingButton
                className={styles.quietButton}
                busy={busy && pending?.action === 'NOTES'}
                busyLabel={t(($) => $.saving)}
                disabled={busy || !!pending}
              >
                {t(($) => $.saveNotes)}
              </LoadingButton>
            </form>
          ) : (
            <p>{session.notes || '—'}</p>
          )}
        </details>
        <details className={styles.disclosure}>
          <summary>
            <DisclosureLabel count={session.rests.length}>{t(($) => $.restLog)}</DisclosureLabel>
          </summary>
          {!session.rests.length && <p className={styles.muted}>{t(($) => $.noRest)}</p>}
          <ol className={styles.setList}>
            {session.rests.map((item) => (
              <li className={styles.recordRow} key={item.id}>
                <time dateTime={item.startedAt}>
                  {new Date(item.startedAt).toLocaleTimeString(getLocale())}
                </time>
                <span>
                  {t(($) => $.plannedRest)} {item.targetSeconds} {t(($) => $.seconds)}
                </span>
                <span>
                  {t(($) => $.actualRest)}{' '}
                  {item.actualSeconds === null
                    ? t(($) => $.ongoing)
                    : item.actualSeconds + ' ' + t(($) => $.seconds)}
                </span>
              </li>
            ))}
          </ol>
        </details>
        <details className={styles.disclosure}>
          <summary>
            <DisclosureLabel count={session.pauses.length}>{t(($) => $.pauseLog)}</DisclosureLabel>
          </summary>
          {!session.pauses.length && <p className={styles.muted}>{t(($) => $.noPause)}</p>}
          <ol className={styles.setList}>
            {session.pauses.map((item) => (
              <li className={styles.recordRow} key={item.id}>
                <time dateTime={item.startedAt}>
                  {new Date(item.startedAt).toLocaleString(getLocale())}
                </time>
                <span>
                  {item.endedAt
                    ? new Date(item.endedAt).toLocaleString(getLocale())
                    : t(($) => $.ongoing)}
                </span>
              </li>
            ))}
          </ol>
        </details>
      </div>

      <dialog
        ref={finishDialog}
        className={styles.finishDialog}
        aria-labelledby="workout-finish-title"
        aria-describedby="workout-finish-description"
        onCancel={(event) => {
          event.preventDefault()
          if (!busy && !pending) setFinishOpen(false)
        }}
      >
        <h2 id="workout-finish-title">{finishLabel}</h2>
        <p id="workout-finish-description">
          {finishAction === 'FINISH'
            ? t(($) => $.finishConfirm)
            : finishAction === 'ABANDON'
              ? t(($) => $.abandonConfirm)
              : t(($) => $.endConfirm)}
        </p>
        {pending && !busy && <p role="status">{t(($) => $.unsaved)}</p>}
        <div className={styles.dialogActions}>
          <Button
            className={styles.quietButton}
            autoFocus
            disabled={busy || !!pending}
            onClick={() => setFinishOpen(false)}
          >
            {common(($) => $.picker.cancel)}
          </Button>
          <LoadingButton
            className={finishAction === 'ABANDON' ? styles.dangerConfirm : undefined}
            busy={busy}
            busyLabel={t(($) => $.saving)}
            onClick={() => (pending ? void perform(pending) : act({ action: finishAction }))}
          >
            {pending && !busy ? t(($) => $.retrySave) : finishLabel}
          </LoadingButton>
        </div>
      </dialog>
    </>
  )
}

function DisclosureLabel({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <>
      <span className={styles.disclosureTab} aria-hidden="true" />
      <span className={styles.disclosureTitle}>
        <span>{children}</span>
      </span>
      {count !== undefined && <span className={styles.recordCount}>{count}</span>}
      <span className={styles.disclosureToggle} aria-hidden="true" />
    </>
  )
}

function Teaching({ exercise }: { exercise: WorkoutItem }) {
  const { t } = useTranslation('training')
  const snapshot = exercise.snapshot
  return (
    <details className={styles.disclosure}>
      <summary>
        <DisclosureLabel>{t(($) => $.teaching)}</DisclosureLabel>
      </summary>
      {!!snapshot.media?.length && (
        <div className={styles.media}>
          {snapshot.media.map((image) => (
            <figure key={image.path}>
              <img src={image.path} alt={image.caption} loading="lazy" />
              <figcaption>{image.caption}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {snapshot.instructions && (
        <ol>
          {snapshot.instructions
            .split('\n')
            .filter(Boolean)
            .map((line, i) => (
              <li key={i}>{line}</li>
            ))}
        </ol>
      )}
      <Link to={'/exercises/' + exercise.exerciseId}>{exerciseName(exercise, getLocale())}</Link>
    </details>
  )
}
