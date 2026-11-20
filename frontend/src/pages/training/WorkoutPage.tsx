import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { FloatingField } from '@/shared/ui/FloatingField'
import { DisclosureLabel } from '@/shared/ui/DisclosureLabel'
import disclosureStyles from '@/shared/ui/DisclosureLabel.module.css'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ExercisePicker } from '@/shared/exercises/ExercisePicker'
import type { ExerciseChoice } from '@/shared/exercises/catalog'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useTrainingResource } from './useTrainingResource'
import { usePageExitWarning } from './usePageExitWarning'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { usePresence } from '@/shared/ui/reveal/usePresence'
import {
  type Command,
  defaultTarget,
  type Session,
  stamp,
  type Values,
  type WorkoutItem,
  workoutPath,
  type WorkoutSet,
  write,
} from './api'
import { activeSeconds, shortTimerLabel, timerLabel } from './timing'
import { exerciseLines, exerciseName } from './exerciseName'
import { historyReturnTo } from './historyCalendar'
import { WorkoutActions } from './WorkoutActions'
import { valueFieldLimits, valueFields } from './values'
import { NumberField } from '@/shared/ui/NumberField'
import { BackLink } from '@/shared/ui/BackLink'
import styles from './WorkoutPage.module.css'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { useJio } from '@/shared/jio/context'
import { useCurrentWorkout } from '@/shared/training/currentWorkout'

const nowMs = () => Date.now()

export function WorkoutPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation('training')
  const resource = useTrainingResource<Session>(workoutPath(id))
  return (
    <Shell wide hideMobileNavigation>
      <LoadingRegion
        pending={!resource.loaded}
        label={t(($) => $.loadingWorkout)}
        fallback={<WorkoutSkeleton />}
      >
        {resource.data && <Workout key={id} initial={resource.data} />}
      </LoadingRegion>
    </Shell>
  )
}

function WorkoutSkeleton() {
  const sessionReveal = useReveal<HTMLDivElement>(true)
  const lineupReveal = useReveal<HTMLDivElement>()
  return (
    <div className={styles.workoutSkeleton} aria-hidden="true">
      <PageHeader
        back={
          <span className={styles.headerButtonSkeleton}>
            <Skeleton />
          </span>
        }
        title={
          <span className={styles.workoutTitleSkeleton}>
            <Skeleton />
          </span>
        }
        description={
          <span className={styles.workoutStatusSkeleton}>
            <Skeleton />
          </span>
        }
        actions={
          <span className={styles.headerButtonSkeleton}>
            <Skeleton />
          </span>
        }
      />
      <div ref={sessionReveal} className={styles.sessionBar}>
        <div className={styles.sessionMain}>
          <div className={styles.timerBlock}>
            <Skeleton />
            <Skeleton />
          </div>
          <div className={styles.overview}>
            <dl>
              {[0, 1].map((reading) => (
                <div key={reading}>
                  <dt>
                    <Skeleton />
                  </dt>
                  <dd>
                    <Skeleton />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={styles.focusControls}>
            <Skeleton shape="circle" />
            <Skeleton />
          </div>
        </div>
        <div className={styles.currentLine}>
          <div className={styles.currentTitle}>
            <Skeleton />
            <Skeleton />
          </div>
          <div className={styles.progressTrack}>
            <Skeleton />
            <Skeleton />
          </div>
          <div className={styles.barAction}>
            <Skeleton />
          </div>
        </div>
      </div>
      <div ref={lineupReveal} className={styles.lineup}>
        <div className={styles.sectionHeading}>
          <Skeleton />
          <Skeleton />
        </div>
        <ol className={styles.exerciseList}>
          {[0, 1].map((exercise) => (
            <li key={exercise} className={styles.exerciseItem}>
              <div className={styles.exerciseBlock}>
                <div className={styles.exerciseSummary}>
                  <span className={styles.exerciseIdentity}>
                    <span className={styles.exerciseThumb}>
                      <Skeleton shape="rectangle" />
                    </span>
                    <span className={styles.exerciseName}>
                      <Skeleton />
                      <Skeleton />
                    </span>
                  </span>
                  <span className={styles.chevron}>
                    <Skeleton shape="circle" />
                  </span>
                </div>
                {exercise === 0 && <WorkoutSetSkeleton />}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

function WorkoutSetSkeleton() {
  return (
    <div className={styles.exerciseBody}>
      <div className={styles.setHeader}>
        <Skeleton />
        <div className={styles.logFields}>
          <Skeleton />
          <Skeleton />
        </div>
        <Skeleton />
      </div>
      <ol className={styles.setRows}>
        {[0, 1].map((set) => (
          <li key={set} className={styles.setRow}>
            <Skeleton />
            <div className={styles.logFields}>
              <Skeleton />
              <Skeleton />
            </div>
            <div className={styles.rowActions}>
              <Skeleton shape="circle" />
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Workout({ initial }: { initial: Session }) {
  const [params] = useSearchParams()
  const jio = useJio()
  const { t: jioText } = useTranslation('jio')
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const { update: updateCurrentWorkout } = useCurrentWorkout()
  const [live, setLive] = useState(() => ({ session: initial, receivedAt: nowMs() }))
  const session = live.session
  const open = session.status === 'IN_PROGRESS' || session.status === 'PAUSED'
  const paused = session.status === 'PAUSED'
  const [now, setNow] = useState(() => nowMs())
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
  const lineup = useRef<HTMLElement>(null)
  const sessionReveal = useReveal<HTMLElement>(true)
  const lineupReveal = useReveal<HTMLElement>()
  const recordsReveal = useReveal<HTMLDivElement>()
  const noticeReveal = useReveal<HTMLElement>()
  const offlineNotice = usePresence(offline && open)
  const pendingNotice = usePresence(!!pending && !busy && !finishOpen)
  const conflictNotice = usePresence(conflict)
  const setFocusPanel = useCallback(
    (node: HTMLElement | null) => {
      focusPanel.current = node
      const cleanup = sessionReveal(node)
      return () => {
        cleanup?.()
        focusPanel.current = null
      }
    },
    [sessionReveal],
  )
  const setLineup = useCallback(
    (node: HTMLElement | null) => {
      lineup.current = node
      const cleanup = lineupReveal(node)
      return () => {
        cleanup?.()
        lineup.current = null
      }
    },
    [lineupReveal],
  )
  const stepTransition = useRef<ReturnType<Document['startViewTransition']> | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const alerted = useRef(new Set<string>())
  const request = useRef<AbortController | null>(null)
  const effectiveNow = Date.parse(session.serverNow) + now - live.receivedAt
  const clock = () => Date.parse(session.serverNow) + nowMs() - live.receivedAt
  const all = session.exercises.flatMap((exercise) =>
    exercise.sets.map((set) => ({ exercise, set })),
  )
  const current =
    all.find(({ set }) => set.status === 'RUNNING') ??
    all.find(({ set }) => set.status === 'PENDING')
  const activeExerciseId = open ? current?.exercise.id : undefined
  const [expansion, setExpansion] = useState<{
    activeId?: string
    overrides: Record<string, boolean>
  }>(() => ({ activeId: activeExerciseId, overrides: {} }))
  if (expansion.activeId !== activeExerciseId) {
    const overrides = { ...expansion.overrides }
    if (activeExerciseId) delete overrides[activeExerciseId]
    setExpansion({ activeId: activeExerciseId, overrides })
  }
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
  const restSet = rest
    ? all.find(({ set }) => set.status === 'PENDING' && set.id !== completing?.set.id)?.set
    : undefined
  const restStarting = busy && pending?.action === 'START_SET' && pending.setId === restSet?.id
  const restLabel =
    restSeconds === undefined
      ? ''
      : restSeconds < 0
        ? t(($) => $.nextSetLate, { time: shortTimerLabel(restSeconds) })
        : t(($) => $.nextSetIn, { time: shortTimerLabel(restSeconds) })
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
    open &&
    all.some(
      ({ set }) =>
        (set.status === 'PENDING' || set.status === 'RUNNING') && drafts[set.id] !== undefined,
    )
  usePageExitWarning(
    !!pending || unsavedInput || (open && notes !== session.notes),
    t(($) => $.notSavedWarning),
  )

  useEffect(() => {
    if (!open) return
    const interval = window.setInterval(() => setNow(nowMs()), 250)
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
              next.version >= old.session.version ? { session: next, receivedAt: nowMs() } : old,
            )
            setNow(nowMs())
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
        setLive({ session: next, receivedAt: nowMs() })
        setNow(nowMs())
        if (next.status !== session.status) updateCurrentWorkout(next)
        setPending(undefined)
        setBusy(false)
        if (['FINISH', 'END_EARLY', 'ABANDON'].includes(command.action)) setFinishOpen(false)
      })
      if (phaseChanged && !finishOpen) {
        const heading = focusPanel.current?.querySelector<HTMLElement>('#workout-focus-title')
        const field = lineup.current?.querySelector<HTMLElement>(
          '[data-current] button[aria-haspopup="dialog"]:not(:disabled)',
        )
        const target =
          command.action === 'START_SET' || command.action === 'RESUME'
            ? (field ?? heading)
            : heading
        target?.focus({ preventScroll: true })
      }
      if (
        ['REMOVE_SET', 'REMOVE_EXERCISE'].includes(command.action) &&
        document.activeElement === document.body
      ) {
        const target =
          lineup.current?.querySelector<HTMLElement>(
            '[data-current] button[aria-haspopup="dialog"]:not(:disabled)',
          ) ??
          lineup.current?.querySelector<HTMLElement>('[data-active] > summary') ??
          lineup.current?.querySelector<HTMLElement>('summary') ??
          focusPanel.current?.querySelector<HTMLElement>('#workout-focus-title')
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

  async function refreshLatest(controller: AbortController) {
    try {
      const latest = await requestJson<Session>(workoutPath(session.id), {
        signal: controller.signal,
      })
      if (!controller.signal.aborted) {
        setLive({ session: latest, receivedAt: nowMs() })
        setNow(nowMs())
        updateCurrentWorkout(latest)
        setConflict(true)
        if (!['IN_PROGRESS', 'PAUSED'].includes(latest.status)) setFinishOpen(false)
      }
    } catch (loadError: unknown) {
      if (!controller.signal.aborted)
        toast.showError({ id: 'training-sync', error: describeError(loadError) })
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
        if (error.status === 409) await refreshLatest(controller)
      }
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted && !confirmed) setBusy(false)
    }
  }

  async function performSet(set: WorkoutSet, values: Values) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setConflict(false)
    setDrafts((old) => ({ ...old, [set.id]: values }))
    let started: Session | null = null
    let pendingCommand: Command
    let confirmed = false
    try {
      let base = session
      if (set.status === 'PENDING') {
        pendingCommand = {
          ...stamp(session.version, clock()),
          action: 'START_SET',
          setId: set.id,
        }
        setPending(pendingCommand)
        base = await write<Session>(
          workoutPath(session.id) + '/commands',
          'POST',
          pendingCommand,
          controller.signal,
        )
        if (controller.signal.aborted) return
        started = base
      }
      pendingCommand = {
        ...stamp(base.version, clock()),
        action: 'COMPLETE_SET',
        setId: set.id,
        values,
      }
      setPending(pendingCommand)
      const next = await write<Session>(
        workoutPath(session.id) + '/commands',
        'POST',
        pendingCommand,
        controller.signal,
      )
      if (!controller.signal.aborted) {
        showSession(next, pendingCommand)
        confirmed = true
      }
    } catch (error: unknown) {
      if (controller.signal.aborted) return
      if (started) {
        setLive({ session: started, receivedAt: nowMs() })
        setNow(nowMs())
      }
      toast.showError({ id: 'training-command', error: describeError(error), context: 'save' })
      if (error instanceof ApiError && error.status < 500) {
        setPending(undefined)
        if (error.status === 409) await refreshLatest(controller)
      }
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted && !confirmed) setBusy(false)
    }
  }

  function act(fields: Omit<Command, 'version' | 'operationId' | 'occurredAt'>) {
    if (pending || request.current) return
    void perform({
      ...stamp(session.version, clock()),
      ...fields,
    })
  }

  function complete(set: WorkoutSet) {
    if (busy || pending || paused || current?.set.id !== set.id) return
    void performSet(set, drafts[set.id] ?? set.target)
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

  function setValue(setId: string, values: Values) {
    setDrafts((old) => ({ ...old, [setId]: values }))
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
  const timer = !open
    ? elapsed
    : current?.set.status === 'RUNNING' && current.set.startedAt
      ? activeSeconds(current.set.startedAt, effectiveNow, session.pauses)
      : elapsed

  return (
    <>
      <PageHeader
        back={
          <BackLink
            to={open ? '/training' : historyReturnTo(params.get('returnTo'))}
            label={open ? t(($) => $.back) : t(($) => $.history)}
          />
        }
        title={session.name}
        description={t(($) => $.statuses[session.status])}
        actions={
          open &&
          jio.aiEnabled && (
            <Button
              className={styles.quietButton}
              motion="rise"
              disabled={busy || !!pending}
              onClick={() => jio.newTask({ workoutId: session.id })}
            >
              {jioText(($) => $.adjust)}
            </Button>
          )
        }
      />

      <section
        ref={setFocusPanel}
        className={styles.sessionBar}
        aria-labelledby="workout-focus-title"
      >
        <div className={styles.sessionMain}>
          <div className={styles.timerBlock}>
            <span className={styles.phaseLabel} data-active={(open && !paused) || undefined}>
              {phaseLabel}
            </span>
            {!(open && rest) && (
              <strong role="timer" aria-live="off">
                {timerLabel(timer)}
              </strong>
            )}
          </div>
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
            </dl>
          </section>
          {open && (
            <div className={styles.focusControls}>
              <Button
                className={styles.soundButton}
                aria-label={t(($) => $.sound)}
                aria-pressed={sound}
                onClick={() => void enableSound(!sound)}
              >
                <WorkoutIcon kind={sound ? 'sound' : 'muted'} />
              </Button>
              <LoadingButton
                className={styles.quietButton}
                busy={busy && pending?.action === (paused ? 'RESUME' : 'PAUSE')}
                busyLabel={t(($) => $.saving)}
                disabled={busy || !!pending}
                onClick={() => act({ action: paused ? 'RESUME' : 'PAUSE' })}
              >
                {paused ? t(($) => $.resume) : t(($) => $.pause)}
              </LoadingButton>
            </div>
          )}
        </div>

        <div className={styles.currentLine}>
          <div className={styles.currentTitle}>
            <h2 id="workout-focus-title" tabIndex={-1}>
              {open && current
                ? exerciseName(current.exercise, getLocale())
                : open
                  ? t(($) => $.allSetsHandled)
                  : t(($) => $.statuses[session.status])}
            </h2>
            {current && open && (
              <span>
                {t(($) => $.setOf, {
                  number: current.set.position + 1,
                  total: current.exercise.sets.length,
                })}
              </span>
            )}
          </div>
          <div className={styles.progressTrack}>
            <progress
              className={styles.sessionProgress}
              max={all.length || 1}
              value={settled}
              aria-label={t(($) => $.processedSets, { count: settled, total: all.length })}
            />
            <span>
              {t(($) => $.remainingCount, { count: all.length - settled })}
              {skipped > 0 && ' · ' + t(($) => $.skippedSets, { count: skipped })}
            </span>
          </div>
          {open && !paused && current?.set.status === 'PENDING' && (
            <LoadingButton
              className={styles.barAction}
              busy={busy && pending?.action === 'START_SET'}
              busyLabel={t(($) => $.saving)}
              disabled={frozen}
              onClick={() => act({ action: 'START_SET', setId: current.set.id })}
            >
              <ArrowButtonContent
                direction="right"
                label={rest ? t(($) => $.nextSet) : t(($) => $.startSet)}
              />
            </LoadingButton>
          )}
          {open && !current && !paused && (
            <LoadingButton
              className={styles.barAction}
              busy={busy && pending?.action === 'FINISH'}
              busyLabel={t(($) => $.saving)}
              disabled={frozen}
              onClick={() => finish('FINISH')}
            >
              {t(($) => $.finish)}
            </LoadingButton>
          )}
        </div>
        <p className={styles.timerHint}>
          {pendingRest
            ? t(($) => $.restPreviewHint)
            : !open
              ? t(($) => $.readOnlyHint)
              : paused
                ? t(($) => $.pausedHint)
                : rest
                  ? t(($) => $.restTarget, { seconds: rest.targetSeconds })
                  : current?.set.status === 'RUNNING'
                    ? t(($) => $.recordActualHint)
                    : current
                      ? t(($) => $.readySetHint)
                      : t(($) => $.allSetsHandledHint)}
        </p>
      </section>

      {offlineNotice.mounted && (
        <p
          ref={noticeReveal}
          className={styles.notice}
          role="status"
          data-closing={offlineNotice.closing || undefined}
          inert={offlineNotice.closing}
        >
          {t(($) => $.offline)}
        </p>
      )}
      {pendingNotice.mounted && (
        <div
          ref={noticeReveal}
          className={styles.notice}
          role="status"
          data-closing={pendingNotice.closing || undefined}
          inert={pendingNotice.closing}
        >
          <p>{t(($) => $.unsaved)}</p>
          <LoadingButton
            busy={busy}
            busyLabel={t(($) => $.saving)}
            onClick={() => {
              if (pending) void perform(pending)
            }}
          >
            {t(($) => $.retrySave)}
          </LoadingButton>
        </div>
      )}
      {conflictNotice.mounted && (
        <p
          ref={noticeReveal}
          className={styles.notice}
          role="status"
          data-closing={conflictNotice.closing || undefined}
          inert={conflictNotice.closing}
        >
          {t(($) => $.conflict)}
        </p>
      )}

      <section ref={setLineup} className={styles.lineup} aria-labelledby="workout-lineup-title">
        <div className={styles.sectionHeading}>
          <h2 id="workout-lineup-title">{t(($) => $.workoutLineup)}</h2>
          <span>{t(($) => $.workoutExerciseCount, { count: session.exercises.length })}</span>
        </div>
        <ol className={styles.exerciseList}>
          {session.exercises.map((exercise, index) => {
            const isActive = open && current?.exercise.id === exercise.id
            const handled = exercise.sets.filter(
              (set) => !['PENDING', 'RUNNING'].includes(set.status),
            ).length
            const valueLabels = {
              reps: t(($) => $.reps),
              weight:
                exercise.recordType === 'ASSISTED_REPS'
                  ? t(($) => $.assistance)
                  : t(($) => $.weight),
              durationSeconds: t(($) => $.duration),
              distanceMeters: t(($) => $.distance),
            }
            const valueUnits = {
              reps: t(($) => $.times),
              weight: t(($) => $.kg),
              durationSeconds: t(($) => $.seconds),
              distanceMeters: t(($) => $.meters),
            }
            const fields = valueFields(exercise.recordType)
            const expanded = expansion.overrides[exercise.id] ?? (isActive || !open)
            const exerciseActions = [
              ...(isActive && !paused
                ? [
                    {
                      label: t(($) => $.skipExercise),
                      command: { action: 'SKIP_EXERCISE' as const, exerciseId: exercise.id },
                    },
                  ]
                : []),
              ...(exercise.sets.every((set) => set.status === 'PENDING')
                ? [
                    {
                      label: t(($) => $.removeExercise),
                      danger: true,
                      command: { action: 'REMOVE_EXERCISE' as const, exerciseId: exercise.id },
                    },
                  ]
                : []),
            ]
            return (
              <li key={exercise.id} className={styles.exerciseItem}>
                <details
                  className={styles.exerciseBlock}
                  open={expanded}
                  data-active={isActive || undefined}
                  onToggle={(event) => {
                    const next = event.currentTarget.open
                    if (next === expanded) return
                    setExpansion((old) => ({
                      ...old,
                      overrides: { ...old.overrides, [exercise.id]: next },
                    }))
                  }}
                >
                  <summary
                    className={styles.exerciseSummary}
                    data-menu={(open && exerciseActions.length > 0) || undefined}
                  >
                    <span className={styles.exerciseIdentity}>
                      {exercise.snapshot.thumbnail && (
                        <img
                          className={styles.exerciseThumb}
                          src={exercise.snapshot.thumbnail}
                          alt=""
                          loading="lazy"
                        />
                      )}
                      <span className={styles.exerciseName}>
                        <strong>{exerciseName(exercise, getLocale())}</strong>
                        <span className={styles.exerciseMeta}>
                          <span className={styles.exerciseIndex} aria-hidden="true">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span>
                            {t(($) => $.processedSets, {
                              count: handled,
                              total: exercise.sets.length,
                            })}
                          </span>
                          {isActive && (
                            <span className={styles.activeBadge}>
                              {t(($) => $.currentExercise)}
                            </span>
                          )}
                        </span>
                      </span>
                    </span>
                    <WorkoutIcon kind="chevron" className={styles.chevron} />
                  </summary>
                  <div className={styles.exerciseBody}>
                    {exercise.snapshot.provenance && (
                      <ButtonLink
                        className={styles.sourceLink}
                        to={'/exercises/' + exercise.exerciseId + '/source'}
                      >
                        {t(($) => $.copiedFrom, {
                          name: exercise.snapshot.provenance.copiedFromName,
                        })}
                      </ButtonLink>
                    )}
                    {exercise.notes && <p className={styles.muted}>{exercise.notes}</p>}
                    <div className={styles.setHeader} aria-hidden="true">
                      <span>{t(($) => $.reading.setColumn)}</span>
                      <div
                        className={styles.logFields}
                        data-single={fields.length === 1 || undefined}
                      >
                        {fields.map((field) => (
                          <span key={field}>
                            {valueLabels[field]}{' '}
                            <span className={styles.columnUnit}>{valueUnits[field]}</span>
                          </span>
                        ))}
                      </div>
                      <span>{t(($) => $.setActionsColumn)}</span>
                    </div>
                    <ol className={styles.setRows}>
                      {exercise.sets.map((set) => {
                        const editable =
                          open && (set.status === 'PENDING' || set.status === 'RUNNING')
                        const isCurrent = open && current?.set.id === set.id
                        const isRestRow = restSet?.id === set.id
                        const saving = busy && pending?.setId === set.id
                        const value = editable ? (drafts[set.id] ?? set.target) : set.actual
                        return (
                          <li key={set.id}>
                            <form
                              className={styles.setRow}
                              role="group"
                              data-state={set.status}
                              data-current={isCurrent || undefined}
                              aria-label={t(($) => $.set, { number: set.position + 1 })}
                              onSubmit={(event) => {
                                event.preventDefault()
                                if (event.currentTarget.reportValidity()) complete(set)
                              }}
                            >
                              <span className={styles.setIndex} aria-hidden="true">
                                {String(set.position + 1).padStart(2, '0')}
                              </span>
                              <div
                                className={styles.logFields}
                                data-single={fields.length === 1 || undefined}
                              >
                                {fields.map((field) => {
                                  const limits = valueFieldLimits(field)
                                  return editable ? (
                                    <WorkoutValueField
                                      key={field}
                                      label={valueLabels[field]}
                                      contextLabel={t(($) => $.setValueLabel, {
                                        number: set.position + 1,
                                        field: valueLabels[field],
                                      })}
                                      unit={valueUnits[field]}
                                      value={value[field]}
                                      min={limits.min}
                                      max={limits.max}
                                      step={limits.step}
                                      disabled={frozen}
                                      onChange={(next) =>
                                        setValue(set.id, { ...value, [field]: next })
                                      }
                                    />
                                  ) : (
                                    <div
                                      className={styles.readValue}
                                      key={field}
                                      role="group"
                                      aria-label={`${valueLabels[field]} ${valueUnits[field]}`}
                                    >
                                      <strong>{value[field] ?? '—'}</strong>
                                      <span>
                                        {t(($) => $.target)} {set.target[field] ?? '—'}
                                      </span>
                                    </div>
                                  )
                                })}
                              </div>
                              <div className={styles.rowActions}>
                                {set.status === 'COMPLETED' && (
                                  <>
                                    <span className={styles.doneMark} aria-hidden="true">
                                      <WorkoutIcon kind="check" />
                                    </span>
                                    <span className={styles.srOnly}>
                                      {t(($) => $.setStatuses[set.status])}
                                    </span>
                                  </>
                                )}
                                {(set.status === 'SKIPPED' || set.status === 'UNFINISHED') && (
                                  <span className={styles.rowState} data-state={set.status}>
                                    {t(($) => $.setStatuses[set.status])}
                                  </span>
                                )}
                                {isRestRow && restSeconds !== undefined && (
                                  <RestCountdown
                                    seconds={restSeconds}
                                    targetSeconds={rest?.targetSeconds ?? 0}
                                    busy={restStarting}
                                    disabled={frozen}
                                    label={restLabel}
                                    onClick={() => act({ action: 'START_SET', setId: set.id })}
                                  />
                                )}
                                {isCurrent && !paused && !isRestRow && (
                                  <Button
                                    type="submit"
                                    className={styles.doneButton}
                                    disabled={frozen}
                                    aria-busy={saving || undefined}
                                    aria-label={t(($) => $.completeSet)}
                                  >
                                    <WorkoutIcon kind="check" />
                                    {saving && (
                                      <span
                                        className={`${styles.spinner} ${styles.doneSpinner}`}
                                        aria-hidden="true"
                                      />
                                    )}
                                  </Button>
                                )}
                                {saving && !isRestRow && (
                                  <span className={styles.srOnly} role="status">
                                    {t(($) => $.saving)}
                                  </span>
                                )}
                                {editable &&
                                  (set.status === 'PENDING' || (isCurrent && !paused)) && (
                                    <div className={styles.rowMenu}>
                                      <WorkoutActions
                                        label={t(($) => $.workoutSetActions, {
                                          number: set.position + 1,
                                        })}
                                        disabled={frozen}
                                        actions={[
                                          ...(isCurrent && !paused
                                            ? [
                                                {
                                                  label: t(($) => $.skipSet),
                                                  command: {
                                                    action: 'SKIP_SET' as const,
                                                    setId: set.id,
                                                  },
                                                },
                                              ]
                                            : []),
                                          ...(set.status === 'PENDING'
                                            ? [
                                                {
                                                  label: t(($) => $.removeSetLabel, {
                                                    number: set.position + 1,
                                                  }),
                                                  danger: true,
                                                  disabled: exercise.sets.length <= 1,
                                                  command: {
                                                    action: 'REMOVE_SET' as const,
                                                    setId: set.id,
                                                  },
                                                },
                                              ]
                                            : []),
                                        ]}
                                        onSelect={act}
                                      />
                                    </div>
                                  )}
                              </div>
                            </form>
                          </li>
                        )
                      })}
                    </ol>
                    {open && (
                      <Button
                        className={styles.quietButton}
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
                        <AddIcon />
                      </Button>
                    )}
                    <Teaching exercise={exercise} />
                  </div>
                </details>
                {open && exerciseActions.length > 0 && (
                  <div className={styles.exerciseMenu}>
                    <WorkoutActions
                      label={t(($) => $.workoutExerciseActions, {
                        name: exerciseName(exercise, getLocale()),
                      })}
                      disabled={frozen}
                      actions={exerciseActions}
                      onSelect={act}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ol>
        {open && (
          <details className={styles.disclosure}>
            <summary className={disclosureStyles.trigger}>
              <DisclosureLabel>{t(($) => $.addExercise)}</DisclosureLabel>
            </summary>
            <ExercisePicker
              onSelect={addExercise}
              disabled={frozen || session.exercises.length >= 50}
            />
          </details>
        )}
      </section>

      <div ref={recordsReveal} className={styles.records}>
        <details className={styles.disclosure}>
          <summary className={disclosureStyles.trigger}>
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
          <summary className={disclosureStyles.trigger}>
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
          <summary className={disclosureStyles.trigger}>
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
        {open && (
          <details className={styles.disclosure}>
            <summary className={disclosureStyles.trigger}>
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

function WorkoutValueField({
  label,
  contextLabel,
  unit,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string
  contextLabel: string
  unit: string
  value: number | null
  min: number
  max: number
  step: number
  disabled: boolean
  onChange: (value: number | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const editor = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    if (editing || !restoreFocus.current) return
    restoreFocus.current = false
    trigger.current?.focus({ preventScroll: true })
  }, [editing])
  if (!editing)
    return (
      <button
        ref={trigger}
        type="button"
        className={styles.valueTrigger}
        data-empty={value === null ? '' : undefined}
        disabled={disabled}
        aria-label={`${contextLabel} ${value ?? '—'} ${unit}`}
        aria-haspopup="dialog"
        onClick={() => setEditing(true)}
      >
        <strong>{value ?? '—'}</strong>
      </button>
    )
  return (
    <div ref={editor} className={styles.valueEditor}>
      <NumberField
        autoOpen
        compact
        label={label}
        aria-label={contextLabel}
        unit={unit}
        value={value ?? ''}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(next) => onChange(next === '' ? null : Number(next))}
        onOpenChange={(open) => {
          if (open) return
          const active = document.activeElement
          restoreFocus.current =
            !active || active === document.body || !!editor.current?.contains(active)
          setEditing(false)
        }}
      />
    </div>
  )
}

function RestCountdown({
  seconds,
  targetSeconds,
  busy,
  disabled,
  label,
  onClick,
}: {
  seconds: number
  targetSeconds: number
  busy: boolean
  disabled: boolean
  label: string
  onClick: () => void
}) {
  const progress = targetSeconds > 0 ? Math.min(1, Math.max(0, seconds) / targetSeconds) : 0
  return (
    <Button
      className={`${styles.restButton}${seconds < 0 ? ' ' + styles.overtime : ''}`}
      aria-busy={busy}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <svg className={styles.restRing} viewBox="0 0 44 44" aria-hidden="true">
        <circle className={styles.restRingTrack} cx="22" cy="22" r="19.5" />
        <circle
          className={styles.restRingValue}
          cx="22"
          cy="22"
          r="19.5"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - progress}
        />
      </svg>
      {busy ? (
        <span className={`${styles.spinner} ${styles.restSpinner}`} aria-hidden="true" />
      ) : (
        <strong aria-hidden="true">{shortTimerLabel(seconds)}</strong>
      )}
    </Button>
  )
}

function WorkoutIcon({
  kind,
  className,
}: {
  kind: 'check' | 'chevron' | 'sound' | 'muted'
  className?: string
}) {
  return (
    <svg
      className={`${styles.icon}${className ? ' ' + className : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === 'check' && <path d="m5 12.5 4.5 4.5L19 7.5" />}
      {kind === 'chevron' && <path d="m7 9.5 5 5 5-5" />}
      {(kind === 'sound' || kind === 'muted') && <path d="m11 5-5 4H3v6h3l5 4V5Z" />}
      {kind === 'sound' && <path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />}
      {kind === 'muted' && <path d="m16 9 5 6m0-6-5 6" />}
    </svg>
  )
}

function Teaching({ exercise }: { exercise: WorkoutItem }) {
  const { t } = useTranslation('training')
  const snapshot = exercise.snapshot
  const instructions = exerciseLines(exercise, 'instructions', getLocale())
  return (
    <details className={styles.disclosure}>
      <summary className={disclosureStyles.trigger}>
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
      {instructions.length > 0 && (
        <ol>
          {instructions.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ol>
      )}
      <Link to={'/exercises/' + exercise.exerciseId}>{exerciseName(exercise, getLocale())}</Link>
    </details>
  )
}
