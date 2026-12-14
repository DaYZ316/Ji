import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useJio } from '@/shared/jio/context'
import { useAiEdit } from '@/shared/jio/aiEdit/context'
import { workoutRoute } from '@/shared/training/currentWorkout'
import { Shell } from '@/shared/layout/Shell'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  buildPlanLinkedDaysMap,
  currentScheduleTimeZone,
  dayOfWeekKey,
  type WeeklyScheduleView,
  weeklySchedulePath,
} from '@/shared/training/weeklySchedule'
import { type Plan, type PlanSummary, type Stamp, planPath, stamp, write } from './api'
import { showAiPlanEntry } from './aiPlanEntry'
import { historyLocation, trainingHistoryAnchor } from './historyCalendar'
import { PlanActions } from './PlanActions'
import { PlanPreview, PreviewSkeleton } from './PlanPreview'
import { legacyPlanLocation, planDetailRoute, planPreviewLocation } from './planRoutes'
import { type QuickLogPlan, QuickLogWorkoutDialog } from './QuickLogWorkoutDialog'
import { TrainingHistory } from './TrainingHistory'
import { WeeklyScheduleSection } from './WeeklyScheduleSection'
import { usePlanWorkout } from './usePlanWorkout'
import { useTrainingResource } from './useTrainingResource'
import emptyStyles from './Training.module.css'
import styles from './TrainingPage.module.css'

const scheduleHash = '#schedule'

function trackPlanActions(actions: HTMLDivElement | null) {
  const row = actions?.parentElement
  if (!actions || !row) return

  const syncPointerAvailability = (event?: TransitionEvent) => {
    if (event && (event.target !== row || event.propertyName !== 'grid-template-columns')) return
    const expanded =
      getComputedStyle(row).getPropertyValue('--plan-actions-expanded').trim() === '1'
    const splitting = row
      .getAnimations()
      .some(
        (animation) =>
          'transitionProperty' in animation &&
          animation.transitionProperty === 'grid-template-columns' &&
          animation.playState !== 'finished',
      )
    actions.toggleAttribute('data-pointer-ready', expanded && !splitting)
  }

  const controller = new AbortController()
  for (const event of ['transitionrun', 'transitionend', 'transitioncancel'] as const) {
    row.addEventListener(event, syncPointerAvailability, { signal: controller.signal })
  }
  for (const event of ['pointerenter', 'pointerleave', 'focusin', 'focusout'] as const) {
    row.addEventListener(event, () => syncPointerAvailability(), { signal: controller.signal })
  }
  syncPointerAvailability()
  return () => controller.abort()
}

export function TrainingPage() {
  const { search } = useLocation()
  const detail = legacyPlanLocation(search)
  return detail ? <Navigate to={detail} replace /> : <TrainingWorkspace />
}

function TrainingWorkspace() {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const jio = useJio()
  const aiEdit = useAiEdit()
  const plans = useTrainingResource<PlanSummary[]>(planPath())
  const schedule = useTrainingResource<WeeklyScheduleView>(
    weeklySchedulePath(currentScheduleTimeZone()),
  )
  const workout = usePlanWorkout(() => {
    toast.show({
      id: 'training-finish-current-first',
      tone: 'warning',
      title: (
        <LocalizedText ns="training">
          {(translate) => translate(($) => $.finishCurrentFirst)}
        </LocalizedText>
      ),
    })
  })
  const headerReveal = useReveal<HTMLElement>()
  const planHeadingReveal = useReveal<HTMLElement>()
  const listReveal = useReveal<HTMLUListElement>()
  const mobile = useIsMobile()
  const [pending, setPending] = useState<{ id: string; action: 'copy' | 'delete' }>()
  const [deleteTarget, setDeleteTarget] = useState<PlanSummary>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [quickLogState, setQuickLogState] = useState<{
    open: boolean
    plan?: QuickLogPlan
    initialDate?: string
    stayInHistory?: boolean
  }>({ open: false })
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const plansSection = useRef<HTMLElement>(null)
  const activePlanLink = useRef<HTMLAnchorElement>(null)
  const attempts = useRef(new Map<string, Stamp>())
  const refocus = useRef<{ id?: string; previous: PlanSummary[] | undefined }>(null)
  const list = plans.data ?? []
  const linkedDaysMap = buildPlanLinkedDaysMap(schedule.data)
  const hasNoPlans = plans.data?.length === 0
  const atCapacity = list.length >= 10
  const historyHash = '#' + trainingHistoryAnchor
  const historyVisible = hash === historyHash
  const scheduleVisible = hash === scheduleHash
  const currentView = historyVisible ? 'history' : scheduleVisible ? 'schedule' : 'plans'
  const enteredOnSubView = useRef(historyVisible || scheduleVisible)
  const previewId = new URLSearchParams(search).get('preview')
  const selected = list.find((plan) => plan.id === previewId) ?? list[0]
  const selectedId = selected?.id
  const showPreview = !mobile && (!!selected || !plans.loaded)

  useEffect(() => {
    const onSchedule = () => {
      plans.refresh()
      schedule.refresh()
    }
    window.addEventListener('ji:schedule-updated', onSchedule)
    return () => window.removeEventListener('ji:schedule-updated', onSchedule)
  }, [plans, schedule])

  useLayoutEffect(() => {
    if (enteredOnSubView.current) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  useLayoutEffect(() => {
    if (historyVisible || scheduleVisible || !selectedId) return
    const row = activePlanLink.current?.closest('li')
    const roster = row?.parentElement
    if (!row || !roster || roster.scrollWidth <= roster.clientWidth) return
    const { left, right } = row.getBoundingClientRect()
    const viewport = roster.getBoundingClientRect()
    if (left < viewport.left || right > viewport.right) roster.scrollLeft += left - viewport.left
  }, [historyVisible, scheduleVisible, selectedId])

  useEffect(() => {
    const dialog = deleteDialog.current
    if (!deleteOpen || !dialog) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [deleteOpen])

  useEffect(() => {
    const target = refocus.current
    if (!target || target.previous === plans.data || workout.busy) return
    refocus.current = null
    const section = plansSection.current
    const active = document.activeElement
    if (active !== document.body && !section?.contains(active)) return
    const row = target.id ? document.getElementById('training-plan-' + target.id) : null
    const fallback = document.getElementById(
      plans.data?.length === 0 ? 'empty-plans-title' : 'training-plans-title',
    )
    const destination = row ?? fallback
    destination?.focus()
  }, [plans.data, workout.busy])

  function operation(key: string, version: number) {
    const attempt = attempts.current.get(key) ?? stamp(version)
    attempts.current.set(key, attempt)
    return attempt
  }

  function copy(plan: PlanSummary) {
    if (workout.busy || atCapacity) return Promise.resolve()
    setPending({ id: plan.id, action: 'copy' })
    const key = 'copy:' + plan.id + ':' + plan.version
    return workout.run(
      (signal) =>
        write<Plan>(planPath(plan.id) + '/copy', 'POST', operation(key, plan.version), signal),
      (copied) => {
        attempts.current.delete(key)
        refocus.current = { id: copied.id, previous: plans.data }
        void navigate(planPreviewLocation(copied.id, search), {
          replace: true,
          preventScrollReset: true,
        })
        plans.refresh()
      },
    )
  }

  function remove(plan: PlanSummary) {
    if (workout.busy || !deleteOpen) return Promise.resolve()
    setPending({ id: plan.id, action: 'delete' })
    const key = 'delete:' + plan.id + ':' + plan.version
    const index = list.findIndex((item) => item.id === plan.id)
    const neighbour = list[index + 1] ?? list[index - 1]
    return workout.run(
      (signal) => write<void>(planPath(plan.id), 'DELETE', operation(key, plan.version), signal),
      () => {
        attempts.current.delete(key)
        setDeleteOpen(false)
        toast.show({
          id: 'training-plan-deleted',
          tone: 'success',
          title: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.deletedPlan, { name: plan.name })}
            </LocalizedText>
          ),
        })
        refocus.current = { id: neighbour?.id, previous: plans.data }
        if (selected?.id === plan.id)
          void navigate(planPreviewLocation(neighbour?.id, search), {
            replace: true,
            preventScrollReset: true,
          })
        plans.refresh()
        schedule.refresh()
      },
    )
  }

  const activeWorkout = workout.activeWorkout
  const showNewPlan = currentView === 'plans' && list.length > 0
  const plansPending = currentView === 'plans' && !plans.loaded
  const showExercisesLink = !mobile || currentView === 'plans'
  const mobileHeaderEmpty = mobile && currentView !== 'plans' && !activeWorkout

  const viewSwitchControl = (
    <SegmentedControl
      label={t(($) => $.title)}
      value={currentView}
      options={[
        { value: 'plans', label: t(($) => $.planView) },
        { value: 'schedule', label: t(($) => $.scheduleView) },
        { value: 'history', label: t(($) => $.historyView) },
      ]}
      onChange={(view) => {
        if (workout.busy) return
        const nextHash = view === 'history' ? historyHash : view === 'schedule' ? scheduleHash : ''
        void navigate({ search, hash: nextHash }, { preventScrollReset: true })
        if (mobile && window.scrollY > 80) {
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })
        }
      }}
    />
  )

  return (
    <Shell wide>
      {mobile && <div className={styles.mobileViewBar}>{viewSwitchControl}</div>}
      <header
        ref={headerReveal}
        className={styles.pageHeader}
        data-compact-empty={mobileHeaderEmpty || undefined}
      >
        <h1 className={styles.pageTitle}>{t(($) => $.title)}</h1>
        {!mobile && <div className={styles.viewSwitch}>{viewSwitchControl}</div>}
        {!mobileHeaderEmpty && (
          <div className={styles.headerActions}>
            {showExercisesLink && (
              <TextButtonLink className={styles.exercisesLink} to="/exercises">
                {common(($) => $.navigation.exercises)}
                <ArrowIcon direction="up-right" />
              </TextButtonLink>
            )}
            {activeWorkout ? (
              <ButtonLink
                width="auto"
                className={styles.resume}
                motion="sweep"
                to={workoutRoute(activeWorkout.id)}
                aria-label={[
                  t(($) => $.active),
                  activeWorkout.name,
                  activeWorkout.status === 'PAUSED' ? t(($) => $.paused) : t(($) => $.ongoing),
                  t(($) => $.continue),
                ].join(', ')}
              >
                <span className={styles.resumeText} aria-hidden="true">
                  <span className={styles.resumeHint}>{t(($) => $.active)}</span>
                  <span className={styles.resumeTitle}>{activeWorkout.name}</span>
                </span>
                <ArrowIcon direction="right" className={styles.resumeArrow} />
              </ButtonLink>
            ) : plansPending && showPreview ? (
              <span className={styles.headerPlanSkeleton}>
                <Skeleton />
              </span>
            ) : null}
            {plansPending && (
              <span className={styles.headerPlanSkeleton}>
                <Skeleton />
              </span>
            )}
            {showNewPlan && jio.aiEnabled && !atCapacity && (
              <ButtonLink
                variant="brand-outline"
                className={styles.aiPlanEntry}
                to="/training/plans/ai"
              >
                {t(($) => $.ai.guide.entry)}
                <ArrowIcon direction="up-right" />
              </ButtonLink>
            )}
            {showNewPlan &&
              (atCapacity ? (
                <Button className={styles.newPlan} disabled aria-describedby="plan-capacity-reason">
                  {t(($) => $.newPlan)}
                  <AddIcon />
                </Button>
              ) : (
                <ButtonLink
                  className={styles.newPlan}
                  to="/training/plans/new"
                  aria-disabled={workout.busy || undefined}
                  onClick={(event) => {
                    if (workout.busy) event.preventDefault()
                  }}
                >
                  {t(($) => $.newPlan)}
                  <AddIcon />
                </ButtonLink>
              ))}
          </div>
        )}
      </header>
      {historyVisible ? (
        <TrainingHistory
          plans={list}
          onQuickLog={(initialDate) =>
            setQuickLogState({ open: true, initialDate, stayInHistory: true })
          }
        />
      ) : scheduleVisible ? (
        <WeeklyScheduleSection
          plans={list}
          plansLoaded={!!plans.loaded}
          workout={workout}
          onPlansRefresh={plans.refresh}
          onQuickLog={(plan, initialDate) =>
            setQuickLogState({ open: true, plan, initialDate, stayInHistory: false })
          }
        />
      ) : (
        <div className={styles.workspace} data-preview={showPreview || undefined}>
          <section
            ref={plansSection}
            className={styles.plans}
            aria-labelledby="training-plans-title"
          >
            <header ref={planHeadingReveal} className={styles.planHeading}>
              <h2 id="training-plans-title" tabIndex={-1}>
                {t(($) => $.plans)}
              </h2>
              {list.length > 0 && (
                <p className={styles.capacity}>
                  <strong>{list.length}</strong> / 10 {t(($) => $.plansUnit)}
                </p>
              )}
              {plansPending && (
                <span className={styles.capacitySkeleton}>
                  <Skeleton />
                </span>
              )}
            </header>
            {atCapacity && (
              <p id="plan-capacity-reason" className={styles.notice}>
                {t(($) => $.capacityReached)}
              </p>
            )}
            {list.some((plan) => plan.exerciseCount > 0) && workout.reason && (
              <p id="plan-start-reason" className={styles.notice}>
                {workout.reason}
              </p>
            )}
            <LoadingRegion
              pending={!plans.loaded}
              label={t(($) => $.loadingPlans)}
              fallback={<PlanListSkeleton />}
            >
              {hasNoPlans && <EmptyPlans />}
              {list.length > 0 && (
                <ul ref={listReveal} className={styles.planList} role="list">
                  {list.map((plan) => {
                    const noExercises = plan.exerciseCount === 0
                    const emptyHint = 'empty-plan-' + plan.id
                    const action =
                      workout.busy && pending?.id === plan.id ? pending.action : undefined
                    return (
                      <li key={plan.id} className={styles.planRow}>
                        <Link
                          ref={plan.id === selectedId ? activePlanLink : undefined}
                          id={'training-plan-' + plan.id}
                          className={styles.planLink}
                          to={
                            mobile ? planDetailRoute(plan.id) : planPreviewLocation(plan.id, search)
                          }
                          replace={!mobile}
                          preventScrollReset={!mobile}
                          aria-current={!mobile && plan.id === selectedId ? 'true' : undefined}
                          aria-disabled={workout.busy || undefined}
                          onClick={(event) => {
                            if (workout.busy) event.preventDefault()
                          }}
                        >
                          <strong>{plan.name}</strong>
                          <span className={styles.planCount}>
                            {linkedDaysMap.has(plan.id)
                              ? linkedDaysMap
                                  .get(plan.id)!
                                  .map((dow) => t(($) => $.weekly.dayShort[dayOfWeekKey(dow)]))
                                  .join('·') +
                                ' · ' +
                                t(($) => $.planExerciseCount, { count: plan.exerciseCount })
                              : t(($) => $.planExerciseCount, { count: plan.exerciseCount })}
                          </span>
                        </Link>
                        <div ref={trackPlanActions} className={styles.planRowActions}>
                          <Button
                            type="button"
                            shape="circle"
                            className={styles.listStart}
                            disabled={workout.busy || !!workout.reason || noExercises}
                            aria-label={t(($) => $.startPlanByName, { name: plan.name })}
                            aria-describedby={
                              noExercises
                                ? emptyHint
                                : workout.reason
                                  ? 'plan-start-reason'
                                  : undefined
                            }
                            onClick={() => workout.start(plan)}
                          >
                            <svg
                              viewBox="0 0 32 32"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <g className={styles.startGlyph}>
                                <path
                                  className={styles.startGlyphBody}
                                  pathLength={1}
                                  d="m21 11.8-9.8-5.6a2.4 2.4 0 0 0-3.6 2.1v15.4a2.4 2.4 0 0 0 3.6 2.1l9.8-5.6"
                                />
                                <path
                                  className={styles.planIconAccent}
                                  pathLength={1}
                                  d="m21 11.8 3.5 2a2.5 2.5 0 0 1 0 4.4l-3.5 2"
                                />
                              </g>
                            </svg>
                          </Button>
                          <PlanActions
                            plan={plan}
                            busy={workout.busy}
                            pending={action}
                            atCapacity={atCapacity}
                            onQuickLog={() =>
                              setQuickLogState({ open: true, plan, stayInHistory: false })
                            }
                            onAiEdit={
                              (jio.fastAiEnabled ?? jio.aiEnabled)
                                ? (anchorEl) =>
                                    aiEdit.openForTarget({
                                      targetType: 'TRAINING_PLAN',
                                      targetId: plan.id,
                                      targetName: plan.name,
                                      anchorEl,
                                    })
                                : undefined
                            }
                            onCopy={() => copy(plan)}
                            onDelete={() => {
                              if (workout.busy) return
                              setDeleteTarget(plan)
                              setDeleteOpen(true)
                            }}
                          />
                        </div>
                        {noExercises && (
                          <span id={emptyHint} hidden>
                            {t(($) => $.addExercisesFirst)}
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </LoadingRegion>
          </section>
          {showPreview &&
            (selected ? (
              <PlanPreview
                summary={selected}
                busy={workout.busy}
                onQuickLog={(plan) => setQuickLogState({ open: true, plan, stayInHistory: false })}
              />
            ) : (
              <PreviewSkeleton />
            ))}
        </div>
      )}
      <dialog
        ref={deleteDialog}
        className={styles.deleteDialog}
        aria-labelledby="plan-delete-title"
        aria-describedby="plan-delete-description plan-delete-name"
        onCancel={(event) => {
          event.preventDefault()
          if (!workout.busy) setDeleteOpen(false)
        }}
      >
        <h2 id="plan-delete-title">{t(($) => $.deletePlanTitle)}</h2>
        <p id="plan-delete-name" className={styles.deletePlanName}>
          {deleteTarget?.name}
        </p>
        <p id="plan-delete-description">
          {deleteTarget && linkedDaysMap.has(deleteTarget.id)
            ? t(($) => $.weekly.deletePlanLinkedWarning, {
                days: linkedDaysMap
                  .get(deleteTarget.id)!
                  .map((dow) => t(($) => $.weekly.days[dayOfWeekKey(dow)]))
                  .join('、'),
              })
            : t(($) => $.deleteConfirm)}
        </p>
        <div className={styles.deleteDialogActions}>
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            autoFocus
            disabled={workout.busy}
            onClick={() => setDeleteOpen(false)}
          >
            {common(($) => $.picker.cancel)}
          </Button>
          <LoadingButton
            type="button"
            variant="danger"
            busy={workout.busy && pending?.action === 'delete'}
            busyLabel={t(($) => $.deletingPlan)}
            disabled={workout.busy}
            onClick={() => {
              if (deleteTarget) void remove(deleteTarget)
            }}
          >
            {t(($) => $.delete)}
          </LoadingButton>
        </div>
      </dialog>
      <ConfirmDialog
        open={workout.confirmOpen}
        busy={workout.busy && !!workout.starting}
        title={t(($) => $.startConfirmTitle)}
        description={
          workout.confirmPlan
            ? t(($) => $.startConfirmDescription, { name: workout.confirmPlan.name })
            : ''
        }
        confirmLabel={t(($) => $.start)}
        busyLabel={t(($) => $.startingWorkout)}
        onCancel={workout.cancelStart}
        onConfirm={workout.confirmStart}
      />
      <QuickLogWorkoutDialog
        key={quickLogState.open ? 'quick-log-open' : 'quick-log-closed'}
        open={quickLogState.open}
        plan={quickLogState.plan}
        plans={list}
        initialDate={quickLogState.initialDate}
        onClose={() => setQuickLogState((prev) => ({ ...prev, open: false }))}
        onSuccess={(session, date) => {
          const stay = quickLogState.stayInHistory
          setQuickLogState((prev) => ({ ...prev, open: false }))
          if (!stay) {
            const returnTo = historyLocation(date.slice(0, 7), date, 0)
            void navigate(
              workoutRoute(session.id) + '?' + new URLSearchParams({ returnTo }).toString(),
            )
          }
        }}
      />
    </Shell>
  )
}

function EmptyPlans() {
  const { t } = useTranslation('training')
  const jio = useJio()
  const reveal = useReveal<HTMLDivElement>()
  return (
    <div ref={reveal} className={emptyStyles.emptyPlans}>
      <svg
        className={emptyStyles.emptyPlansIcon}
        viewBox="0 0 120 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path className={emptyStyles.bar} d="M8 32h104" />
        <g className={emptyStyles.plateLeft}>
          <rect className={emptyStyles.plateInner} x="34" y="12" width="8" height="40" rx="3" />
          <rect className={emptyStyles.plateOuter} x="25" y="19" width="7" height="26" rx="3" />
        </g>
        <g className={emptyStyles.plateRight}>
          <rect className={emptyStyles.plateInner} x="78" y="12" width="8" height="40" rx="3" />
          <rect className={emptyStyles.plateOuter} x="88" y="19" width="7" height="26" rx="3" />
        </g>
      </svg>
      <h3 id="empty-plans-title" tabIndex={-1}>
        {t(($) => $.emptyPlans)}
      </h3>
      <p>{t(($) => $.emptyPlansDescription)}</p>
      <div className={emptyStyles.emptyPlansActions}>
        <ButtonLink to="/training/plans/new">
          {t(($) => $.createFirstPlan)}
          <AddIcon />
        </ButtonLink>
        {showAiPlanEntry && jio.aiEnabled && (
          <TextButtonLink tone="brand" to="/training/plans/ai">
            {t(($) => $.emptyPlansAi)}
            <ArrowIcon direction="up-right" />
          </TextButtonLink>
        )}
      </div>
    </div>
  )
}

function PlanListSkeleton() {
  const reveal = useReveal<HTMLUListElement>()
  return (
    <ul ref={reveal} className={styles.planList} aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <li key={row} className={styles.planRow} data-placeholder={row === 0 ? 'selected' : ''}>
          <div className={styles.planTextSkeleton}>
            <Skeleton />
            <Skeleton />
          </div>
          <div className={styles.planActionSkeleton}>
            <Skeleton shape="circle" />
            <Skeleton shape="circle" />
          </div>
        </li>
      ))}
    </ul>
  )
}
