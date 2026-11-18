import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  currentWorkoutPath,
  useCurrentWorkout,
  workoutRoute,
} from '@/shared/training/currentWorkout'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { type PlanSummary, type Session, type Stamp, stamp, workoutPath, write } from './api'
import { useTrainingMutation } from './useTrainingResource'

export function usePlanWorkout() {
  const { t } = useTranslation('training')
  const navigate = useNavigate()
  const toast = useToast()
  const current = useCurrentWorkout()
  const { busy, run } = useTrainingMutation()
  const attempts = useRef(new Map<string, Stamp>())
  const [starting, setStarting] = useState<string>()
  useErrorNotification('training-load:' + currentWorkoutPath, current.error)
  useStartupTask('training:' + currentWorkoutPath, current.loaded)

  const reason = current.error
    ? t(($) => $.currentUnavailable)
    : !current.loaded
      ? t(($) => $.checkingCurrent)
      : undefined

  function start(plan: Pick<PlanSummary, 'id' | 'version' | 'exerciseCount'>) {
    if (busy || reason || plan.exerciseCount === 0) return
    if (current.data) {
      toast.show({
        id: 'training-finish-current-first',
        tone: 'warning',
        title: (
          <LocalizedText ns="training">
            {(translate) => translate(($) => $.finishCurrentFirst)}
          </LocalizedText>
        ),
      })
      return
    }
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
  }
}
