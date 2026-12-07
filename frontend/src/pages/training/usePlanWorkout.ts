import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  currentWorkoutPath,
  useCurrentWorkout,
  workoutRoute,
} from '@/shared/training/currentWorkout'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { type PlanSummary, type Session, type Stamp, stamp, workoutPath, write } from './api'
import { useTrainingMutation } from './useTrainingResource'

export type StartablePlan = Pick<PlanSummary, 'id' | 'name' | 'version' | 'exerciseCount'>

export function usePlanWorkout(onActiveWorkout?: () => void) {
  const { t } = useTranslation('training')
  const navigate = useNavigate()
  const current = useCurrentWorkout()
  const { busy, run } = useTrainingMutation()
  const attempts = useRef(new Map<string, Stamp>())
  const [starting, setStarting] = useState<string>()
  const [confirmPlan, setConfirmPlan] = useState<StartablePlan>()
  const [confirmOpen, setConfirmOpen] = useState(false)
  useErrorNotification('training-load:' + currentWorkoutPath, current.error)
  useStartupTask('training:' + currentWorkoutPath, current.loaded)

  const reason = current.error
    ? t(($) => $.currentUnavailable)
    : !current.loaded
      ? t(($) => $.checkingCurrent)
      : undefined

  function start(plan: StartablePlan) {
    if (busy || reason || plan.exerciseCount === 0) return
    if (current.data) {
      onActiveWorkout?.()
      return
    }
    setConfirmPlan(plan)
    setConfirmOpen(true)
  }

  function cancelStart() {
    if (busy) return
    setConfirmOpen(false)
  }

  function confirmStart() {
    if (!confirmPlan || !confirmOpen || busy || reason || confirmPlan.exerciseCount === 0) return
    if (current.data) {
      setConfirmOpen(false)
      onActiveWorkout?.()
      return
    }
    const plan = confirmPlan
    const key = plan.id + ':' + plan.version
    void run(
      async (signal) => {
        const attempt = attempts.current.get(key) ?? stamp(plan.version)
        attempts.current.set(key, attempt)
        setStarting(plan.id)
        try {
          return await write<Session>(
            workoutPath(),
            'POST',
            {
              operationId: attempt.operationId,
              occurredAt: attempt.occurredAt,
              planId: plan.id,
              planVersion: plan.version,
            },
            signal,
          )
        } finally {
          if (!signal.aborted) setStarting(undefined)
        }
      },
      (session) => {
        attempts.current.delete(key)
        setConfirmOpen(false)
        current.update(session)
        void navigate(workoutRoute(session.id))
      },
      () => current.refresh(),
    )
  }

  return {
    activeWorkout: current.data,
    busy,
    reason,
    run,
    start,
    starting,
    confirmPlan,
    confirmOpen,
    confirmStart,
    cancelStart,
  }
}
