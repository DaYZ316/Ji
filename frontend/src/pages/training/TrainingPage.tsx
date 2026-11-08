import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button } from '@/shared/ui/Button'
import { formatDate } from '@/shared/i18n/format'
import buttonStyles from '@/shared/ui/Button.module.css'
import { PlanActions } from './PlanActions'
import { useTrainingResource, useTrainingMutation } from './useTrainingResource'
import {
  planPath,
  workoutPath,
  stamp,
  write,
  type PlanSummary,
  type Session,
  type Stamp,
  type Plan,
} from './api'
import emptyStyles from './Training.module.css'
import styles from './TrainingPage.module.css'

export function TrainingPage() {
  const { t } = useTranslation('training')
  const navigate = useNavigate()
  const plans = useTrainingResource<PlanSummary[]>(planPath())
  const current = useTrainingResource<Session | undefined>(workoutPath('current'))
  const { busy, run } = useTrainingMutation()
  const [pending, setPending] = useState<{ id: string; action: 'start' | 'copy' | 'delete' }>()
  const attempts = useRef(new Map<string, Stamp>())
  const deletedPlan = useRef<string | undefined>(undefined)
  const hasNoPlans = plans.data?.length === 0
  const atCapacity = (plans.data?.length ?? 0) >= 10
  const currentReady = !!current.loaded && !current.error

  useEffect(() => {
    if (!deletedPlan.current || !plans.data) return
    if (plans.data.some((plan) => plan.id === deletedPlan.current)) return
    deletedPlan.current = undefined
    if (document.activeElement === document.body)
      document
        .getElementById(plans.data.length ? 'plan-library-title' : 'empty-plans-title')
        ?.focus()
  }, [plans.data])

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
      () => {
        attempts.current.delete(key)
        plans.refresh()
      },
    )
  }
  function remove(plan: PlanSummary) {
    if (busy || !window.confirm(t(($) => $.deleteConfirm))) return Promise.resolve()
    setPending({ id: plan.id, action: 'delete' })
    const key = 'delete:' + plan.id + ':' + plan.version
    return run(
      (signal) => write<void>(planPath(plan.id), 'DELETE', operation(key, plan.version), signal),
      () => {
        attempts.current.delete(key)
        deletedPlan.current = plan.id
        plans.refresh()
      },
    )
  }
  return (
    <Shell wide contentLang="zh-CN">
      <header className={styles.heading}>
        <div>
          <h1>{t(($) => $.plans)}</h1>
          <p>{t(($) => $.plansDescription)}</p>
        </div>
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
      {current.data && (
        <section className={styles.resume} aria-labelledby="current-workout-title">
          <div>
            <div className={styles.resumeLabel}>
              <span className={styles.statusDot} aria-hidden="true" />
              <p>{t(($) => $.active)}</p>
              <span className={styles.status}>
                {current.data.status === 'PAUSED' ? t(($) => $.paused) : t(($) => $.ongoing)}
              </span>
            </div>
            <h2 id="current-workout-title">{current.data.name}</h2>
          </div>
          <Link
            className={`button ${buttonStyles.button}`}
            data-button-motion="sweep"
            to={'/training/workouts/' + current.data.id}
          >
            {t(($) => $.continue)}
          </Link>
        </section>
      )}
      {atCapacity && (
        <p id="plan-capacity-reason" className={styles.notice}>
          {t(($) => $.capacityReached)}
        </p>
      )}
      {hasNoPlans && (
        <section className={emptyStyles.emptyPlans} aria-labelledby="empty-plans-title">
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
            <Link className={emptyStyles.aiLink} to="/training/plans/new?method=ai">
              {t(($) => $.emptyPlansAi)}
              <span className={emptyStyles.aiArrow} aria-hidden="true">
                <span>↗</span>
                <span>↗</span>
              </span>
            </Link>
          </div>
        </section>
      )}
      {(!plans.loaded || !!plans.data?.length) && (
        <section className={styles.library} aria-labelledby="plan-library-title">
          <div className={styles.listHeading}>
            <h2 id="plan-library-title" tabIndex={-1}>
              {t(($) => $.savedPlans)}
            </h2>
            {!!plans.data?.length && (
              <p className={styles.capacity}>
                <span>{plans.data.length}</span> / 10
                <span className={styles.capacityLabel}>{t(($) => $.plansUnit)}</span>
              </p>
            )}
          </div>
          {current.data && (
            <p id="plan-start-reason" className={styles.notice}>
              {t(($) => $.finishCurrentFirst)}
            </p>
          )}
          {!currentReady && (
            <p id="plan-current-reason" className={styles.notice}>
              {current.error ? t(($) => $.currentUnavailable) : t(($) => $.checkingCurrent)}
            </p>
          )}
          <LoadingRegion
            pending={!plans.loaded}
            label={t(($) => $.loadingPlans)}
            fallback={<PlanListSkeleton />}
          >
            <ul className={styles.planList}>
              {plans.data?.map((plan) => (
                <li key={plan.id} className={styles.planRow}>
                  <div className={styles.planInfo}>
                    <h3>
                      <Link className={styles.planName} to={'/training/plans/' + plan.id}>
                        {plan.name}
                      </Link>
                    </h3>
                    <p className={styles.exerciseCount}>
                      <span>{plan.exerciseCount}</span> {t(($) => $.planExerciseCountUnit)}
                    </p>
                    {plan.notes && <p className={styles.notes}>{plan.notes}</p>}
                    <p className={styles.updatedAt}>
                      {t(($) => $.planUpdated)}{' '}
                      <time dateTime={plan.updatedAt}>
                        {formatDate(plan.updatedAt, 'zh-CN', {
                          year: 'numeric',
                          month: 'numeric',
                          day: 'numeric',
                        })}
                      </time>
                    </p>
                  </div>
                  <div className={styles.planControls}>
                    {plan.exerciseCount === 0 && (
                      <p id={'empty-plan-' + plan.id} className={styles.startHint}>
                        {t(($) => $.addExercisesFirst)}
                      </p>
                    )}
                    <div className={styles.actions}>
                      <LoadingButton
                        type="button"
                        busy={busy && pending?.id === plan.id && pending.action === 'start'}
                        busyLabel={t(($) => $.startingWorkout)}
                        disabled={
                          busy || !!current.data || !currentReady || plan.exerciseCount === 0
                        }
                        aria-describedby={
                          current.data
                            ? 'plan-start-reason'
                            : !currentReady
                              ? 'plan-current-reason'
                              : plan.exerciseCount === 0
                                ? 'empty-plan-' + plan.id
                                : undefined
                        }
                        onClick={() => start(plan)}
                      >
                        {t(($) => $.start)}
                      </LoadingButton>
                      <PlanActions
                        plan={plan}
                        busy={busy}
                        pending={busy && pending?.id === plan.id ? pending.action : undefined}
                        atCapacity={atCapacity}
                        onCopy={() => copy(plan)}
                        onDelete={() => remove(plan)}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </LoadingRegion>
        </section>
      )}
    </Shell>
  )
}

function PlanListSkeleton() {
  return (
    <ul className={styles.planList} aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <li key={row} className={`${styles.planRow} ${styles.skeletonRow}`}>
          <div className={styles.skeletonText}>
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
          <div className={`${styles.actions} ${styles.skeletonActions}`}>
            <Skeleton />
            <Skeleton />
          </div>
        </li>
      ))}
    </ul>
  )
}
