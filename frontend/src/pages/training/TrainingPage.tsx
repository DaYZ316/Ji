import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useToast } from '@/shared/ui/toast/toastContext'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import buttonStyles from '@/shared/ui/Button.module.css'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { PlanStage } from './PlanStage'
import { showAiPlanEntry } from './aiPlanEntry'
import { useTrainingMutation, useTrainingResource } from './useTrainingResource'
import {
  type Plan,
  planPath,
  type PlanSummary,
  type Session,
  type Stamp,
  stamp,
  workoutPath,
  write,
} from './api'
import emptyStyles from './Training.module.css'
import styles from './TrainingPage.module.css'

export function TrainingPage() {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const plans = useTrainingResource<PlanSummary[]>(planPath())
  const current = useTrainingResource<Session | undefined>(workoutPath('current'))
  const { busy, run } = useTrainingMutation()
  const headingReveal = useReveal<HTMLElement>()
  const resumeReveal = useReveal<HTMLElement>()
  const emptyReveal = useReveal<HTMLElement>()
  const boardReveal = useReveal<HTMLDivElement>()
  const [pending, setPending] = useState<{ id: string; action: 'start' | 'copy' | 'delete' }>()
  const [deleteTarget, setDeleteTarget] = useState<PlanSummary>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const urlPlanId = params.get('plan')
  const [selection, setSelection] = useState({ urlId: urlPlanId, id: urlPlanId })
  if (selection.urlId !== urlPlanId) setSelection({ urlId: urlPlanId, id: urlPlanId })
  const [verticalRoster, setVerticalRoster] = useState(
    () => window.matchMedia('(min-width: 960px)').matches,
  )
  const [details, setDetails] = useState<Record<string, Plan | 'error'>>({})
  const [detailError, setDetailError] = useState<ErrorDescription>()
  const attempts = useRef(new Map<string, Stamp>())
  const roster = useRef<HTMLDivElement>(null)
  const planTransition = useRef<{
    id: string
    transition: ReturnType<Document['startViewTransition']>
  } | null>(null)
  const refocus = useRef(false)
  const list = plans.data ?? []
  const hasNoPlans = plans.data?.length === 0
  const atCapacity = list.length >= 10
  const currentReady = !!current.loaded && !current.error
  const selected = list.find((plan) => plan.id === selection.id) ?? list[0]
  const detailKey = selected && selected.id + ':' + selected.version
  useErrorNotification('training-plan-detail', detailError)

  // 只读取当前选中计划的详情，按版本缓存；版本变化（编辑、小迹更新）后重新读取
  useEffect(() => {
    if (!selected || !detailKey || selected.exerciseCount === 0 || details[detailKey]) return
    const controller = new AbortController()
    requestJson<Plan>(planPath(selected.id), { signal: controller.signal })
      .then((plan) => {
        if (!controller.signal.aborted) setDetails((cache) => ({ ...cache, [detailKey]: plan }))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setDetailError(describeError(error))
        setDetails((cache) => ({ ...cache, [detailKey]: 'error' }))
      })
    return () => controller.abort()
  }, [selected, detailKey, details])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 960px)')
    const update = () => setVerticalRoster(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(
    () => () => {
      const transition = planTransition.current
      planTransition.current = null
      transition?.transition.skipTransition()
      document.documentElement.removeAttribute('data-plan-switch')
    },
    [],
  )

  useEffect(() => {
    if (!refocus.current || !plans.data) return
    refocus.current = false
    if (document.activeElement !== document.body) return
    if (plans.data.length)
      roster.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
    else document.getElementById('empty-plans-title')?.focus()
  }, [plans.data])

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

  function select(id: string) {
    if (id === (planTransition.current?.id ?? selected?.id)) return
    planTransition.current?.transition.skipTransition()
    planTransition.current = null
    const from = list.findIndex((plan) => plan.id === selected?.id)
    const to = list.findIndex((plan) => plan.id === id)
    const apply = () => {
      // BrowserRouter 延后提交 URL 更新，先同步选中项，保证转场捕获新面板。
      flushSync(() => setSelection((current) => ({ ...current, id })))
      setParams(
        (next) => {
          next.set('plan', id)
          return next
        },
        { replace: true, preventScrollReset: true },
      )
    }
    const root = document.documentElement
    if (
      !document.startViewTransition ||
      root.hasAttribute('data-theme-transition') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      root.removeAttribute('data-plan-switch')
      apply()
      return
    }
    // 换卷：旧面板顺着选择方向让出，新面板从另一侧进入
    root.setAttribute('data-plan-switch', to > from ? 'down' : 'up')
    const transition = document.startViewTransition(() => {
      if (planTransition.current?.transition === transition) apply()
    })
    planTransition.current = { id, transition }
    const cleanup = () => {
      if (planTransition.current?.transition !== transition) return
      planTransition.current = null
      root.removeAttribute('data-plan-switch')
    }
    void transition.ready.catch(() => transition.skipTransition())
    void transition.finished.then(cleanup, cleanup)
  }

  function onRosterKey(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(event.key) || !list.length) return
    event.preventDefault()
    const focusedId = (event.target as HTMLElement)
      .closest('[data-plan-id]')
      ?.getAttribute('data-plan-id')
    const index = list.findIndex((plan) => plan.id === (focusedId ?? selected?.id))
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? list.length - 1
          : (index + step + list.length) % list.length
    const plan = list[next]
    if (!plan) return
    select(plan.id)
    roster.current?.querySelector<HTMLElement>(`[data-plan-id="${plan.id}"]`)?.focus()
  }

  function operation(key: string, version: number) {
    const old = attempts.current.get(key)
    if (old) return old
    const next = stamp(version)
    attempts.current.set(key, next)
    return next
  }

  function start(plan: PlanSummary) {
    if (busy || !currentReady || current.data || plan.exerciseCount === 0) return
    setPending({ id: plan.id, action: 'start' })
    const key = 'start:' + plan.id + ':' + plan.version
    const { operationId, occurredAt } = operation(key, plan.version)
    void run(
      (signal) =>
        write<Session>(
          workoutPath(),
          'POST',
          { operationId, occurredAt, planId: plan.id, planVersion: plan.version },
          signal,
        ),
      (session) => {
        attempts.current.delete(key)
        void navigate('/training/workouts/' + session.id)
      },
      () => current.refresh(),
    )
  }

  function copy(plan: PlanSummary) {
    if (busy || atCapacity) return Promise.resolve()
    setPending({ id: plan.id, action: 'copy' })
    const key = 'copy:' + plan.id + ':' + plan.version
    return run(
      (signal) =>
        write<Plan>(planPath(plan.id) + '/copy', 'POST', operation(key, plan.version), signal),
      (copied) => {
        attempts.current.delete(key)
        refocus.current = true
        setSelection((current) => ({ ...current, id: copied.id }))
        setDetails((cache) => ({ ...cache, [copied.id + ':' + copied.version]: copied }))
        setParams(
          (next) => {
            next.set('plan', copied.id)
            return next
          },
          { replace: true, preventScrollReset: true },
        )
        plans.refresh()
      },
    )
  }

  function remove(plan: PlanSummary) {
    if (busy || !deleteOpen) return Promise.resolve()
    setPending({ id: plan.id, action: 'delete' })
    const key = 'delete:' + plan.id + ':' + plan.version
    const index = list.findIndex((item) => item.id === plan.id)
    const neighbour = list[index + 1] ?? list[index - 1]
    return run(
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
        refocus.current = true
        setSelection((current) => ({ ...current, id: neighbour?.id ?? null }))
        setParams(
          (next) => {
            if (neighbour) next.set('plan', neighbour.id)
            else next.delete('plan')
            return next
          },
          { replace: true, preventScrollReset: true },
        )
        plans.refresh()
      },
    )
  }

  const startReason = current.data
    ? t(($) => $.finishCurrentFirst)
    : !currentReady
      ? current.error
        ? t(($) => $.currentUnavailable)
        : t(($) => $.checkingCurrent)
      : undefined

  return (
    <Shell wide>
      <header ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.plans)}</h1>
          <p>{t(($) => $.plansDescription)}</p>
        </div>
        {current.data && (
          <section
            ref={resumeReveal}
            className={styles.resume}
            aria-labelledby="current-workout-title"
          >
            <div>
              <div className={styles.resumeLabel}>
                <span
                  className={styles.statusDot}
                  data-paused={current.data.status === 'PAUSED' || undefined}
                  aria-hidden="true"
                />
                <p>{t(($) => $.active)}</p>
                <span className={styles.status}>
                  {current.data.status === 'PAUSED' ? t(($) => $.paused) : t(($) => $.ongoing)}
                </span>
              </div>
              <h2 id="current-workout-title">{current.data.name}</h2>
            </div>
            <Link
              className={`button ${buttonStyles.button} ${styles.resumeButton}`}
              data-button-motion="sweep"
              to={'/training/workouts/' + current.data.id}
            >
              <span className={styles.resumeContent}>
                <span className={styles.resumeText}>{t(($) => $.continue)}</span>
                {[0, 1].map((index) => (
                  <svg
                    key={index}
                    className={`${styles.resumeArrow}${index === 1 ? ' ' + styles.resumeArrowIncoming : ''}`}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                ))}
              </span>
            </Link>
          </section>
        )}
        <div className={styles.headerActions}>
          <Link className={emptyStyles.aiLink} to="/training/history">
            {t(($) => $.history)}
            <span className={emptyStyles.aiArrow} aria-hidden="true">
              <span>↗</span>
              <span>↗</span>
            </span>
          </Link>
          {!!plans.data?.length && !atCapacity && (
            <Link
              className={`button ${buttonStyles.button}`}
              data-button-motion="sweep"
              to="/training/plans/new"
            >
              {t(($) => $.newPlan)}
              <AddIcon />
            </Link>
          )}
          {atCapacity && (
            <Button disabled aria-describedby="plan-capacity-reason">
              {t(($) => $.newPlan)}
              <AddIcon />
            </Button>
          )}
        </div>
      </header>
      {atCapacity && (
        <p id="plan-capacity-reason" className={styles.notice}>
          {t(($) => $.capacityReached)}
        </p>
      )}
      {hasNoPlans && (
        <section
          ref={emptyReveal}
          className={emptyStyles.emptyPlans}
          aria-labelledby="empty-plans-title"
        >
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
          <h2 id="empty-plans-title" tabIndex={-1}>
            {t(($) => $.emptyPlans)}
          </h2>
          <p>{t(($) => $.emptyPlansDescription)}</p>
          <div className={emptyStyles.emptyPlansActions}>
            <Link
              className={`button ${buttonStyles.button}`}
              data-button-motion="sweep"
              to="/training/plans/new"
            >
              {t(($) => $.createFirstPlan)}
              <AddIcon />
            </Link>
            {showAiPlanEntry && (
              <Link className={emptyStyles.aiLink} to="/training/plans/new?method=ai">
                {t(($) => $.emptyPlansAi)}
                <span className={emptyStyles.aiArrow} aria-hidden="true">
                  <span>↗</span>
                  <span>↗</span>
                </span>
              </Link>
            )}
          </div>
        </section>
      )}
      {(!plans.loaded || !!plans.data?.length) && (
        <LoadingRegion
          pending={!plans.loaded}
          label={t(($) => $.loadingPlans)}
          fallback={<BoardSkeleton />}
        >
          <div ref={boardReveal} className={styles.board}>
            <section className={styles.roster} aria-labelledby="plan-library-title">
              <div className={styles.rosterHeading}>
                <h2 id="plan-library-title">{t(($) => $.savedPlans)}</h2>
                <p className={styles.capacity}>
                  <span>{list.length}</span> / 10
                  <span className={styles.capacityLabel}>{t(($) => $.plansUnit)}</span>
                </p>
              </div>
              <div
                ref={roster}
                className={styles.rosterList}
                role="tablist"
                aria-orientation={verticalRoster ? 'vertical' : 'horizontal'}
                aria-labelledby="plan-library-title"
                onKeyDown={onRosterKey}
              >
                {list.map((plan) => {
                  const active = plan.id === selected?.id
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      role="tab"
                      id={'plan-tab-' + plan.id}
                      data-plan-id={plan.id}
                      className={styles.rosterItem}
                      aria-selected={active}
                      aria-controls="plan-stage"
                      tabIndex={active ? 0 : -1}
                      onClick={() => select(plan.id)}
                    >
                      <span className={styles.rosterName}>{plan.name}</span>
                      <span className={styles.rosterCount}>
                        <span>{plan.exerciseCount}</span>
                        {t(($) => $.itemsUnit)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
            {selected && (
              <section
                id="plan-stage"
                className={styles.stage}
                role="tabpanel"
                tabIndex={0}
                aria-labelledby={'plan-tab-' + selected.id}
              >
                <div key={selected.id}>
                  <PlanStage
                    summary={selected}
                    detail={detailKey ? details[detailKey] : undefined}
                    busy={busy}
                    pending={busy && pending?.id === selected.id ? pending.action : undefined}
                    atCapacity={atCapacity}
                    startDisabled={!!current.data || !currentReady || selected.exerciseCount === 0}
                    startReason={selected.exerciseCount === 0 ? undefined : startReason}
                    onStart={() => start(selected)}
                    onCopy={() => copy(selected)}
                    onDelete={() => {
                      if (busy) return
                      setDeleteTarget(selected)
                      setDeleteOpen(true)
                    }}
                  />
                </div>
              </section>
            )}
          </div>
        </LoadingRegion>
      )}
      <dialog
        ref={deleteDialog}
        className={styles.deleteDialog}
        aria-labelledby="plan-delete-title"
        aria-describedby="plan-delete-description plan-delete-name"
        onCancel={(event) => {
          event.preventDefault()
          if (!busy) setDeleteOpen(false)
        }}
      >
        <h2 id="plan-delete-title">{t(($) => $.deletePlanTitle)}</h2>
        <p id="plan-delete-name" className={styles.deletePlanName}>
          {deleteTarget?.name}
        </p>
        <p id="plan-delete-description">{t(($) => $.deleteConfirm)}</p>
        <div className={styles.deleteDialogActions}>
          <Button
            type="button"
            className="secondary"
            autoFocus
            disabled={busy}
            onClick={() => setDeleteOpen(false)}
          >
            {common(($) => $.picker.cancel)}
          </Button>
          <LoadingButton
            type="button"
            className={styles.deleteConfirm}
            busy={busy && pending?.action === 'delete'}
            busyLabel={t(($) => $.deletingPlan)}
            disabled={busy}
            onClick={() => {
              if (deleteTarget) void remove(deleteTarget)
            }}
          >
            {t(($) => $.delete)}
          </LoadingButton>
        </div>
      </dialog>
    </Shell>
  )
}

function BoardSkeleton() {
  const reveal = useReveal<HTMLDivElement>()
  return (
    <div ref={reveal} className={`${styles.board} ${styles.boardSkeleton}`} aria-hidden="true">
      <div className={styles.roster}>
        <div className={styles.rosterList}>
          {[0, 1, 2].map((row) => (
            <span key={row} className={styles.rosterItem}>
              <Skeleton />
            </span>
          ))}
        </div>
      </div>
      <div className={styles.stage}>
        <div className={styles.skeletonText}>
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
      </div>
    </div>
  )
}
