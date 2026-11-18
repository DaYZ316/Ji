import { createContext, useContext } from 'react'
import type { ErrorDescription } from '@/shared/api/errors'

export type WorkoutStatus = 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'ENDED_EARLY' | 'ABANDONED'
export type WorkoutSummary = { id: string; name: string; status: WorkoutStatus }
export type CurrentWorkoutResult = {
  data?: WorkoutSummary
  loaded: boolean
  error?: ErrorDescription
}

export const workoutPath = (id?: string) =>
  '/api/v1/workouts' + (id ? '/' + encodeURIComponent(id) : '')

export const currentWorkoutPath = workoutPath('current')

export function workoutRoute(id: string) {
  return '/training/workouts/' + encodeURIComponent(id)
}

export const CurrentWorkout = createContext<
  CurrentWorkoutResult & {
    refresh: () => void
    update: (workout: WorkoutSummary) => void
  }
>({
  loaded: false,
  refresh() {},
  update() {},
})

export function useCurrentWorkout() {
  return useContext(CurrentWorkout)
}
