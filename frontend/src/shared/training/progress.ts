import { requestJson } from '@/shared/api/client'
import type { ExerciseStats } from '@/shared/exercises/api'

export type MuscleSetCount = {
  muscle: string
  primarySets: number
  secondarySets: number
}

export type MuscleDistribution = {
  days: number
  totalEffectiveSets: number
  workoutCount: number
  muscles: MuscleSetCount[]
}

export type WorkoutCalendarDay = {
  date: string
  recordCount: number
  completed: number
  endedEarly: number
  abandoned: number
  completedSets: number
}

export type WorkoutCalendar = {
  month: string
  timeZone: string
  days: WorkoutCalendarDay[]
}

export type RecentExercise = {
  id: string
  name: string
  recordType: string
}

export function fetchRecentExercises(limit = 6, signal?: AbortSignal) {
  return requestJson<RecentExercise[]>('/api/v1/exercises/recent?limit=' + limit, { signal })
}

export function fetchExerciseProgressStats(
  id: string,
  timeZone: string,
  days = 180,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ days: String(days), timeZone })
  return requestJson<ExerciseStats>(
    '/api/v1/exercises/' + encodeURIComponent(id) + '/stats?' + params.toString(),
    { signal },
  )
}

export function fetchMuscleStats(days: 7 | 30, timeZone: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ days: String(days), timeZone })
  return requestJson<MuscleDistribution>('/api/v1/workouts/stats/muscles?' + params.toString(), {
    signal,
  })
}

export function fetchWorkoutCalendar(month: string, timeZone: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ month, timeZone })
  return requestJson<WorkoutCalendar>('/api/v1/workouts/calendar?' + params.toString(), { signal })
}
