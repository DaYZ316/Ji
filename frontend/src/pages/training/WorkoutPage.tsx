import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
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
  emptyValues,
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
import { ValuesFields, ValuesText } from './ValuesFields'
import { BackLink } from '@/shared/ui/BackLink'
import styles from './Training.module.css'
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
        <LoadingState label={t(($) => $.saving)} />
      ) : null}
    </Shell>
  )
}

function Workout({ initial }: { initial: Session }) {
  const jio = useJio()
  const { t: jioText } = useTranslation('jio')
  const { t } = useTranslation('training')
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
  const frozen = busy || !!pending || paused
  const restExpired = restSeconds !== undefined && restSeconds <= 0
  const unsavedInput =
    open &&
    all.some(
      ({ set }) =>
        set.status === 'RUNNING' &&
        Object.values(drafts[set.id] ?? emptyValues()).some((value) => value !== null),
    )
  usePageExitWarning(
    !!pending || unsavedInput,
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
      void audio.current?.close().catch(() => undefined)
    },
    [],
  )
  useEffect(() => {
    if (!rest || !restExpired || paused || !open || alerted.current.has(rest.id)) return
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
  }, [rest, restExpired, paused, open, sound, t, toast])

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
    try {
      const next = await write<Session>(
        workoutPath(session.id) + '/commands',
        'POST',
        command,
        controller.signal,
      )
      if (!controller.signal.aborted) {
        setLive({ session: next, receivedAt: Date.now() })
        setNow(Date.now())
        setPending(undefined)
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
            }
          } catch (loadError: unknown) {
            if (!controller.signal.aborted)
              toast.showError({ id: 'training-sync', error: describeError(loadError) })
          }
        }
      }
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) setBusy(false)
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
    const message =
      action === 'FINISH'
        ? t(($) => $.finishConfirm)
        : action === 'ABANDON'
          ? t(($) => $.abandonConfirm)
          : t(($) => $.endConfirm)
    if (window.confirm(message)) act({ action })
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
      act({ action: 'COMPLETE_SET', setId: set.id, values: drafts[set.id] ?? emptyValues() })
  }
  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1>{session.name}</h1>
          <p>{t(($) => $.statuses[session.status])}</p>
        </div>
        <BackLink
          to={open ? '/training' : '/training/history'}
          label={open ? t(($) => $.back) : t(($) => $.history)}
        />
      </header>
      {open && (
        <Button disabled={busy || !!pending} onClick={() => jio.newTask({ workoutId: session.id })}>
          {jioText(($) => $.adjust)}
        </Button>
      )}
      {offline && open && (
        <p className={styles.notice} role="status">
          {t(($) => $.offline)}
        </p>
      )}
      {pending && (
        <div className={styles.notice} role="status">
          <p>{t(($) => $.unsaved)}</p>
          <LoadingButton
            busy={busy}
            busyLabel={t(($) => $.saving)}
            onClick={() => {
              void perform(pending)
            }}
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
        <section className={styles.execution}>
          <div className={styles.trainingStats}>
            <div>
              <span>{t(($) => $.elapsed)}</span>
              <strong>
                {timerLabel(
                  activeSeconds(
                    session.startedAt,
                    session.endedAt ? Date.parse(session.endedAt) : effectiveNow,
                    session.pauses,
                  ),
                )}
              </strong>
            </div>
            <p>{t(($) => $.completed, { count: completed, total: all.length })}</p>
          </div>
          {open && (
            <div className={styles.controls}>
              <button
                type="button"
                className={styles.smallButton}
                disabled={busy || !!pending}
                onClick={() => act({ action: paused ? 'RESUME' : 'PAUSE' })}
              >
                {paused ? t(($) => $.resume) : t(($) => $.pause)}
              </button>
              <label className={styles.sound}>
                <input
                  type="checkbox"
                  checked={sound}
                  onChange={(event) => {
                    void enableSound(event.target.checked)
                  }}
                />
                {t(($) => $.sound)}
              </label>
            </div>
          )}
          {rest && open && (
            <div className={styles.restTimer} data-overtime={restExpired || undefined}>
              <span>
                {paused
                  ? t(($) => $.paused)
                  : restExpired
                    ? t(($) => $.overtime)
                    : t(($) => $.resting)}
              </span>
              <strong role="timer">{timerLabel(restSeconds ?? 0)}</strong>
              <p>
                {t(($) => $.plannedRest)} {rest.targetSeconds} {t(($) => $.seconds)}
              </p>
            </div>
          )}
          {open && current && (
            <section className={styles.currentSet} key={current.set.id}>
              <h2>{exerciseName(current.exercise, getLocale())}</h2>
              <p>{t(($) => $.set, { number: current.set.position + 1 })}</p>
              <p className={styles.targetReadout}>
                {t(($) => $.target)}{' '}
                <ValuesText type={current.exercise.recordType} value={current.set.target} />
              </p>
              {current.set.status === 'PENDING' ? (
                <LoadingButton
                  busy={busy}
                  busyLabel={t(($) => $.saving)}
                  disabled={frozen}
                  onClick={() => act({ action: 'START_SET', setId: current.set.id })}
                >
                  {rest ? t(($) => $.nextSet) : t(($) => $.startSet)}
                </LoadingButton>
              ) : (
                <form onSubmit={(event) => submitSet(event, current.set)}>
                  <p className={styles.muted}>
                    {t(($) => $.working)}{' '}
                    {timerLabel(
                      activeSeconds(
                        current.set.startedAt ?? session.startedAt,
                        effectiveNow,
                        session.pauses,
                      ),
                    )}
                  </p>
                  <fieldset className={styles.formFields} disabled={frozen}>
                    <ValuesFields
                      type={current.exercise.recordType}
                      value={drafts[current.set.id] ?? emptyValues()}
                      required
                      onChange={(values) =>
                        setDrafts((old) => ({ ...old, [current.set.id]: values }))
                      }
                    />
                  </fieldset>
                  <LoadingButton
                    type="submit"
                    busy={busy}
                    busyLabel={t(($) => $.saving)}
                    disabled={frozen}
                  >
                    {t(($) => $.completeSet)}
                  </LoadingButton>
                </form>
              )}
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.smallButton}
                  disabled={frozen}
                  onClick={() => act({ action: 'SKIP_SET', setId: current.set.id })}
                >
                  {t(($) => $.skipSet)}
                </button>
                <button
                  type="button"
                  className={styles.smallButton}
                  disabled={frozen}
                  onClick={() => act({ action: 'SKIP_EXERCISE', exerciseId: current.exercise.id })}
                >
                  {t(($) => $.skipExercise)}
                </button>
              </div>
              <Teaching exercise={current.exercise} />
            </section>
          )}
          {open && (
            <div className={styles.finishActions}>
              {!current && (
                <LoadingButton
                  busy={busy}
                  busyLabel={t(($) => $.saving)}
                  disabled={frozen}
                  onClick={() => finish('FINISH')}
                >
                  {t(($) => $.finish)}
                </LoadingButton>
              )}
              <button
                type="button"
                className={styles.smallButton}
                disabled={busy || !!pending}
                onClick={() => finish('END_EARLY')}
              >
                {t(($) => $.endEarly)}
              </button>
              <button
                type="button"
                className={styles.dangerButton}
                disabled={busy || !!pending}
                onClick={() => finish('ABANDON')}
              >
                {t(($) => $.abandon)}
              </button>
            </div>
          )}
        </section>
        <section className={styles.sessionOutline}>
          <ol className={styles.exerciseList}>
            {session.exercises.map((exercise) => (
              <li key={exercise.id} className={styles.outlineItem}>
                <header className={styles.itemHeading}>
                  <h2>{exerciseName(exercise, getLocale())}</h2>
                  {open && exercise.sets.every((set) => set.status === 'PENDING') && (
                    <button
                      type="button"
                      className={styles.smallButton}
                      disabled={frozen}
                      onClick={() => act({ action: 'REMOVE_EXERCISE', exerciseId: exercise.id })}
                    >
                      {t(($) => $.remove)}
                    </button>
                  )}
                </header>
                {exercise.snapshot.provenance && (
                  <Link to={'/exercises/' + exercise.exerciseId + '/source'}>
                    {t(($) => $.copiedFrom, { name: exercise.snapshot.provenance.copiedFromName })}
                  </Link>
                )}
                {exercise.notes && <p className={styles.muted}>{exercise.notes}</p>}
                <ol className={styles.setList}>
                  {exercise.sets.map((set) => (
                    <li
                      className={styles.logRow}
                      key={set.id}
                      data-current={current?.set.id === set.id || undefined}
                    >
                      <div>
                        <strong>{t(($) => $.set, { number: set.position + 1 })}</strong>
                        <span>{t(($) => $.setStatuses[set.status])}</span>
                      </div>
                      <div>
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
                        <button
                          type="button"
                          className={styles.smallButton}
                          disabled={frozen || exercise.sets.length <= 1}
                          onClick={() => act({ action: 'REMOVE_SET', setId: set.id })}
                        >
                          {t(($) => $.remove)}
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
                {open && (
                  <button
                    type="button"
                    className={styles.smallButton}
                    disabled={frozen || exercise.sets.length >= 30}
                    onClick={() =>
                      act({ action: 'ADD_SET', exerciseId: exercise.id, target: defaultTarget() })
                    }
                  >
                    {t(($) => $.addSet)}
                  </button>
                )}
              </li>
            ))}
          </ol>
          {open && (
            <details className={styles.addPanel}>
              <summary>{t(($) => $.addExercise)}</summary>
              <ExercisePicker
                onSelect={addExercise}
                disabled={frozen || session.exercises.length >= 50}
              />
            </details>
          )}
        </section>
      </div>
      <section className={styles.historySection}>
        <h2>{t(($) => $.workoutNotes)}</h2>
        {open ? (
          <form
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
            <button disabled={busy || !!pending} type="submit" className={styles.smallButton}>
              {t(($) => $.saveNotes)}
            </button>
          </form>
        ) : (
          <p>{session.notes || '—'}</p>
        )}
      </section>
      <section className={styles.historySection}>
        <h2>{t(($) => $.restLog)}</h2>
        {session.rests.length === 0 && <p className={styles.muted}>{t(($) => $.noRest)}</p>}
        <ol className={styles.setList}>
          {session.rests.map((item) => (
            <li className={styles.logRow} key={item.id}>
              <span>{new Date(item.startedAt).toLocaleTimeString()}</span>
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
      </section>
      <section className={styles.historySection}>
        <h2>{t(($) => $.pauseLog)}</h2>
        {session.pauses.length === 0 && <p className={styles.muted}>{t(($) => $.noPause)}</p>}
        <ol className={styles.setList}>
          {session.pauses.map((item) => (
            <li className={styles.logRow} key={item.id}>
              <span>{new Date(item.startedAt).toLocaleString()}</span>
              <span>
                {item.endedAt ? new Date(item.endedAt).toLocaleString() : t(($) => $.ongoing)}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

function Teaching({ exercise }: { exercise: WorkoutItem }) {
  const { t } = useTranslation('training')
  const snapshot = exercise.snapshot
  return (
    <details className={styles.teaching}>
      <summary>{t(($) => $.teaching)}</summary>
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
