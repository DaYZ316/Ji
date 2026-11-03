import { useRef } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'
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
import styles from './Training.module.css'

export function TrainingPage() {
  const { t } = useTranslation('training')
  const navigate = useNavigate()
  const plans = useTrainingResource<PlanSummary[]>(planPath())
  const current = useTrainingResource<Session | undefined>(workoutPath('current'))
  const { busy, run } = useTrainingMutation()
  const attempts = useRef(new Map<string, Stamp>())
  function operation(key: string, version: number) {
    const old = attempts.current.get(key)
    if (old) return old
    const next = stamp(version)
    attempts.current.set(key, next)
    return next
  }
  function start(plan: PlanSummary) {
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
    const key = 'copy:' + plan.id + ':' + plan.version
    void run(
      (signal) =>
        write<Plan>(planPath(plan.id) + '/copy', 'POST', operation(key, plan.version), signal),
      () => {
        attempts.current.delete(key)
        plans.refresh()
      },
    )
  }
  function remove(plan: PlanSummary) {
    if (!window.confirm(t(($) => $.deleteConfirm))) return
    const key = 'delete:' + plan.id + ':' + plan.version
    void run(
      (signal) => write<void>(planPath(plan.id), 'DELETE', operation(key, plan.version), signal),
      () => {
        attempts.current.delete(key)
        plans.refresh()
      },
    )
  }
  return (
    <Shell wide contentLang="zh-CN">
      <header className={styles.heading}>
        <div>
          <h1>{t(($) => $.plans)}</h1>
          <p>{t(($) => $.capacity, { count: plans.data?.length ?? 0 })}</p>
        </div>
        <div className={styles.actions}>
          <Link to="/training/history">{t(($) => $.history)}</Link>
          {(plans.data?.length ?? 10) < 10 && (
            <Link className="button" to="/training/plans/new">
              {t(($) => $.newPlan)}
            </Link>
          )}
        </div>
      </header>
      {current.data && (
        <section className={styles.resume}>
          <div>
            <p>{t(($) => $.active)}</p>
            <strong>{current.data.name}</strong>
          </div>
          <Link className="button" to={'/training/workouts/' + current.data.id}>
            {t(($) => $.continue)}
          </Link>
        </section>
      )}
      {!plans.loaded && <LoadingState label={t(($) => $.saving)} />}
      {plans.data?.length === 0 && <p className={styles.empty}>{t(($) => $.emptyPlans)}</p>}
      <ul className={styles.planList}>
        {plans.data?.map((plan) => (
          <li key={plan.id} className={styles.planRow}>
            <div>
              <Link className={styles.planName} to={'/training/plans/' + plan.id}>
                {plan.name}
              </Link>
              <p>{t(($) => $.exerciseCount, { count: plan.exerciseCount })}</p>
              {plan.notes && <p>{plan.notes}</p>}
            </div>
            <div className={styles.actions}>
              <Link className={styles.smallButton} to={'/training/plans/' + plan.id}>
                {t(($) => $.edit)}
              </Link>
              <button
                type="button"
                className={styles.smallButton}
                disabled={busy || (plans.data?.length ?? 10) >= 10}
                onClick={() => copy(plan)}
              >
                {t(($) => $.copy)}
              </button>
              <button
                type="button"
                className={styles.smallButton}
                disabled={busy}
                onClick={() => remove(plan)}
              >
                {t(($) => $.delete)}
              </button>
              <LoadingButton
                busy={busy}
                busyLabel={t(($) => $.saving)}
                disabled={!!current.data || !current.loaded || plan.exerciseCount === 0}
                onClick={() => start(plan)}
              >
                {t(($) => $.start)}
              </LoadingButton>
            </div>
          </li>
        ))}
      </ul>
    </Shell>
  )
}
